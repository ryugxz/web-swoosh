import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openDevDb} from './dev-db.mjs';
import {readPlayerDemo} from './player-demo.mjs';
import {playerGames,metric} from '../src/services/playerSeasonStats.mjs';

test('02.7 · isolated staging fixture, public RPC and no accidental replay',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  const seed=await readFile(new URL('./phase027-demo.sql',import.meta.url),'utf8');
  await db.exec(seed);
  await assert.rejects(db.exec(seed),/isolated QA/);
  const [{player}]=(await db.query('select player from football.identities')).rows;
  const data=await readPlayerDemo(db,player);
  const games=playerGames(data.games);
  assert.equal(games.length,14);
  assert.equal(games.filter(g=>g.teamName==='Harbour FC').length,2);
  const current=games.filter(g=>g.season==='2026/27');
  assert.equal(current.length,12);
  assert.equal(metric(current,'goals').total,7);
  assert.equal(metric(current,'assists').total,3);
  assert.equal(metric(current,'rating').count,11);
  assert.doesNotMatch(JSON.stringify(data),/demo-8|confirmed_by|person/);
});
