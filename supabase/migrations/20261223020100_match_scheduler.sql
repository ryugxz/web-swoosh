create table public.club_registration (tournament text primary key, roster jsonb not null);
alter table public.club_registration enable row level security;
revoke all on public.club_registration from public,anon,authenticated;
grant select on public.club_registration to service_role;

create schema if not exists private;
create function private.queue_club_sync() returns bigint language sql security invoker set search_path='' as $$
  select net.http_post(
    url:='https://nsdzplvxseckcempxzzi.supabase.co/functions/v1/sync-matches',
    headers:=jsonb_build_object('Content-Type','application/json','x-sync-token',
      (select decrypted_secret from vault.decrypted_secrets where name='club_sync_token')),
    body:='{}'::jsonb,timeout_milliseconds:=55000);
$$;
revoke all on function private.queue_club_sync() from public,anon,authenticated;
