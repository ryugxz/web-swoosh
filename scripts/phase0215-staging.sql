-- ใช้เฉพาะ Staging กับชุดจำลองจาก verify-release-staging แล้วคืนข้อมูลเดิม
begin;
do $qa$
declare
  samples jsonb := '__SYNTHETIC_CASES__';
  sample jsonb; keeper uuid; n integer:=0; stamp timestamptz; result jsonb;
begin
  select id into strict keeper from public.players where nickname='DemoKeeper';
  if jsonb_array_length(samples)<>4 or to_regclass('public.club_scheduler') is not null
    or not exists(select from football.identities where player=keeper and person='qa-keeper')
    or exists(select from football.tournaments where id='ft:qa215')
    or exists(select from public.club_review where ft_id=21501)
    or exists(select from public.club_lineups where ft_id=21501)
    or has_function_privilege('anon','public.save_ft_calendar(jsonb)','execute')
    or has_function_privilege('authenticated','public.save_ft_calendar(jsonb)','execute')
    or has_table_privilege('anon','football.ft_snapshots','select')
    or has_table_privilege('authenticated','public.club_registration','select')
  then raise exception 'Unexpected QA baseline'; end if;
  for sample in select value from jsonb_array_elements(samples) loop
    n:=n+1;
    stamp:=(sample#>>'{profile,received}')::timestamptz;
    set local role service_role;
    perform 1 from public.club_registration limit 1;
    update public.club_sync set status='running',started_at=stamp where id=1;
    perform public.save_ft_calendar(sample->'batch');
    if public.receive_football_ft(sample->'profile')<>1 then raise exception 'Ingest %',n; end if;
    insert into public.club_lineups select * from jsonb_populate_recordset(null::public.club_lineups,sample->'lineup')
      on conflict(ft_id) do update set sides=excluded.sides,checked_at=excluded.checked_at;
    perform public.publish_club_reports(sample->'review',stamp,'{}');
    if not exists(select from public.club_review where ft_id=21501 and fixture->'score'=sample#>'{batch,0,fixtures,0,fullTime}')
      then raise exception 'Review %',n; end if;
    reset role;
    set local role anon;
    if not public.ft_calendar() @> jsonb_build_array((sample#>'{batch,0}') - 'game' - 'received') then raise exception 'Public calendar %',n; end if;
    result:=public.player_football_profile(keeper);
    if (select count(*) from jsonb_array_elements(result->'games') g where g->>'match_id'='21501')
      <>(case when n in (2,3) then 1 else 0 end) or result::text like '%qa-keeper%' then raise exception 'Profile %',n; end if;
    if n in (2,3) and (not result->'games' @> '[{"match_id":21501,"rating":8,"saves":3}]'
      or not exists(select 1 from public.club_lineups where ft_id=21501 and sides#>>'{0,starters,0,ftStats,rating}'='8'))
      then raise exception 'Lineup %',n; end if;
    reset role;
  end loop;
end $qa$;
select 'passed' as verification;
rollback;
