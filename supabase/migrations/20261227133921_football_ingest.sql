-- Keep identity data off the public projections. Only the service can supply FT snapshots.
alter table football.fixtures add column ft_sheet jsonb, add column ft_received timestamptz;

create function football.reset_sheet() returns trigger language plpgsql set search_path='' as $$
begin
  if (old.home,old.away,old.kickoff,old.home_goals,old.away_goals)
     is distinct from (new.home,new.away,new.kickoff,new.home_goals,new.away_goals) then
    new.ft_sheet=null;
  end if;
  return new;
end $$;
revoke all on function football.reset_sheet() from public;
create trigger reset_sheet before update on football.fixtures
for each row execute function football.reset_sheet();

create view football.ft_entries with (security_invoker=true) as
select f.tournament,f.match_id,f.home='6609798d55398026bf3eac3b' played_home,
  p->>'person' person,p->>'name' label,p
from football.fixtures f cross join lateral jsonb_array_elements(f.ft_sheet->'entries') p
where f.home_goals is not null;
revoke all on football.ft_entries from public,anon,authenticated;
grant select on football.ft_entries to service_role;

create function football.materialize_ft(cup text, game bigint, persons text[]) returns void
language sql set search_path='' as $$
  insert into football.appearances(tournament,match_id,player,person,played_home,role,position,
    rating,goals,assists,shots,passes,completed,tackles,won,saves,red_cards)
  select e.tournament,e.match_id,i.player,i.person,e.played_home,p->>'role',p->>'position',
    (p->>'rating')::numeric,(p->>'goals')::int,(p->>'assists')::int,(p->>'shots')::int,
    (p->>'passes')::int,(p->>'completed')::int,(p->>'tackles')::int,(p->>'won')::int,
    (p->>'saves')::int,(p->>'redCards')::int
  from football.ft_entries e join football.identities i using(person)
  where (persons is null and e.tournament=cup and e.match_id=game)
     or i.person=any(persons);
$$;
revoke all on function football.materialize_ft(text,bigint,text[]) from public,anon,authenticated;
grant execute on function football.materialize_ft(text,bigint,text[]) to service_role;

create function public.receive_football_ft(batch jsonb) returns integer
language plpgsql security invoker set search_path='' as $$
declare
  cup text:='ft:'||(batch->>'id');
  season_label text:=batch->>'season';
  stamp timestamptz:=(batch->>'received')::timestamptz;
  m jsonb; k bigint; saved int:=0; prior football.fixtures%rowtype;
begin
  perform pg_advisory_xact_lock(270211);
  if stamp is null or cup !~ '^ft:[a-zA-Z0-9_-]+$' or season_label !~ '^20[0-9]{2}/[0-9]{2}$'
    or season_label is null then raise exception 'Invalid calendar'; end if;
  insert into football.seasons values(season_label,left(season_label,4)::int) on conflict do nothing;
  insert into football.tournaments(id,title,game,ft_status,suggested,checked_at)
    values(cup,batch->>'title',batch->>'game',batch->>'status',season_label,stamp)
    on conflict(id) do update set title=excluded.title,game=excluded.game,ft_status=excluded.ft_status,
      suggested=excluded.suggested,checked_at=excluded.checked_at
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
revoke all on function public.receive_football_ft(jsonb) from public,anon,authenticated;
grant execute on function public.receive_football_ft(jsonb) to service_role;

