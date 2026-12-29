-- ใช้เฉพาะกรณีต้องพัก Release 03.1 หลังลง migration ทั้งสองแล้ว
-- หยุดส่วนเพิ่มโดยไม่ลบการยืนยัน ประวัติ หรือรายงานต้นทาง
begin;
set local lock_timeout='3s';
alter table public.club_sync disable trigger auto_players;
select pg_advisory_xact_lock(380038);
revoke execute on function public.review_ea_players(jsonb) from public,anon,authenticated;
create or replace function public.player_football_profile(player_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select football.ft_base_profile(player_id)
$$;
commit;
