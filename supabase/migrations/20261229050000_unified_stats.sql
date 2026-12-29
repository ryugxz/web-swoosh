-- Bind a private pseudonym once, or only a specific archived row for legacy reports.
create table football.ea_links (
  binding text primary key,
  player uuid not null references public.players on delete cascade,
  confirmed_by uuid not null references public.profiles(id),
  confirmed_at timestamptz not null default now()
);
alter table football.ea_links enable row level security;
revoke all on football.ea_links from public,anon,authenticated,service_role;
create trigger ea_link_history after insert or delete on football.ea_links
  for each row execute function football.record_change();

-- Reports are replaceable. Never copy their values into permanent FT appearances.
create view football.ea_candidates with (security_invoker=true) as
with calendar as (
  select s.tournament,m,count(*) over(partition by m->>'matchId') as copies
  from football.ft_snapshots s cross join lateral jsonb_array_elements(s.fixtures) m
  where m->>'matchId' in (select ft_id::text from public.club_reports)
), games as (
  select f.*,r.ea_id, r.report,case when f.home='6609798d55398026bf3eac3b' then 0 else 1 end side,
    g.game#>'{clubs,671277,players}' as squad
  from football.fixtures f join football.tournaments t on t.id=f.tournament
  join public.club_reports r on r.ft_id=f.match_id
  join public.club_games g on g.id=r.ea_id
  join calendar c on c.tournament=f.tournament and c.m->>'matchId'=f.match_id::text
  where t.season is not null and not t.hidden and t.id like 'ft:%'
    and '6609798d55398026bf3eac3b' in (f.home,f.away)
    and f.home_goals is not null and f.ea is null
    and r.report->'teams'=jsonb_build_array(f.home,f.away)
    and r.report->'score'=jsonb_build_array(f.home_goals,f.away_goals)
    and r.report->'eaScore'=r.report->'score'
    and (r.report->>'kickoff')::timestamptz=f.kickoff
    and abs(extract(epoch from g.kickoff-f.kickoff))<=5400
    and not coalesce(f.ft_sheet @> '{"held":true}' or f.ft_sheet @> '{"rated":true}',false)
    and c.copies=1 and c.m->'fullTime'=r.report->'score'
    and c.m#>>'{team,0,_id}'=f.home and c.m#>>'{team,1,_id}'=f.away
    and (c.m->>'kickOff')::timestamptz=f.kickoff
    and not exists(select from football.appearances a where a.tournament=f.tournament and a.match_id=f.match_id
      and a.played_home=(f.home='6609798d55398026bf3eac3b')
      and coalesce(a.rating,a.goals,a.assists,a.shots,a.passes,a.tackles,a.saves,a.red_cards) is not null)
), entries as (
  select g.tournament,g.match_id,g.kickoff,g.ea_id,g.side,slot,
    case when side=0 then away_name else home_name end opponent,
    p-'identityKey' as stats,
    case when p->>'identityKey' ~ '^[a-f0-9]{64}$' then 'id/'||(p->>'identityKey')
      else 'once/'||g.tournament||'/'||g.match_id||'/'||g.ea_id||'/'||slot end binding
  from games g cross join lateral jsonb_array_elements(g.squad) with ordinality x(p,slot)
  where p->>'playername'=g.report->'squads'->g.side->(slot::int-1)->>'playername'
)
select e.*,l.player,count(*) over(partition by e.tournament,e.match_id,e.binding) copies,
  count(*) over(partition by e.tournament,e.match_id,l.player) assignments
from entries e left join football.ea_links l using(binding);
revoke all on football.ea_candidates from public,anon,authenticated,service_role;

