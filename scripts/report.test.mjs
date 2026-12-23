import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cleanGame,buildReview,resolveDuplicates} from '../supabase/functions/sync-matches/logic.mjs';

const ft={matchId:101,team:[{eaClubId:22},{eaClubId:671277}],fullTime:[1,0],kickOff:'2026-12-22T15:30:00.000Z'};
const game=(id,time,score=1)=> cleanGame({matchId:id,timestamp:Date.parse(ft.kickOff)/1000+time,
  clubs:{671277:{score:0,matchType:'5'},22:{score,matchType:'5'}},
  players:{671277:{1:{playername:'sample',privateField:'omit'}}}});
const games=[game('1',900,2),game('2',1800)];
test('reports require official FT, approved fields and correct team order',()=>{
  const row=buildReview(ft,games);
  assert.equal(row.selected,'2');
  assert.equal(row.report.squads[1][0].privateField,undefined);
  assert.equal(buildReview({...ft,fullTime:[]},games).report,undefined);
  assert.equal(buildReview(ft,games,'hold').report,undefined);
  assert.equal(buildReview(ft,[...games,game('3',1800)]).report,undefined);
  assert.equal(buildReview(ft,[game('4',5500)]).report,undefined);
  assert.equal(cleanGame({clubs:{}}),null);
});
test('manual selection preserves FT result, duplicate auto claims are withheld',()=>{
  const manual=buildReview(ft,games,'1');
  assert.equal(manual.selected,'1');
  assert.deepEqual(manual.report.score,[1,0]);
  const rows=resolveDuplicates([buildReview(ft,games),buildReview({...ft,matchId:102},games)]);
  assert.ok(rows.every(r=>!r.selected));
});