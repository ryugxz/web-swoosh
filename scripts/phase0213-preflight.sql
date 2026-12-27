-- อ่านเฉพาะสถานะโครงสร้างและสิทธิ์ ไม่อ่านข้อมูลผู้เล่นหรือข้อมูลยืนยันตัวตน
with checks as (
  select to_regclass('public.club_games') is not null
    and to_regclass('public.club_reports') is not null
    and to_regclass('public.club_registration') is not null
    and to_regclass('public.club_sync') is not null
    and to_regprocedure('public.is_admin()') is not null as baseline,
    to_regclass('public.club_ea_status') is not null as archive,
    to_regclass('public.club_lineups') is not null as lineups,
    to_regnamespace('football') is not null as football,
    to_regprocedure('public.player_football_profile(uuid)') as profile,
    to_regprocedure('public.manage_football_seasons(jsonb)') as seasons,
    to_regprocedure('public.review_football_ft(jsonb)') as review,
    to_regprocedure('public.ft_calendar()') as calendar,
    to_regprocedure('public.save_ft_calendar(jsonb)') as save_calendar,
    to_regclass('football.ft_snapshots') as snapshots,
    to_regprocedure('public.receive_football_ft(jsonb)') as ingest
)
select baseline,archive,lineups,football,
  calendar is not null and save_calendar is not null and snapshots is not null as calendar_api,
  has_function_privilege('anon',calendar,'execute')
    and has_function_privilege('authenticated',calendar,'execute')
    and has_function_privilege('service_role',calendar,'execute')
    and has_function_privilege('service_role',save_calendar,'execute')
    and not has_function_privilege('anon',save_calendar,'execute')
    and not has_function_privilege('authenticated',save_calendar,'execute')
    and not has_table_privilege('anon',snapshots,'select')
    and not has_table_privilege('authenticated',snapshots,'select')
    and exists(select from pg_class where oid=snapshots and relrowsecurity)
    as calendar_grants_ok,
  profile is not null as profile_api,seasons is not null as seasons_api,
  review is not null as review_api,ingest is not null as ingest_api,
  has_function_privilege('anon',profile,'execute')
    and not has_function_privilege('anon',seasons,'execute')
    and not has_function_privilege('anon',review,'execute')
    and not has_function_privilege('anon',ingest,'execute')
    and not has_function_privilege('authenticated',ingest,'execute')
    and has_function_privilege('authenticated',review,'execute')
    and has_function_privilege('authenticated',seasons,'execute')
    and has_function_privilege('service_role',ingest,'execute')
    and not has_table_privilege('anon',to_regclass('public.football_player_matches'),'select')
    and not has_table_privilege('anon',to_regclass('public.football_season_totals'),'select')
  as grants_ok
from checks;
