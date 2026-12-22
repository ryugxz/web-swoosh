-- Development match seed data.
-- Sample history includes completed, upcoming, and cancelled fixtures.

insert into public.matches (
  league,
  season,
  matchday,
  date,
  home_team,
  away_team,
  home_score,
  away_score,
  result,
  status
)
select * from (
  values
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 1', now() - interval '7 days', 'Team Swoosh', 'Phoenix Lighten FC', 2, 1, 'win', 'completed'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 2', now() - interval '3 days', 'River City FC', 'Team Swoosh', 1, 0, 'loss', 'completed'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 3', now() - interval '1 day', 'Team Swoosh', 'Kowloon Tigers', 1, 1, 'draw', 'completed'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 4', now() + interval '2 days', 'Team Swoosh', 'North Star FC', null, null, null, 'scheduled'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 5', now() + interval '5 days', 'Harbor City FC', 'Team Swoosh', null, null, null, 'scheduled'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 6', now() + interval '10 days', 'Team Swoosh', 'Metro Eleven', null, null, null, 'scheduled'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 7', now() - interval '14 days', 'Team Swoosh', 'Sunset Athletic', 0, 2, 'loss', 'completed'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 8', now() - interval '20 days', 'East Bay United', 'Team Swoosh', 2, 2, 'draw', 'completed'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 9', now() + interval '14 days', 'Team Swoosh', 'Mekong Rangers', null, null, null, 'postponed'),
    ('Bangkok Pro Clubs', '2026 Season 1', 'Week 10', now() + interval '21 days', 'City Lights FC', 'Team Swoosh', null, null, null, 'cancelled')
) as v(league, season, matchday, date, home_team, away_team, home_score, away_score, result, status)
where not exists (
  select 1 from public.matches m
  where m.league = v.league and m.season = v.season and m.matchday = v.matchday
);
