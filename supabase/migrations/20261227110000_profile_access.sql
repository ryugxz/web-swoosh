-- Anonymous reads use only the filtered player RPC. Direct views respect caller RLS.
alter view public.football_player_matches set (security_invoker=true);
revoke all on public.football_player_matches,public.football_season_totals from anon,public;
