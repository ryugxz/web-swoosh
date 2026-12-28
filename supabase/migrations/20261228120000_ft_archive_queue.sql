-- One directory entry per FT tournament. Unconfirmed entries never create public fixtures.
create table football.ft_directory(
  id text primary key, parent_id text not null, parent_name text not null,
  status text, waiting boolean not null, observed timestamptz not null
);
alter table football.ft_directory enable row level security;
revoke all on football.ft_directory from public,anon,authenticated;
grant select on football.ft_directory to authenticated;
grant select,insert,update on football.ft_directory to service_role;
create policy worker on football.ft_directory to service_role using(true) with check(true);
create policy admin on football.ft_directory for select to authenticated using((select public.is_admin()));

create function public.sync_ft_directory(items jsonb,stamp timestamptz) returns void
language plpgsql security invoker set search_path='' as $$
declare d jsonb; cup text;
begin
  for d in select value from jsonb_array_elements(items) loop
    cup:='ft:'||(d->>'id');
    insert into football.ft_directory as x values(cup,d->>'groupId',d->>'group',d->>'status',
      coalesce((d->>'empty')::boolean,false),stamp)
    on conflict(id) do update set parent_id=excluded.parent_id,parent_name=excluded.parent_name,
      status=coalesce(excluded.status,x.status),waiting=coalesce((d->>'empty')::boolean,x.waiting),
      observed=stamp where x.observed<=stamp;
    if found then
      update football.tournaments set title=d->>'title',ft_status=coalesce(d->>'status',ft_status)
      where id=cup and checked_at<=stamp and (title,ft_status) is distinct from
        (d->>'title',coalesce(d->>'status',ft_status));
    end if;
  end loop;
end $$;
revoke all on function public.sync_ft_directory(jsonb,timestamptz) from public,anon,authenticated;
grant execute on function public.sync_ft_directory(jsonb,timestamptz) to service_role;

-- Queue is keyed by the existing (tournament,match_id) primary key.
alter table football.fixtures add column lineup_checked timestamptz,
  add column lineup_retry timestamptz, add column lineup_failures int not null default 0;
update football.fixtures f set lineup_checked=l.checked_at
from public.club_lineups l where f.match_id=l.ft_id and l.teams=array[f.home,f.away]
  and l.kickoff=f.kickoff and f.home_goals is not null
  and not exists(select from football.fixtures other where other.match_id=f.match_id and other.tournament<>f.tournament);
update football.fixtures set lineup_checked=ft_received where ft_sheet is not null and lineup_checked is null;

create or replace function football.reset_sheet() returns trigger language plpgsql set search_path='' as $$
begin
  if (old.home,old.away,old.kickoff,old.home_goals,old.away_goals)
     is distinct from (new.home,new.away,new.kickoff,new.home_goals,new.away_goals) then
    new.ft_sheet=null;
    new.lineup_checked=null;
    new.lineup_retry=null;
    new.lineup_failures=0;
  end if;
  return new;
end $$;

create function public.ft_archive_progress() returns jsonb
language plpgsql stable security invoker set search_path='' as $$
begin
  if current_user<>'service_role' and public.is_admin() is not true then
    raise insufficient_privilege;
  end if;
  return jsonb_build_object(
    'groups',coalesce((select jsonb_object_agg(d.id,jsonb_build_object('name',d.parent_name,'id',d.parent_id))
      from football.ft_directory d join football.tournaments t using(id)),'{}'),
    'waiting',coalesce((select jsonb_agg(distinct d.parent_name) from football.ft_directory d
      where d.waiting and d.status in ('ONGOING','UPCOMING')
      and not exists(select from football.ft_directory x join football.tournaments t using(id) where x.parent_id=d.parent_id)),'[]'),
    'games',coalesce((select jsonb_agg(jsonb_build_object(
      'cup',f.tournament,'id',f.match_id,'kickoff',f.kickoff,
      'opponent',case when f.home='6609798d55398026bf3eac3b' then f.away_name else f.home_name end,
      'checked',f.lineup_checked,'retry',f.lineup_retry,
      'state',case when f.ft_sheet @> '{"held":true}' then 'held'
                   when f.ft_sheet @> '{"rated":true}' then 'rated'
                   when f.lineup_failures>0 then 'retry'
                   when f.ft_sheet->'entries' is not null then 'roster'
                   when f.lineup_checked is not null then 'empty' else 'pending' end,
      'ratings',(select count(*) from jsonb_array_elements(f.ft_sheet->'entries') e where e->>'rating' is not null)
    ) order by f.kickoff desc nulls last,f.match_id)
    from football.fixtures f where f.tournament like 'ft:%' and f.home_goals is not null
      and '6609798d55398026bf3eac3b' in (f.home,f.away)),'[]'));
