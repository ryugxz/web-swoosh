import assert from 'node:assert/strict';
import test from 'node:test';
import {openDevDb} from './dev-db.mjs';
import {initSeasons,executeSeasons} from './seasons-fixture.mjs';
import {initPlayerDemo,readPlayerDemo} from './player-demo.mjs';
import {initialSelection,metric,playerGames,rate} from '../src/services/playerSeasonStats.mjs';

test('02.4 · missing data and paired attempts',()=>{
  const rows=[{goals:0,shots:2},{goals:2,shots:4},{goals:null,shots:12},{goals:null}];
  assert.deepEqual(metric(rows,'goals'),{total:2,count:2,average:'1.00'});
  assert.equal(metric(rows,'assists').total,null);
  assert.deepEqual(rate(rows,'goals','shots'),{made:2,total:6,percent:33,count:2});
  assert.equal(rate([{goals:0,shots:0}],'goals','shots').percent,null);
});

test('02.4 · anonymous player profile follows defaults, visibility and corrected scores',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await initPlayerDemo(db);
  await initPlayerDemo(db);
  const [{player}]=(await db.query('select player from football.identities')).rows;
  const get=()=>readPlayerDemo(db,player);
  const first=await get(), games=playerGames(first.games);
  assert.equal(games.length,14);
  assert.equal(games.filter(g=>g.teamName==='Harbour FC').length,3);
  assert.equal(new Set(games.map(g=>g.key)).size,14);
  assert.equal(games.find(g=>g.key==='ft:B/2').result,'W');
  assert.equal(games.find(g=>g.key==='ft:B/2').opponent,'West City');
  assert.equal(initialSelection(first,games).season,'2026/27');
  assert.doesNotMatch(JSON.stringify(first),/demo-8|confirmed_by|person|\.invalid/);
  const other=(await db.query("select id from public.players where nickname='DemoKeeper'")).rows[0];
  assert.deepEqual((await readPlayerDemo(db,other.id)).games,[]);
  await executeSeasons(db,{action:'defaults',season:'2025/26',tournament:'ft:A'});
  const data=await get();
  assert.deepEqual(initialSelection(data,games),{season:'2025/26',tournament:'ft:A'});
  const previous=data.games.filter(g=>g.tournament==='ft:A');
  assert.equal(metric(previous,'rating').average,'8.00');
  assert.equal(previous.length,2);
  await executeSeasons(db,{action:'edit',tournament:'ft:A',previousHidden:false,season:null,hidden:true});
  assert.equal((await get()).games.length,12);
  assert.equal((await get()).defaults.tournament,null);
  await db.exec("update football.fixtures set away_goals=4 where tournament='ft:B' and match_id=2");
  assert.equal((await get()).games.length,11);
  await db.query('update public.players set is_active=false where id=$1',[player]);
  assert.equal(await get(),null);
});

test('02.5 · former club crest and score follow the recorded side',()=>{
  const fixture={home:'a',away:'b',home_logo:'a.png',away_logo:'b.png',home_goals:2,away_goals:1};
  const games=playerGames(['a','b',null,'c'].map(club_id=>({...fixture,club_id})));
  assert.deepEqual(games.map(g=>[g.teamLogo,g.opponentLogo,g.result]),[['a.png','b.png','W'],['b.png','a.png','L']]);
});
