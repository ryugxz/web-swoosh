-- Private snapshots contain only the FT calendar projection. No sheets or accounts.
create table football.ft_snapshots (
  tournament text primary key references football.tournaments(id),
  fixtures jsonb not null,
  standings jsonb
);
alter table football.ft_snapshots enable row level security;
revoke all on football.ft_snapshots from public,anon,authenticated;
grant select,insert,update on football.ft_snapshots to service_role;
create policy worker on football.ft_snapshots to service_role using(true) with check(true);

create function public.save_ft_calendar(items jsonb) returns void
language plpgsql security invoker set search_path='' as $$
declare item jsonb; label text; cup text;
begin
  for item in select value from jsonb_array_elements(items) loop
    cup:='ft:'||(item->>'id');
    label:=item->>'season';
    if cup !~ '^ft:[a-zA-Z0-9_-]+$' or not exists (
      select from jsonb_array_elements(item->'fixtures') m
      where m->'team' @> '[{"_id":"6609798d55398026bf3eac3b"}]'
    ) then raise exception 'Invalid competition'; end if;
    if label is not null then
      insert into football.seasons values(label,left(label,4)::int) on conflict do nothing;
    end if;
    insert into football.tournaments(id,title,game,ft_status,suggested,checked_at)
      values(cup,item->>'title',item->>'game',item->>'status',label,(item->>'received')::timestamptz)
      on conflict(id) do update set title=excluded.title,game=excluded.game,ft_status=excluded.ft_status,
        suggested=coalesce(excluded.suggested,football.tournaments.suggested),checked_at=excluded.checked_at
      where football.tournaments.checked_at<=excluded.checked_at;
    if found then
      insert into football.ft_snapshots as c values(cup,item->'fixtures',nullif(item->'standings','null'::jsonb))
        on conflict(tournament) do update set fixtures=excluded.fixtures,
          standings=coalesce(excluded.standings,c.standings);
      -- Include provisional kickoffs in the admin calendar without erasing recorded scores.
      insert into football.fixtures as f(tournament,match_id,home,away,kickoff)
      select cup,(m->>'matchId')::bigint,m#>>'{team,0,_id}',m#>>'{team,1,_id}',(m->>'kickOff')::timestamptz
      from jsonb_array_elements(item->'fixtures') m
      where '6609798d55398026bf3eac3b' in (m#>>'{team,0,_id}',m#>>'{team,1,_id}')
        and m#>>'{team,0,_id}' <> m#>>'{team,1,_id}'
        and coalesce(m->'fullTime','[]') in ('[]'::jsonb,'null'::jsonb,'[null,null]'::jsonb)
      on conflict(tournament,match_id) do update set home=excluded.home,away=excluded.away,kickoff=excluded.kickoff
        where f.home_goals is null;
    end if;
  end loop;
end $$;
revoke all on function public.save_ft_calendar(jsonb) from public,anon,authenticated;
grant execute on function public.save_ft_calendar(jsonb) to service_role;

create function public.ft_calendar() returns jsonb
language sql stable security definer set search_path='' as $$
  with games as (
    select tournament,m,count(*) over(partition by m->>'matchId')>1 ambiguous
    from football.ft_snapshots cross join lateral jsonb_array_elements(fixtures) m
  ), calendars as (
    select tournament,jsonb_agg(m||jsonb_build_object('ambiguous',ambiguous)) fixtures
    from games group by tournament
  )
  select coalesce(jsonb_agg(jsonb_build_object('id',substr(t.id,4),'title',t.title,
    'season',t.season,'status',t.ft_status,'received',t.checked_at,
    'fixtures',g.fixtures,'standings',c.standings) order by t.season desc,t.id),'[]')
  from football.tournaments t join calendars g on g.tournament=t.id
    join football.ft_snapshots c on c.tournament=t.id
  where not t.hidden and t.season is not null;
$$;
revoke all on function public.ft_calendar() from public;
grant execute on function public.ft_calendar() to anon,authenticated,service_role;

create or replace function public.receive_football_ft(batch jsonb) returns integer
language plpgsql security invoker set search_path='' as $$
declare
  cup text:='ft:'||(batch->>'id');
  season_label text:=batch->>'season';
  stamp timestamptz:=(batch->>'received')::timestamptz;
  m jsonb; k bigint; saved int:=0; prior football.fixtures%rowtype;
begin
  perform pg_advisory_xact_lock(270211);
  if stamp is null or cup !~ '^ft:[a-zA-Z0-9_-]+$' or season_label !~ '^20[0-9]{2}/[0-9]{2}$'
    or (season_label is null and not exists (select from football.tournaments t where t.id=cup and t.season is not null and not t.hidden)) then raise exception 'Invalid calendar'; end if;
  if season_label is not null then
    insert into football.seasons values(season_label,left(season_label,4)::int) on conflict do nothing;
  end if;
  insert into football.tournaments(id,title,game,ft_status,suggested,checked_at)
    values(cup,batch->>'title',batch->>'game',batch->>'status',season_label,stamp)
    on conflict(id) do update set title=excluded.title,game=excluded.game,ft_status=excluded.ft_status,
      suggested=coalesce(excluded.suggested,football.tournaments.suggested),checked_at=excluded.checked_at
    where football.tournaments.checked_at<=excluded.checked_at;
  if not found then return 0; end if;
  for m in select value from jsonb_array_elements(batch->'games') loop
    k:=(m->>'id')::bigint;
    if '6609798d55398026bf3eac3b' not in (m->>'home',m->>'away') then raise exception 'Wrong team'; end if;
    insert into football.fixtures(tournament,match_id,home,away,kickoff,home_goals,away_goals,
      home_name,away_name,home_logo,away_logo,ft_received)
    values(cup,k,m->>'home',m->>'away',(m->>'kickoff')::timestamptz,(m->>'hg')::int,(m->>'ag')::int,
      m->>'homeName',m->>'awayName',m->>'homeLogo',m->>'awayLogo',stamp)
    on conflict(tournament,match_id) do update set home=excluded.home,away=excluded.away,
      kickoff=excluded.kickoff,home_goals=excluded.home_goals,away_goals=excluded.away_goals,
      home_name=excluded.home_name,away_name=excluded.away_name,home_logo=excluded.home_logo,
      away_logo=excluded.away_logo,ft_received=stamp
    where football.fixtures.ft_received is null or football.fixtures.ft_received<stamp
    returning * into prior;
    if not found then continue; end if;
    saved:=saved+1;
    if prior.home_goals is null or coalesce(jsonb_array_length(m#>'{sheet,entries}'),0)=0 then continue; end if;
    if not (m->'sheet' @> '{"rated":true}' or m->'sheet' @> '{"held":true}') and
      (prior.source='EA' or prior.ft_sheet @> '{"rated":true}') then continue; end if;
    begin
      delete from football.appearances where tournament=cup and match_id=k
        and played_home=(prior.home='6609798d55398026bf3eac3b');
      update football.fixtures set ft_sheet=m->'sheet',source='FT',ea=null where tournament=cup and match_id=k;
      perform football.materialize_ft(cup,k,null);
    exception when integrity_constraint_violation or data_exception then
      -- Keep the official result even if this sheet cannot be mapped.
      saved:=saved-1;
    end;
  end loop;
  return saved;
end $$;
