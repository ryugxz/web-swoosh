-- Development example data for match-player statistics.
-- This is intentionally limited and will be replaced by future league sync data.

insert into public.match_player_stats (
  match_id,
  player_id,
  rating,
  minutes,
  goals,
  assists,
  shots,
  passes,
  pass_accuracy,
  yellow_cards,
  red_cards
)
select
  m.id,
  p.id,
  8.5,
  90,
  2,
  0,
  4,
  42,
  88.00,
  0,
  0
from public.matches m
join public.players p on p.nickname = 'TtentT'
where m.home_team = 'Team Swoosh' and m.away_team = 'Phoenix Lighten FC' and m.status = 'completed'
on conflict (match_id, player_id) do update set
  rating = excluded.rating,
  minutes = excluded.minutes,
  goals = excluded.goals,
  assists = excluded.assists,
  shots = excluded.shots,
  passes = excluded.passes,
  pass_accuracy = excluded.pass_accuracy,
  yellow_cards = excluded.yellow_cards,
  red_cards = excluded.red_cards;

insert into public.match_player_stats (
  match_id,
  player_id,
  rating,
  minutes,
  goals,
  assists,
  shots,
  passes,
  pass_accuracy,
  yellow_cards,
  red_cards
)
select
  m.id,
  p.id,
  8.2,
  82,
  0,
  2,
  3,
  38,
  91.00,
  0,
  0
from public.matches m
join public.players p on p.nickname = 'AwayLikeIce'
where m.home_team = 'Team Swoosh' and m.away_team = 'Phoenix Lighten FC' and m.status = 'completed'
on conflict (match_id, player_id) do update set
  rating = excluded.rating,
  minutes = excluded.minutes,
  goals = excluded.goals,
  assists = excluded.assists,
  shots = excluded.shots,
  passes = excluded.passes,
  pass_accuracy = excluded.pass_accuracy,
  yellow_cards = excluded.yellow_cards,
  red_cards = excluded.red_cards;
