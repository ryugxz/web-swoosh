-- Run only on the Staging demo. All changes below are rolled back.
begin;
do $$
declare
  base integer; b jsonb; keeper uuid; report jsonb;
begin
  select count(*) into base from football.appearances;
  select id into strict keeper from public.players where nickname='DemoKeeper';
  if not exists(select from football.identities where player=keeper and person='qa-keeper')
     or not exists(select from football.tournaments where id='ft:qa25' and title='Demo Cup')
     or exists(select from football.fixtures where match_id=21201) then raise exception 'Unexpected test dataset'; end if;
  b:='{"id":"qa25","title":"Demo Cup","game":"EAFC25","season":"2024/25","received":"2099-01-01T00:00:00Z",
    "games":[{"id":21201,"home":"demo-atlas","away":"6609798d55398026bf3eac3b","hg":0,"ag":1,
    "kickoff":"2025-02-04T12:00:00Z","sheet":{"rated":true,"held":false,"entries":[
    {"person":"qa-keeper","name":"DemoKeeper","position":"GK","role":"start","rating":8,"saves":3},
    {"person":"qa-unconfirmed","name":"DemoKeeper","position":"CB","role":"start","rating":7}]}}]}';
  set local role service_role;
  perform public.receive_football_ft(b);
  perform public.receive_football_ft(jsonb_set(b,'{received}','"2099-01-02T00:00:00Z"'));
  if (select count(*) from football.appearances)<>base+1 then raise exception 'Duplicate or missing appearance'; end if;
  reset role;
  set local role anon;
  report:=public.player_football_profile(keeper);
  if not (report->'games' @> '[{"match_id":21201,"rating":8,"saves":3}]') or report::text like '%qa-keeper%' then
    raise exception 'Projection mismatch';
  end if;
  reset role;
  set local role service_role;
  perform public.receive_football_ft(jsonb_set(jsonb_set(b #- '{games,0,sheet}','{games,0,ag}','0'),'{received}','"2099-01-03T00:00:00Z"'));
  perform public.receive_football_ft(b);
  if (select count(*) from football.appearances)<>base or
    not exists(select from football.fixtures where match_id=21201 and away_goals=0 and ft_sheet is null) then
    raise exception 'Stale result or stats';
  end if;
  reset role;
end $$;
select 'passed' as verification;
rollback;
