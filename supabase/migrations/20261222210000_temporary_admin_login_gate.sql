-- Temporary login restriction. Disable this Custom Access Token hook in Auth
-- before reopening membership. Never infer privileges from signup metadata.
create function public.swoosh_admin_only(event jsonb)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select case when exists (
    select 1 from public.profiles p
    where p.id = (event->>'user_id')::uuid
      and p.role = 'admin' and p.status = 'active'
  ) then event
  else jsonb_build_object('error', jsonb_build_object(
    'http_code', 403, 'message', 'Admin access only'
  )) end;
$$;
revoke all on function public.swoosh_admin_only(jsonb) from public, anon, authenticated;
grant execute on function public.swoosh_admin_only(jsonb) to supabase_auth_admin;
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active');
$$;
