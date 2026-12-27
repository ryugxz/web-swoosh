create or replace view football.calendar with (security_invoker=true) as
select t.id,t.title,t.season,t.ft_status,t.hidden,count(f.match_id) games,
  count(f.home_goals) finished,
  min(f.kickoff) filter(where f.home_goals is null and f.kickoff>now()) next_kickoff,
  case when count(f.match_id)=0 then 'unknown'
       when count(f.home_goals)=count(f.match_id) then 'all_reported'
       when bool_or(f.home_goals is null and f.kickoff>now()) then 'scheduled'
       else 'awaiting' end as club_status
from football.tournaments t left join football.fixtures f on f.tournament=t.id and '6609798d55398026bf3eac3b' in (f.home,f.away) group by t.id;

create view football.swoosh_appearances with (security_invoker=true) as
select m.* from public.football_player_matches m
join football.appearances a using(tournament,match_id,player)
where (case when a.played_home then m.home else m.away end)='6609798d55398026bf3eac3b';
revoke all on football.swoosh_appearances from public,anon;
grant select on football.swoosh_appearances to authenticated,service_role;

create or replace view public.football_season_totals with (security_invoker=true) as
select season,tournament,player,count(*) as appearances,count(rating) as rated,
       round(avg(rating),2) as average_rating,sum(goals) as goals,count(goals) as goals_reported,
       sum(assists) as assists,count(assists) as assists_reported
from football.swoosh_appearances group by season,tournament,player;

-- Admin-only RPC. Keep the private schema outside PostgREST's exposed schemas.
create or replace function public.manage_football_seasons(command jsonb default '{}'::jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  op text := coalesce(command->>'action','read');
  label text := nullif(btrim(command->>'season'),'');
  target text := nullif(command->>'tournament','');
  new_title text := btrim(command->>'title');
  hide boolean := (command->>'hidden')::boolean;
begin
  if not public.is_admin() then
    raise exception 'Active admin required' using errcode='42501';
  end if;
  if op <> 'read' then
    perform pg_advisory_xact_lock(270203);
  end if;
  case op
    when 'read' then null;
    when 'season' then
      if label is null or label !~ '^20[0-9]{2}/[0-9]{2}$'
        or right(label,2)::int <> (left(label,4)::int+1)%100 then
        raise exception 'Invalid season' using errcode='22023';
      end if;
      insert into football.seasons values(label,left(label,4)::smallint);
    when 'manual' then
      if label is null or new_title is null or length(new_title) not between 1 and 100 then
        raise exception 'Invalid competition' using errcode='22023';
      end if;
      if exists(select 1 from football.tournaments t where t.season=label
        and lower(t.title)=lower(new_title) and t.id like 'manual:%') then
        raise exception 'Duplicate manual competition' using errcode='23505';
      end if;
      insert into football.tournaments(id,title,override_season)
        values('manual:'||gen_random_uuid(),new_title,label);
    when 'edit' then
      if hide is null or not command ? 'season' or (target like 'manual:%' and label is null) then
        raise exception 'Incomplete edit' using errcode='22023';
      end if;
      update football.tournaments t set override_season=label,hidden=hide
        where t.id=target and t.override_season is not distinct from (command->>'previousSeason')
          and t.hidden=(command->>'previousHidden')::boolean;
      if not found then raise exception 'Stale competition' using errcode='40001'; end if;
      if hide then
        update football.profile_defaults set tournament=null where tournament=target;
      end if;
    when 'defaults' then
      if label is null or (target is not null and not exists(
        select 1 from football.tournaments t where t.id=target and t.season=label and not t.hidden for share
      )) then raise exception 'Unavailable selection' using errcode='22023'; end if;
      insert into football.profile_defaults(season,tournament) values(label,target)
        on conflict(singleton) do update set season=excluded.season,tournament=excluded.tournament;
    else raise exception 'Invalid command' using errcode='22023';
  end case;
  return jsonb_build_object(
    'seasons',coalesce((select jsonb_agg(s.label order by s.sort_year desc,s.label) from football.seasons s),'[]'),
    'competitions',coalesce((select jsonb_agg(to_jsonb(c)||jsonb_build_object(
        'suggested',t.suggested,'override',t.override_season,'game',t.game)
        order by c.season desc nulls first,c.title,c.id)
      from football.calendar c join football.tournaments t on t.id=c.id),'[]'),
    'defaults',(select jsonb_build_object('season',d.season,'tournament',d.tournament) from football.profile_defaults d),
    'summary',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select tournament,count(distinct player) players,count(*) appearances from football.swoosh_appearances
      group by tournament) x),'[]')
  );
end $$;
revoke all on function public.manage_football_seasons(jsonb) from public,anon,authenticated;
grant execute on function public.manage_football_seasons(jsonb) to authenticated;

