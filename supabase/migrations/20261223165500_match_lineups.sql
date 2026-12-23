-- Only public matchday fields projected by the sync worker. Never store FT responses.
create table public.club_lineups (
  ft_id bigint primary key,
  kickoff timestamptz not null,
  teams text[] not null check (cardinality(teams)=2),
  sides jsonb not null check (jsonb_typeof(sides)='array' and jsonb_array_length(sides)=2),
  checked_at timestamptz not null default now()
);
alter table public.club_lineups enable row level security;
revoke all on public.club_lineups from public, anon, authenticated;
grant select (ft_id,kickoff,teams,sides) on public.club_lineups to anon, authenticated;
create policy read_lineups on public.club_lineups for select to anon, authenticated using (true);
grant select,insert,update on public.club_lineups to service_role;
