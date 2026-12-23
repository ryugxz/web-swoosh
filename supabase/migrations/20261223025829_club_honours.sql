create table public.club_honours (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  edition text not null check (length(trim(edition)) between 1 and 40),
  type text not null check (type in ('cup', 'league')),
  created_at timestamptz not null default now()
);

create unique index club_honours_edition on public.club_honours (lower(trim(name)), lower(trim(edition)));
alter table public.club_honours enable row level security;
revoke all on public.club_honours from public, anon, authenticated;
grant select on public.club_honours to anon, authenticated;
grant insert (name, edition, type), update (name, edition, type), delete on public.club_honours to authenticated;
create policy "Read championships" on public.club_honours for select to anon, authenticated using (true);
create policy "Add championships" on public.club_honours for insert to authenticated with check ((select public.is_admin()));
create policy "Edit championships" on public.club_honours for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Remove championships" on public.club_honours for delete to authenticated using ((select public.is_admin()));

insert into public.club_honours (name, edition, type, created_at) values
  ('TEL Cup', '2025', 'cup', now()),
  ('FT Fusion League', 'Season 2 · 2024/25', 'league', now() - interval '1 second');