end $$;
revoke all on function public.ft_archive_progress() from public,anon;
grant execute on function public.ft_archive_progress() to authenticated,service_role;

-- A late response cannot attach a sheet to a corrected fixture.
create function public.record_ft_lineup(item jsonb) returns boolean
language plpgsql security invoker set search_path='' as $$
declare
  f football.fixtures%rowtype;
  stamp timestamptz:=(item->>'checked')::timestamptz;
  sheet jsonb:=item->'sheet';
  sides jsonb:=item->'sides';
  prior jsonb; side int;
begin
  perform pg_advisory_xact_lock(270211);
  select * into f from football.fixtures where tournament=item->>'cup' and match_id=(item->>'id')::bigint for update;
  if not found or stamp is null or stamp<=f.lineup_checked or stamp<f.ft_received
    or f.home_goals is null or '6609798d55398026bf3eac3b' not in (f.home,f.away)
    or (f.home,f.away,f.kickoff,f.home_goals,f.away_goals) is distinct from
       (item->>'home',item->>'away',(item->>'kickoff')::timestamptz,(item->>'hg')::int,(item->>'ag')::int)
    then return false; end if;
  if item->>'error'='true' then
    update football.fixtures set lineup_failures=lineup_failures+1,
      lineup_retry=stamp+interval '15 minutes' * power(2,least(6,lineup_failures))
      where tournament=f.tournament and match_id=f.match_id;
    return false;
  end if;
  update football.fixtures set lineup_checked=stamp,lineup_failures=0,lineup_retry=null
    where tournament=f.tournament and match_id=f.match_id;
  if coalesce(jsonb_array_length(sheet->'entries'),0)=0 then return true; end if;
  if not (sheet @> '{"held":true}') then
    if f.source='EA' and not (sheet @> '{"rated":true}') then return true; end if;
    -- Do not lose an existing starter or measured field on partial refresh.
    if exists(select from jsonb_array_elements(f.ft_sheet->'entries') old_entry
      where not exists(select from jsonb_array_elements(sheet->'entries') fresh
        where fresh->>'person'=old_entry->>'person'
        and not exists(select from jsonb_each(jsonb_strip_nulls(old_entry)) kv
           where kv.key not in ('name','position','role','person') and fresh->>kv.key is null)))
      then return true; end if;
  end if;
  delete from football.appearances where tournament=f.tournament and match_id=f.match_id
    and played_home=(f.home='6609798d55398026bf3eac3b');
  update football.fixtures set ft_sheet=sheet,source='FT',ea=null
    where tournament=f.tournament and match_id=f.match_id;
  perform football.materialize_ft(f.tournament,f.match_id,null);
  if item->>'ambiguous'='true' or exists(select from football.fixtures x where x.match_id=f.match_id and x.tournament<>f.tournament)
    then return true; end if;
  select l.sides into prior from public.club_lineups l where l.ft_id=f.match_id and l.teams=array[f.home,f.away]
    and l.kickoff=f.kickoff;
  side:=case when f.home='6609798d55398026bf3eac3b' then 1 else 0 end;
  if sides->side='null'::jsonb and prior->side->'score'=jsonb_build_array(f.home_goals,f.away_goals) then
    sides:=jsonb_set(sides,array[side::text],prior->side);
  end if;
  insert into public.club_lineups(ft_id,kickoff,teams,sides,checked_at)
    values(f.match_id,f.kickoff,array[f.home,f.away],sides,stamp)
    on conflict(ft_id) do update set kickoff=excluded.kickoff,teams=excluded.teams,sides=excluded.sides,checked_at=stamp
      where public.club_lineups.checked_at<=stamp;
  return true;
end $$;
revoke all on function public.record_ft_lineup(jsonb) from public,anon,authenticated;
grant execute on function public.record_ft_lineup(jsonb) to service_role;

create or replace function public.ft_calendar() returns jsonb
language sql stable security definer set search_path='' as $$
  with games as (
    select tournament,m,count(*) over(partition by m->>'matchId')>1 ambiguous
    from football.ft_snapshots cross join lateral jsonb_array_elements(fixtures) m
  ), calendars as (
    select tournament,jsonb_agg(m||jsonb_build_object('ambiguous',ambiguous)) fixtures
    from games group by tournament
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',substr(t.id,4),'title',t.title,
    'parent',d.parent_name,'parentId',d.parent_id,'season',t.season,'status',t.ft_status,'received',t.checked_at,
    'fixtures',g.fixtures,'standings',c.standings) order by t.season desc,t.id),'[]')
  from football.tournaments t join calendars g on g.tournament=t.id
    join football.ft_snapshots c on c.tournament=t.id
  left join football.ft_directory d on d.id=t.id
  where not t.hidden and t.season is not null;
$$;
revoke all on function public.ft_calendar() from public;
grant execute on function public.ft_calendar() to anon,authenticated,service_role;
