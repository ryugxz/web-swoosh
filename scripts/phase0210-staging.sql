-- Staging QA only. Send the entire transaction in one call.
begin;
do $$
declare
  mid uuid;
  report jsonb;
begin
  select id into strict mid from public.players where nickname='DemoMid';
  if (select count(*) from public.players)<>3 or
     (select count(*) from football.fixtures where tournament in ('ft:qa26','ft:qa27'))<>14 or
     (select count(*) from football.appearances where person='demo-8' and player=mid
        and tournament in ('ft:qa26','ft:qa27'))<>14 then
    raise exception 'Expected isolated staging seed';
  end if;
  if has_table_privilege('anon','football.swoosh_appearances','select')
    or has_function_privilege('anon','public.manage_football_seasons(jsonb)','execute')
    or has_table_privilege('anon','public.football_player_matches','select') then
    raise exception 'Unexpected anonymous grant';
  end if;
  set local role anon;
  report:=public.player_football_profile(mid);
  if jsonb_array_length(report->'games') is distinct from 14 or
    exists(select from jsonb_array_elements(report->'games') g
      where g ?| array['person','confirmed_by','ea','player']) then
    raise exception 'Invalid profile projection';
  end if;
  reset role;
  set local role authenticated;
  begin
    perform public.manage_football_seasons('{}');
    raise exception 'Missing admin guard';
  exception when insufficient_privilege then null;
  end;
  if exists(select from football.swoosh_appearances) then raise exception 'Unexpected non-admin access'; end if;
  reset role;
  set local role service_role;
  insert into football.fixtures(tournament,match_id,home,away,home_goals,away_goals)
    values('ft:qa27',21001,'demo-atlas','6609798d55398026bf3eac3b',0,1);
  insert into football.appearances(tournament,match_id,player,person,played_home,role,goals)
    values('ft:qa27',21001,mid,'demo-8',false,'start',1);
  if (select count(*) from football.swoosh_appearances)<>13
    or jsonb_array_length(public.player_football_profile(mid)->'games') is distinct from 15 then
    raise exception 'New away game missing';
  end if;
  update football.fixtures set away_goals=2 where tournament='ft:qa27' and match_id=21001;
  if (select count(*) from football.swoosh_appearances)<>12 or
    exists(select from football.appearances where tournament='ft:qa27' and match_id=21001) then
    raise exception 'Stale stats after correction';
  end if;
  reset role;
end $$;
select 'passed' as validation;
rollback;
