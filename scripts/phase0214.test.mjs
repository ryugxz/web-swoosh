import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {clubFixtures, currentSeason, discover, seasonOf} from '../supabase/functions/sync-matches/competitions.mjs';
import {combineCalendars,featuredMatch,matchLink} from '../src/services/fixtures.js';
import {initialSelection} from '../src/services/playerSeasonStats.mjs';

test('02.14 · rotate catalogue, skip failed reads, active before upcoming and manual before auto',async()=>{
  assert.equal(seasonOf('FIFA23'),'2022/23');
  assert.equal(seasonOf('FC'),null);
  const seasons=['2027/28','2026/27','2025/26'];
  const active=currentSeason(seasons.map((season,i)=>({season,status:['UPCOMING','ONGOING','FINISHED'][i]})));
  assert.equal(active,seasons[1]);
  assert.equal(initialSelection({seasons,competitions:[]},[],active).season,active);
  assert.equal(initialSelection({seasons,competitions:[],defaults:{season:seasons[2]}},[],active).season,seasons[2]);
  const list=Array.from({length:40},(_,i)=>({_id:String(i),fullName:'L',comp:{status:i%2?'ONGOING':'FINISHED'}}));
  const seen=new Set();
  for(let tick=0;tick<7;tick++){
    const result=await discover(list,async p=>{seen.add(p);throw Error('offline');},new Date(tick*900000).toISOString());
    assert.equal(result.failed,11);
  }
  assert.equal(seen.size,40);
});

test('02.14 · calendar scope, collision, previous season, admin, offline, anon',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await db.exec('set role service_role');
  await initCalendar(db);
  const read=async()=> (await db.query('select public.ft_calendar() cups')).rows[0].cups;
  const cups=await read();
  assert.equal((await db.query("select club_status from football.calendar where id='ft:E'")).rows[0].club_status,'scheduled');
  assert.deepEqual(cups.map(c=>c.id).sort(),['A','B','E']);
  assert.equal(clubFixtures(cups).some(m=>m.matchId===22),false);
  const games=combineCalendars(cups);
  assert.equal(matchLink(featuredMatch(games,Date.now()).match),'/matches/22?cup=E');
  assert.deepEqual(games.filter(m=>m.matchId===22).map(m=>m.matchDay),[1,2]);
  await db.exec("update football.tournaments set hidden=true where id='ft:E';update football.tournaments set override_season='2025/26' where id='ft:C'");
  const saved=await read();
  assert.equal(saved.find(c=>c.id==='C').season,'2025/26');
  assert.ok(!saved.some(c=>c.id==='E'));
  assert.ok(saved.find(c=>c.id==='B').fixtures.find(m=>m.matchId===22).ambiguous);
  await db.exec("select public.save_ft_calendar('[]');reset role;set role anon");
  assert.deepEqual(await read(),saved);
  await assert.rejects(db.query('select * from football.ft_snapshots'),{code:'42501'});
  await assert.rejects(db.query("select public.save_ft_calendar('[]')"),{code:'42501'});
});
