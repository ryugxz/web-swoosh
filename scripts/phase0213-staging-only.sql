-- เฉพาะ web-swoosh-staging หลังอนุมัติ ห้ามใช้กับ Production
do $$
begin
  if to_regclass('public.club_scheduler') is not null
    or to_regclass('public.club_registration') is not null
    or (select count(*) from public.players)<>3
    or (select count(*) from public.players where nickname in ('DemoKeeper','DemoMid','DemoStriker'))<>3
    or (select count(*) from football.tournaments where id in ('ft:qa25','ft:qa26','ft:qa27'))<>3
  then raise exception 'Expected isolated QA project'; end if;
  create table public.club_registration (tournament text primary key, roster jsonb not null);
  alter table public.club_registration enable row level security;
  revoke all on public.club_registration from public,anon,authenticated;
  grant select on public.club_registration to service_role;
end $$;
