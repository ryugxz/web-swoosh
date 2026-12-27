-- Earlier imports selected only the Swoosh lineup. New rows must specify the side.
alter table football.appearances add column played_home boolean;
update football.appearances a set played_home=(f.home='6609798d55398026bf3eac3b')
from football.fixtures f where f.tournament=a.tournament and f.match_id=a.match_id
  and '6609798d55398026bf3eac3b' in (f.home,f.away);
alter table football.appearances alter column played_home set not null;

create or replace function public.player_football_profile(player_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'seasons',coalesce((select jsonb_agg(s.label order by s.sort_year desc,s.label)
      from football.seasons s where exists (
        select 1 from football.tournaments t where t.season=s.label and not t.hidden
      ) or exists(select 1 from football.profile_defaults d where d.season=s.label)),'[]'),
    'competitions',coalesce((select jsonb_agg(jsonb_build_object(
      'id',t.id,'title',t.title,'season',t.season) order by t.title,t.id)
      from football.tournaments t where not t.hidden and t.season is not null),'[]'),
    'defaults',(select jsonb_build_object('season',d.season,'tournament',t.id)
      from football.profile_defaults d left join football.tournaments t
      on t.id=d.tournament and t.season=d.season and not t.hidden),
    'games',coalesce((select jsonb_agg((to_jsonb(a)-'player') ||
      jsonb_build_object('club_id',case when ap.played_home then f.home else f.away end,
                         'home_name',f.home_name,'away_name',f.away_name,
                         'home_logo',f.home_logo,'away_logo',f.away_logo)
      order by a.kickoff desc nulls last,a.match_id desc,a.tournament)
      from public.football_player_matches a join football.fixtures f using(tournament,match_id)
      join football.appearances ap using(tournament,match_id,player)
      where a.player=player_id),'[]')
  ) where exists(select 1 from public.players p where p.id=player_id and p.is_active)
$$;
revoke all on function public.player_football_profile(uuid) from public;
grant execute on function public.player_football_profile(uuid) to anon,authenticated;
