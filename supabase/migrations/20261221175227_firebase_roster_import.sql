create schema if not exists swoosh_import;
revoke all on schema swoosh_import from public, anon, authenticated;
create table swoosh_import.snapshots (
  source text primary key,
  payload jsonb not null,
  captured_at timestamptz not null default now()
);
revoke all on table swoosh_import.snapshots from public, anon, authenticated;
alter table swoosh_import.snapshots enable row level security;
alter table public.players add column firebase_id text unique;
alter policy "Players are viewable by everyone." on public.players
  using (is_active or (select public.is_admin()));
