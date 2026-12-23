create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table public.club_games (
  id text primary key, kickoff timestamptz not null, game jsonb not null
);
create table public.club_reports (
  ft_id bigint primary key, ea_id text unique references public.club_games(id),
  report jsonb not null, constraint verified_game check (report->>'id' = ft_id::text)
);
create table public.club_review (
  ft_id bigint primary key, fixture jsonb not null, candidates jsonb not null,
  suggested text, choice text, checked_at timestamptz not null default now()
);
create table public.club_sync (
  id int primary key check(id=1), started_at timestamptz, finished_at timestamptz,
  status text not null, summary jsonb
);
insert into public.club_sync(id,status) values (1,'idle');
alter table public.club_games enable row level security;
alter table public.club_reports enable row level security;
alter table public.club_review enable row level security;
alter table public.club_sync enable row level security;
revoke all on public.club_games,public.club_reports,public.club_review,public.club_sync from public,anon,authenticated;
grant all on public.club_games,public.club_reports,public.club_review,public.club_sync to service_role;
grant select on public.club_reports to anon,authenticated;
grant select on public.club_review,public.club_sync to authenticated;
create policy read_reports on public.club_reports for select to anon,authenticated using(true);
create policy review_admin on public.club_review for select to authenticated using ((select public.is_admin()));
create policy sync_admin on public.club_sync for select to authenticated using ((select public.is_admin()));

-- A service-only token hash authenticates the scheduler. The secret stays in Vault.
select vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text, 'club_sync_token');
create table public.club_scheduler (token_hash text primary key);
alter table public.club_scheduler enable row level security;
revoke all on public.club_scheduler from public,anon,authenticated;
grant select on public.club_scheduler to service_role;
insert into public.club_scheduler select encode(sha256(convert_to(decrypted_secret,'UTF8')),'hex')
from vault.decrypted_secrets where name='club_sync_token';

create function public.publish_club_reports(batch jsonb, run_at timestamptz, info jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
  perform 1 from public.club_sync where id=1 and started_at=run_at and status='running' for update;
  if not found then raise exception 'Expired sync'; end if;
  delete from public.club_reports where ft_id in (select (x->>'id')::bigint from jsonb_array_elements(batch) x);
  insert into public.club_review(ft_id,fixture,candidates,suggested,choice)
    select (x->>'id')::bigint,x->'fixture',x->'candidates',x->>'suggested',x->>'choice'
    from jsonb_array_elements(batch) x
    on conflict(ft_id) do update set fixture=excluded.fixture,candidates=excluded.candidates,
      suggested=excluded.suggested,choice=excluded.choice,checked_at=now();
  insert into public.club_reports(ft_id,ea_id,report)
    select (x->>'id')::bigint,x->>'selected',x->'report' from jsonb_array_elements(batch) x
    where x->>'selected' is not null;
  update public.club_sync set status='done',finished_at=now(),summary=info where id=1;
end $$;
revoke execute on function public.publish_club_reports(jsonb,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.publish_club_reports(jsonb,timestamptz,jsonb) to service_role;
