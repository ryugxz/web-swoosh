-- Synthetic QA data only. Run against an empty football schema with three demo accounts.
do $$
declare mid uuid;
begin
  if (select count(*) from public.players)<>3 or
     (select count(distinct nickname) from public.players where is_active and nickname in ('DemoKeeper','DemoMid','DemoStriker'))<>3
     or exists(select 1 from football.tournaments) then raise exception 'Expected isolated QA database'; end if;
  select id into strict mid from public.players where nickname='DemoMid';
  insert into football.seasons values ('2025/26',2025),('2026/27',2026);
  insert into football.tournaments(id,title,game,suggested) values
    ('ft:qa26','Demo League','EAFC26','2025/26'),('ft:qa27','Demo League','EAFC27','2026/27');
  insert into football.identities values ('demo-8',mid);
  insert into football.fixtures(tournament,match_id,home,away,home_name,away_name,kickoff,home_goals,away_goals,source)
    select case when n<=2 then 'ft:qa26' else 'ft:qa27' end,n,
      case when n<=2 then 'demo-west' else '6609798d55398026bf3eac3b' end,
      case when n<=2 then 'demo-harbour' else 'demo-atlas' end,
      case when n<=2 then 'West City' else 'SWOOSH FC' end,
      case when n<=2 then 'Harbour FC' else 'Atlas FC' end,
      (case when n<=2 then timestamptz '2025-12-01 14:00Z' else timestamptz '2026-12-01 14:00Z' end)+n*interval '1 day',
      n%3,1,'FT' from generate_series(1,14) as n;
  insert into football.appearances(tournament,match_id,player,person,role,position,rating,goals,assists,played_home)
    select tournament,match_id,mid,'demo-8','start','CM',
      case when match_id<>14 then 7+match_id%3*0.5 end,
      case when match_id<>14 then (match_id<=2 or home_goals>0)::int end,
      case when match_id<>14 then (match_id>2 and home_goals=2)::int end,match_id>2
    from football.fixtures where tournament in ('ft:qa26','ft:qa27');
end $$;
