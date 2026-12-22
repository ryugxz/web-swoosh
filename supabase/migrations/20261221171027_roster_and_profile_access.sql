-- Squad membership is independent of injury/loan status.
alter table public.players
  add column if not exists roster_group text not null default 'official'
    check (roster_group in ('official', 'spare')),
  add column if not exists birth_province text,
  add column if not exists instagram text;

-- Profiles include email. The signup trigger already creates member profiles.
alter policy "Public profiles are viewable by everyone." on public.profiles
  to authenticated using ((select auth.uid()) = id or (select public.is_admin()));
alter policy "Users can insert their own profile." on public.profiles
  to authenticated with check ((select auth.uid()) = id and role = 'member' and status = 'active');
revoke execute on function public.handle_new_auth_user() from public, anon, authenticated;

create or replace function public.guard_profile_fields()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin()
     and (new.id, new.role, new.status, new.email, new.created_at)
         is distinct from (old.id, old.role, old.status, old.email, old.created_at) then
    raise exception 'Restricted profile fields' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_profile_fields() from public, anon, authenticated;
create or replace trigger guard_profile_fields before update on public.profiles
  for each row execute function public.guard_profile_fields();