create function public.review_ea_players(command jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  op text:=coalesce(command->>'action','read');
  candidate football.ea_candidates;
  target uuid;
begin
  if public.is_admin() is not true then raise insufficient_privilege; end if;
  if op in ('confirm','remove') then
    perform pg_advisory_xact_lock(380038);
    select * into strict candidate from football.ea_candidates
      where ea_id=command->>'game' and slot=(command->>'slot')::int and stats->>'playername'=command->>'name'
        and tournament=command->>'cup' and match_id=(command->>'match')::bigint;
    target:=(command->>'player')::uuid;
    if op='remove' then
      delete from football.ea_links where binding=candidate.binding and player=target;
      if not found then raise serialization_failure; end if;
    else
      if candidate.copies<>1 or not exists(select from public.players where id=target and is_active)
        or exists(select from football.ea_candidates c join football.ea_candidates other using(tournament,match_id)
          where c.binding=candidate.binding and other.player=target)
        or exists(select from football.appearances a
          where a.tournament=candidate.tournament and a.match_id=candidate.match_id and a.player=target
          and (a.role='pending' or a.played_home<>(candidate.side=0)))
      then raise invalid_parameter_value; end if;
      insert into football.ea_links(binding,player,confirmed_by) values(candidate.binding,target,auth.uid());
    end if;
  elsif op<>'read' then raise invalid_parameter_value;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'game',ea_id,'cup',tournament,'match',match_id,'slot',slot,'kickoff',kickoff,'opponent',opponent,
    'name',stats->>'playername','goals',stats->>'goals','assists',stats->>'assists',
    'reusable',binding like 'id/%','player',player,'conflict',copies>1 or (player is not null and assignments>1),
    'blocked',coalesce((select jsonb_agg(a.player) from football.appearances a
      where a.tournament=c.tournament and a.match_id=c.match_id and (a.role='pending' or a.played_home<>(c.side=0))),'[]'))
    order by kickoff desc,slot) from football.ea_candidates c),'[]');
end $$;
revoke all on function public.review_ea_players(jsonb) from public,anon;
grant execute on function public.review_ea_players(jsonb) to authenticated;

create function football.ea_number(value text) returns integer
language sql immutable strict set search_path='' as $$
  select case when value ~ '^[0-9]{1,6}$' then value::int end
$$;
revoke all on function football.ea_number(text) from public,anon,authenticated;

alter function public.player_football_profile(uuid) rename to ft_base_profile;
alter function public.ft_base_profile(uuid) set schema football;
revoke all on function football.ft_base_profile(uuid) from public,anon,authenticated;

create function public.player_football_profile(player_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
with profile as materialized (select football.ft_base_profile(player_id) body),
fallback as (
  select jsonb_build_object(
    'season',t.season,'title',t.title,'tournament',e.tournament,'match_id',e.match_id,
    'kickoff',e.kickoff,'home',f.home,'away',f.away,'home_goals',f.home_goals,'away_goals',f.away_goals,
    'home_name',f.home_name,'away_name',f.away_name,'home_logo',f.home_logo,'away_logo',f.away_logo,
    'club_id','6609798d55398026bf3eac3b','source','EA','role',coalesce(a.role,'played'),'position',a.position,
    'rating',case when e.stats->>'rating' ~ '^[0-9]{1,2}([.][0-9]{1,3})?$' then
      case when (e.stats->>'rating')::numeric>0 and (e.stats->>'rating')::numeric<=10 then (e.stats->>'rating')::numeric end end,
    'goals',football.ea_number(e.stats->>'goals'),'assists',football.ea_number(e.stats->>'assists'),
    'shots',football.ea_number(e.stats->>'shots'),'saves',football.ea_number(e.stats->>'saves'),
    'red_cards',football.ea_number(e.stats->>'redcards'),'passes',n.passes,'tackles',n.tackles,
    'completed',case when n.completed<=n.passes then n.completed end,
    'won',case when n.won<=n.tackles then n.won end
  ) item
  from football.ea_candidates e
  join football.fixtures f using(tournament,match_id)
  join football.tournaments t on t.id=f.tournament
  left join football.appearances a on a.tournament=e.tournament and a.match_id=e.match_id and a.player=e.player
  cross join lateral (select football.ea_number(e.stats->>'passattempts') passes,
    football.ea_number(e.stats->>'passesmade') completed,football.ea_number(e.stats->>'tackleattempts') tackles,
    football.ea_number(e.stats->>'tacklesmade') won) n
  where e.player=player_id and e.copies=1 and e.assignments=1
    and (a.player is null or (a.role<>'pending' and a.played_home=(e.side=0)))
), combined as (
  select distinct on (item->>'tournament',item->>'match_id') item from (
    select item,1 priority from fallback
    union all select x,2 from profile,jsonb_array_elements(body->'games') x
  ) candidates order by item->>'tournament',item->>'match_id',priority
)
select jsonb_set(body,'{games}',coalesce((select jsonb_agg(item order by (item->>'kickoff')::timestamptz desc nulls last,
  (item->>'match_id')::bigint desc,item->>'tournament') from combined),'[]'))
from profile
$$;
revoke all on function public.player_football_profile(uuid) from public;
grant execute on function public.player_football_profile(uuid) to anon,authenticated;
