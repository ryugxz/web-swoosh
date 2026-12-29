-- เฉพาะ web-swoosh-staging ชุดจำลอง ย้อนทุกการเขียน
begin;
set local statement_timeout='12s';
do $qa$
declare
  keeper uuid;
  admin_id uuid;
  cmd jsonb;
  body jsonb;
begin
  select id into strict keeper from public.players where nickname='DemoKeeper';
  select id into strict admin_id from public.profiles where role='admin' and status='active' limit 1;
  if to_regclass('public.club_scheduler') is not null or (select count(*) from public.players)<>3
    or exists(select from public.club_reports) or exists(select from football.tournaments where id='ft:qa310')
    or not exists(select from football.identities where person='qa-keeper' and player=keeper)
    or has_function_privilege('anon','public.review_ea_players(jsonb)','execute')
    or has_function_privilege('authenticated','football.refresh_ea_auto()','execute')
    or has_table_privilege('authenticated','football.ea_auto','select')
    or has_table_privilege('anon','football.ea_evidence','select')
  then raise exception 'Unexpected baseline or grants'; end if;
  set local role service_role;
  perform public.receive_football_ft('{"id":"qa310","title":"Demo 310","game":"EAFC25","season":"2024/25","status":"ONGOING","received":"2099-01-01T00:00:00Z",
    "games":[{"id":31001,"home":"6609798d55398026bf3eac3b","away":"qa-away","kickoff":"2024-12-05T12:00:00Z","hg":1,"ag":0,
    "sheet":{"held":false,"rated":false,"entries":[{"person":"qa-keeper","name":"DemoKeeper","position":"GK","role":"start"}]}}]}');
  insert into football.ft_snapshots(tournament,fixtures) values ('ft:qa310',
    '[{"matchId":31001,"kickOff":"2024-12-05T12:00:00Z","team":[{"_id":"6609798d55398026bf3eac3b"},{"_id":"qa-away"}],"fullTime":[1,0]}]');
  insert into public.club_games values ('31001','2024-12-05T12:00:00Z',
    '{"clubs":{"671277":{"players":[{"playername":"DemoKeeper","goals":1,"assists":0,"identityKey":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}]}}}');
  insert into public.club_reports values(31001,'31001',
    '{"id":31001,"teams":["6609798d55398026bf3eac3b","qa-away"],"score":[1,0],"eaScore":[1,0],"kickoff":"2024-12-05T12:00:00Z","squads":[[{"playername":"DemoKeeper"}],[]]}');
  update public.club_sync set status='done' where id=1;
  reset role;
  set local role anon;
  body:=public.player_football_profile(keeper);
  if (body->'games' @> '[{"match_id":31001,"goals":1,"assists":0}]') is not true
    or body::text like '%identityKey%' then raise exception 'Profile'; end if;
  reset role;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid())::text,true);
  set local role authenticated;
  begin
    perform public.review_ea_players();
    raise exception 'Non-admin access';
  exception when insufficient_privilege then null;
  end;
  reset role;
  perform set_config('request.jwt.claim.sub',admin_id::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id)::text,true);
  set local role authenticated;
  cmd:=public.review_ea_players()->0;
  if cmd->>'player' is distinct from keeper::text or cmd->>'automatic' is distinct from 'true' then raise exception 'Auto'; end if;
  perform public.review_ea_players(cmd||'{"action":"remove"}');
  reset role;
  set local role service_role;
  update public.club_sync set status='done' where id=1;
  reset role;
  set local role authenticated;
  if public.review_ea_players()#>>'{0,held}' is distinct from 'true'
    or public.player_football_profile(keeper)->'games' @> '[{"match_id":31001,"goals":1}]' then raise exception 'Hold'; end if;
  perform public.review_ea_players(cmd||'{"action":"confirm"}');
  if public.review_ea_players()#>>'{0,automatic}' is distinct from 'false'
    or (public.player_football_profile(keeper)->'games' @> '[{"match_id":31001,"goals":1}]') is not true then raise exception 'Manual'; end if;
  reset role;
end $qa$;
set local role anon;
explain (analyze,format json) select sum(jsonb_array_length(public.player_football_profile(id)->'games')) from public.players where is_active;
rollback;