-- Bind approval to the exact players, fixtures and saved mappings shown to the admin.
create function football.review_ft(command jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  op text:=command->>'operation'; choices jsonb:=coalesce(command->'choices','{}');
  rev text; last_batch football.audit%rowtype; links jsonb; added int; result jsonb;
  undo_ready boolean; ids text[];
begin
  if auth.uid() is null or public.is_admin() is not true then
    raise exception 'Admin required' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(270211);
  lock table football.identities,football.fixtures,football.appearances in share row exclusive mode;
  select * into last_batch from football.audit where entity='ft_mapping' order by id desc limit 1;
  select md5(jsonb_build_array(last_batch.id,choices,
    (select jsonb_agg(jsonb_build_array(tournament,match_id,home,away,home_goals,away_goals,ft_sheet) order by tournament,match_id)
      from football.fixtures where ft_sheet is not null),
    (select jsonb_agg(i order by person) from football.identities i),
    (select jsonb_agg(jsonb_build_array(id,nickname,shirt_number) order by id) from public.players where is_active),
    (select jsonb_agg(a order by tournament,match_id,player) from football.appearances a))::text) into rev;
  if op is not null and rev is distinct from (command->>'version') then
    raise exception 'Stale preview' using errcode='40001';
  end if;
  undo_ready:=coalesce(last_batch.action='IMPORT' and last_batch.current_row->'apps'=
    (select jsonb_agg(a order by tournament,match_id,player) from football.appearances a
      where (last_batch.current_row->'links') ? a.person),false);
  if op='undo' then
    if not undo_ready then raise exception 'Changed history' using errcode='40001'; end if;
    delete from football.identities i where last_batch.current_row->'links'->>i.person=i.player::text;
    if not found then raise exception 'No mapping'; end if;
    insert into football.audit(actor,entity,action,previous) values(auth.uid(),'ft_mapping','UNDO',jsonb_build_object('batch',last_batch.id));
    return jsonb_build_object('removed',jsonb_array_length(last_batch.current_row->'apps'));
  end if;
  with candidates as (
    select distinct e.person,e.label,e.tournament,e.match_id,nullif(choices->>e.person,'') selected
    from football.ft_entries e left join football.identities i using(person) where i.person is null
  ), reviewed as (
    select c.*,p.id player, (c.selected is not null and (p.id is null or
      count(*) over(partition by c.tournament,c.match_id,c.selected)>1 or exists(
        select from football.appearances a where a.tournament=c.tournament and a.match_id=c.match_id and a.player=p.id))) conflict
    from candidates c left join public.players p on p.id::text=c.selected and p.is_active
  ), grouped as (
    select person,jsonb_agg(distinct label) names,count(*) matches,selected,bool_or(conflict) conflict
    from reviewed group by person,selected
  )
  select jsonb_build_object('version',rev,'canUndo',undo_ready,
    'rows',coalesce(jsonb_agg(jsonb_build_object('id',person,'names',names,'matches',matches,'selected',selected,
      'suggestions','[]'::jsonb,'player',selected,'conflict',conflict) order by person),'[]'),
    'players',(select jsonb_agg(jsonb_build_object('id',id,'name',nickname,'shirt_number',shirt_number) order by shirt_number)
      from public.players where is_active),
    'held',(select jsonb_agg(tournament||'/'||match_id) from football.fixtures where ft_sheet @> '{"held":true}'),
    'before',(select count(*) from football.appearances),'newMatches',0,
    'appearances',coalesce(sum(matches) filter(where selected is not null and not conflict),0)),
    jsonb_object_agg(person,selected) filter(where selected is not null),array_agg(person) filter(where selected is not null)
  into result,links,ids from grouped;
  if op is null then return result; end if;
  if op<>'save' or links is null or result->'rows' @> '[{"conflict":true}]' then
    raise exception 'Invalid selection' using errcode='22023';
  end if;
  insert into football.identities(person,player) select key,value::uuid from jsonb_each_text(links);
  perform football.materialize_ft(null,null,ids);
  select count(*) into added from football.appearances where person=any(ids);
  insert into football.audit(actor,entity,action,current_row)
    select auth.uid(),'ft_mapping','IMPORT',jsonb_build_object('links',links,'apps',jsonb_agg(a order by tournament,match_id,player))
    from football.appearances a where person=any(ids);
  return jsonb_build_object('added',added,'total',(select count(*) from football.appearances));
end $$;
revoke all on function football.review_ft(jsonb) from public,anon;
grant execute on function football.review_ft(jsonb) to authenticated;
create function public.review_football_ft(command jsonb) returns jsonb language sql security invoker set search_path=''
as $$ select football.review_ft(command) $$;
revoke all on function public.review_football_ft(jsonb) from public,anon;
grant execute on function public.review_football_ft(jsonb) to authenticated;
