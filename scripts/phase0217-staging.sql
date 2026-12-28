-- ใช้กับ Staging จำลองเท่านั้น ย้อนทุกการทดสอบในรอบเดียว
begin;
do $qa$
declare
  stamp timestamptz:='2099-01-01T00:00:00Z';
  batch jsonb:='{"id":"qa217","title":"Demo D1","game":"EAFC25","season":"2024/25","status":"ONGOING","received":"2099-01-01T00:00:00Z",
    "games":[{"id":21701,"home":"6609798d55398026bf3eac3b","away":"qa-away","kickoff":"2024-12-05T12:00:00Z","hg":1,"ag":0}]}';
  item jsonb;
  keeper uuid;
  admin_id uuid;
begin
  select id into strict keeper from public.players where nickname='DemoKeeper';
  select id into strict admin_id from public.profiles where role='admin' and status='active' limit 1;
  if to_regclass('public.club_scheduler') is not null or (select count(*) from public.players)<>3
    or exists(select from football.tournaments where id='ft:qa217')
    or exists(select from public.club_lineups where ft_id=21701)
    or not exists(select from football.identities where person='qa-keeper' and player=keeper)
    or has_function_privilege('anon','public.ft_archive_progress()','execute')
    or has_function_privilege('authenticated','public.record_ft_lineup(jsonb)','execute')
    or has_function_privilege('authenticated','public.sync_ft_directory(jsonb,timestamptz)','execute')
  then raise exception 'Unexpected staging baseline'; end if;
  item:=(batch#>'{games,0}')||jsonb_build_object('cup','ft:qa217','checked',stamp);
  set local role service_role;
  perform public.receive_football_ft(batch);
  perform public.sync_ft_directory('[{"id":"qa217","title":"Demo D1 · Season 5","group":"Demo Season 5","groupId":"s5","status":"COMPLETED"},
    {"id":"qaWait","title":"Demo Future","group":"Demo Season 7","groupId":"s7","status":"UPCOMING","empty":true}]',stamp);
  perform public.record_ft_lineup(item||'{"error":true}');
  if not (public.ft_archive_progress()->'games' @> '[{"id":21701,"state":"retry"}]') then raise exception 'Retry failed'; end if;
  item:=item||'{"checked":"2099-01-02T00:00:00Z","sides":[{"starters":[{"playername":"DemoKeeper"}],"subs":[],"score":[1,0]},null],
    "sheet":{"held":false,"rated":true,"entries":[{"person":"qa-keeper","name":"DemoKeeper","position":"GK","role":"start","rating":8,"saves":3}]}}';
  if not public.record_ft_lineup(item) then raise exception 'Save failed'; end if;
  perform public.record_ft_lineup((item-'sheet')||'{"checked":"2099-01-03T00:00:00Z"}');
  if public.record_ft_lineup(item) then raise exception 'Stale retry'; end if;
  reset role;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id)::text,true);
  set local role authenticated;
  if not (public.ft_archive_progress() @> '{"waiting":["Demo Season 7"],"games":[{"id":21701,"state":"rated","ratings":1}]}')
    or not exists(select from football.tournaments where id='ft:qa217' and ft_status='COMPLETED')
    or exists(select from football.tournaments where id='ft:qaWait') then raise exception 'Admin projection'; end if;
  reset role;
  set local role anon;
  if not (public.player_football_profile(keeper)->'games' @> '[{"match_id":21701,"rating":8}]') then raise exception 'Profile mismatch'; end if;
  reset role;
end $qa$;
select 'passed' verification;
rollback;