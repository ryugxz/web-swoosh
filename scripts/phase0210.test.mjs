import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openDevDb} from './dev-db.mjs';
import {readPlayerDemo} from './player-demo.mjs';
import {syncFootball} from './football-data.mjs';
import {clubId} from '../src/services/fixtures.js';

test('02.10 · staging seed → FT result → late rating → correction → public profile',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await db.exec(await readFile(new URL('./phase027-demo.sql',import.meta.url),'utf8'));
  const [{player}]=(await db.query('select player from football.identities')).rows;
  const profile=async()=> (await readPlayerDemo(db,player)).games;
  const totals=async()=> (await db.query('select appearances::int,rated::int from public.football_season_totals')).rows;
  const game={_id:'demo-next',matchId:21001,kickOff:'2026-12-22T15:00:00Z',fullTime:[],
    team:[{_id:'demo-atlas',name:'Atlas FC'},{_id:clubId,name:'SWOOSH FC'}]};
  const mid={player:{_id:'demo-8'},position:'CM'};
  const responses={
    tournaments:[{_id:'qa27',fullName:'Demo League',comp:{game:'EAFC27',status:'ONGOING'}}],
    'tournaments/fixtures/qa27':[game],
    'lineups/demo-next':{away:{xI:[mid,{player:{_id:'unverified',displayName:'DemoMid'}}]}}
  };
  let attempts=0;
  const run=()=>syncFootball(db,{read:async path=>responses[path],
    reviewFor:async()=>{attempts++;throw Error('EA unavailable');}});
  await run();
  assert.equal((await profile()).length,14);
  game.fullTime=[0,1];
  const {stats}=await run();
  assert.equal(stats.reviewFailures,1);
  assert.equal(stats.pending,1);
  assert.equal((await profile()).length,15);
  assert.deepEqual(await totals(),[{appearances:13,rated:11}]);
  mid.rawData={matchRating:8,goals:1};
  await run();
  await run();
  assert.equal(attempts,1);
  assert.deepEqual(await totals(),[{appearances:13,rated:12}]);
  const latest=(await profile()).find(x=>x.match_id===21001);
  assert.equal(latest.club_id,clubId);
  assert.equal(latest.source,'FT');
  game.fullTime=[0,0];
  responses['lineups/demo-next']=null;
  assert.equal((await run()).stats.failed,1);
  assert.equal((await profile()).length,14);
  assert.deepEqual(await totals(),[{appearances:12,rated:11}]);
  assert.equal((await db.query('select away_goals from football.fixtures where match_id=21001')).rows[0].away_goals,0);
});
