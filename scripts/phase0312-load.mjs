// Synthetic only. Measure database reads independently of HTTP and rendering.
import {openDevDb} from './dev-db.mjs';
import {initSeasons,executeSeasons} from './seasons-fixture.mjs';
import {initPlayerDemo} from './player-demo.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {seedAutoDemo} from './ea-link-demo.mjs';
import assert from 'node:assert/strict';

const db=await openDevDb('memory://');
try {
  await initSeasons(db);
  await initPlayerDemo(db);
  await initCalendar(db);
  await seedAutoDemo(db);
  await db.exec(`
    create temp table bulk as
      select n, jsonb_agg(jsonb_build_object('playername',case when i=1 then 'Demo Eight' else 'Demo '||i end,
        'goals',case when i=1 then 1 else 0 end,'assists',0) order by i) squad
      from generate_series(31201,31446) n cross join generate_series(1,11) i group by n;
    insert into football.fixtures(tournament,match_id,home,away,kickoff,home_goals,away_goals,source,ft_sheet)
      select tournament,n,home,away,kickoff,1,0,'FT',ft_sheet from football.fixtures cross join bulk
      where tournament='ft:A' and match_id=2;
    insert into football.appearances(tournament,match_id,player,person,role,played_home)
      select tournament,n,player,person,role,played_home from football.appearances cross join bulk
      where tournament='ft:A' and match_id=2 and person='demo-8';
    update football.ft_snapshots s set fixtures=fixtures||(select jsonb_agg(jsonb_set(m,'{matchId}',to_jsonb(n)))
      from jsonb_array_elements(s.fixtures) m cross join bulk where m->>'matchId'='2') where tournament='ft:A';
    insert into public.club_games select n::text,kickoff,jsonb_set(game,'{clubs,671277,players}',squad)
      from public.club_games cross join bulk where id='38002';
    insert into public.club_reports select n,n::text,jsonb_set(jsonb_set(report,'{id}',to_jsonb(n)),'{squads,0}',squad)
      from public.club_reports cross join bulk where ft_id=2;
    analyze football.fixtures; analyze football.appearances; analyze public.club_reports; analyze public.club_games;
  `);
  const started=performance.now();
  await db.exec("update public.club_sync set status='done' where id=1");
  const synced=performance.now();
  const rows=await executeSeasons(db,{action:'eaPlayers',input:{}});
  const reviewed=performance.now();
  assert.equal(rows.length,246*11+3);
  assert.equal(rows.filter(r=>r.automatic).length,247);
  await db.exec('set role anon');
  const {rows:[{games}]}=await db.query(`select jsonb_array_length(public.player_football_profile(id)->'games') games
    from public.players where nickname='DemoMid'`);
  assert(games>=246);
  console.log({rows:rows.length,syncMs:Math.round(synced-started),reviewMs:Math.round(reviewed-synced),
    profileMs:Math.round(performance.now()-reviewed)});
} finally {await db.close();}
