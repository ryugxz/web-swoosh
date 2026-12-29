import test from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {initSeasons,executeSeasons} from './seasons-fixture.mjs';
import {initPlayerDemo,readPlayerDemo} from './player-demo.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {seedEaDemo} from './ea-link-demo.mjs';
import {sanitize} from './ea-collector.mjs';
import {archiveInput} from '../supabase/functions/sync-matches/sync.mjs';
import {combineCalendars} from '../src/services/fixtures.js';
import {seasonStats} from '../src/services/seasonStats.js';
import {playerLeaders} from '../src/services/playerLeaders.js';
import {playerGames,metric} from '../src/services/playerSeasonStats.mjs';

test('collector preserves only a private Swoosh pseudonym, never array indexes',()=>{
  const row={playername:'Example',goals:'0'};
  const safe=sanitize({matchId:'38',timestamp:1700000000,
    clubs:{671277:{score:0,matchType:5},22:{score:0,matchType:5}},
    players:{671277:{12345678901:row},22:{876543219:row}}});
  assert(!JSON.stringify(safe).includes('12345678901'));
  assert(!safe.players[22][0].identityKey);
  const collect=()=>archiveInput({games:[safe],collectedAt:'2025-01-01'},true).games[0].game.clubs[671277].players[0];
  assert.match(collect().identityKey,/^[a-f0-9]{64}$/);
  delete safe.players[671277][0].identityKey;
  assert.equal(collect().identityKey,undefined);
});

test('admin-only EA confirmation, profile and leaders agree, FT priority and removal',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await initPlayerDemo(db);
  await initCalendar(db);
  await seedEaDemo(db);
  const review=input=>executeSeasons(db,{action:'eaPlayers',input});
  const mid=(await db.query("select id from public.players where nickname='DemoMid'")).rows[0].id;
  const games=async()=> (await readPlayerDemo(db,mid)).games.filter(g=>g.season==='2025/26');
  await db.exec('set role anon');
  for(const sql of ['select public.review_ea_players()','select * from football.ea_links','select * from football.ea_candidates']){
    await assert.rejects(db.query(sql),{code:'42501'});
  }
  await db.exec('reset role; set role authenticated');
  await assert.rejects(db.query('select public.review_ea_players()'),{code:'42501'});
  await db.exec('reset role');
  const rows=await review({});
  assert.equal(rows.length,3);
  const choice=rows.find(r=>r.reusable && r.match===2);
  assert(rows.find(r=>r.match===3).blocked.includes(mid));
  const legacy=rows.find(r=>!r.reusable);
  const link={...choice,action:'confirm',player:mid};
  assert.equal((await games()).length,2);
  await review(link);
  assert.equal((await games()).length,2);
  await db.exec("delete from football.appearances where tournament='ft:A' and match_id=3 and role='pending'");
  await assert.rejects(review({...legacy,action:'confirm',player:mid}));
  const stats=await games();
  assert.equal(stats.length,3);
  assert(!JSON.stringify(stats).includes('identityKey'));
  assert(!JSON.stringify((await db.query('select report from club_reports')).rows).includes('identityKey'));
  const matches=playerGames(stats);
  assert.equal(metric(matches,'goals').total,3);
  assert.equal(matches.find(g=>g.match_id===2).completed,15);
  const calendar=combineCalendars((await db.query('select public.ft_calendar() cups')).rows[0].cups);
  const board=playerLeaders([{player:{id:mid},games:stats}],seasonStats(calendar,'2025/26'));
  assert.equal(board.goals.rows[0].value,3);
  assert.equal(board.appearances.rows[0].value,3);
  await db.exec(`update public.club_reports set report=jsonb_set(report,'{eaScore}','[0,0]') where ft_id=2`);
  assert.equal((await games()).find(g=>g.match_id===2).goals,null);
  await db.exec(`update public.club_reports set report=jsonb_set(report,'{eaScore}','[1,0]') where ft_id=2`);
  for (const flag of ['held','rated']) {
    await db.query("update football.fixtures set ft_sheet=$1 where tournament='ft:A' and match_id=2",[{[flag]:true}]);
    assert.equal((await games()).find(g=>g.match_id===2).goals,null);
  }
  await db.exec("update football.fixtures set ft_sheet=null where tournament='ft:A' and match_id=2");
  await db.exec("update football.appearances set rating=8,goals=0 where tournament='ft:A' and match_id=2");
  assert.equal((await games()).find(g=>g.match_id===2).goals,0);
  await db.exec("update football.appearances set rating=null,goals=null where tournament='ft:A' and match_id=2");
  await review({...link,action:'remove'});
  assert.equal((await games()).length,2);
  await review({...legacy,action:'confirm',player:mid});
  assert.equal((await games()).length,2);
  assert.equal((await games()).find(g=>g.match_id===2).assists,1);
  await db.exec('delete from public.club_reports');
  assert.equal((await games()).find(g=>g.match_id===2).assists,null);
});
