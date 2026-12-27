import assert from 'node:assert/strict';
import test from 'node:test';
import {previewHistory,sampleHistory} from './history-preview.mjs';
import {openDevDb} from './dev-db.mjs';
import {demoFT,demoSync} from './football-demo.mjs';
import {readPlayerDemo} from './player-demo.mjs';
import {playerGames} from '../src/services/playerSeasonStats.mjs';

test('02.5 · review excludes unknown identities, collisions and duplicate games',()=>{
  const fixtures=sampleHistory();
  const players=[{id:'p1',name:'DemoKeeper'},{id:'p2',name:'DemoMid'}];
  const verified=new Map([['demo-8','p2']]);
  const first=previewHistory(fixtures,players,verified);
  assert.equal(first.ready,1);
  assert.equal(first.appearances,2);
  assert.equal(first.duplicates,1);
  assert.equal(first.missing,1);
  assert.equal(first.unidentified,1);
  const conflict=previewHistory(fixtures,players,verified,{'demo-1':'p1','demo-10':'p1'});
  assert.equal(conflict.identities.filter(r=>r.conflict).length,2);
  assert.equal(conflict.appearances,2);
  const again=previewHistory(fixtures,players,verified,{},new Set(['ft:history/41','ft:history/42']));
  assert.equal(again.appearances,0);
});

test('02.5 · FT crest follows opponent for either home or away',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  const demo=demoFT();
  demo.calendars.A[0].team[1].logo='one.png';
  const second=demo.calendars.A[1];
  second.team.reverse();
  second.team[0].logo='two.png';
  demo.lineups[1].away=demo.lineups[1].home;
  delete demo.lineups[1].home;
  await demoSync(db,demo);
  const [{player}]=(await db.query('select player from football.identities')).rows;
  const {games}=await readPlayerDemo(db,player);
  assert.deepEqual(playerGames(games).map(r=>r.opponentLogo),['two.png','one.png']);
});
