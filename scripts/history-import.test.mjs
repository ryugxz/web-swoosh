import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {initSeasons,executeSeasons} from './seasons-fixture.mjs';
import {readPlayerDemo} from './player-demo.mjs';
import {playerGames} from '../src/services/playerSeasonStats.mjs';
import {loadHistory} from './history-import.mjs';

test('02.5 · admin review, partial import, conflict, replay and guarded undo',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  const run=(args={},id)=>executeSeasons(db,{action:'history',...args},id);
  await assert.rejects(run({},'00000000-0000-4000-8000-000000000000'),{code:'42501'});
  const start=await run();
  const mid=start.rows.find(r=>r.id==='demo-8').saved;
  const keeper=start.rows.find(r=>r.id==='demo-1').suggestions[0].id;
  const choices={'demo-1':keeper};
  const save={operation:'save',version:start.version};
  assert.equal(start.appearances,3);
  const conflict={...choices,'demo-10':keeper};
  const review=await run({choices:conflict});
  await assert.rejects(run({...save,version:review.version,choices:conflict}),{code:'22023'});
  assert.equal((await run(save)).added,3);
  await assert.rejects(run(save),{code:'40001'});
  const second=await run({choices});
  assert.equal(second.appearances,2);
  const games=playerGames((await readPlayerDemo(db,mid)).games).filter(g=>g.season==='2024/25');
  assert.equal(games.length,3);
  assert.equal(games.find(g=>g.teamName==='Harbour FC').result,'W');
  assert.equal((await run({...save,version:second.version,choices})).total,5);
  const latest=await run();
  assert.equal(latest.appearances,0);
  assert.equal((await run({operation:'undo',version:latest.version})).removed,2);
  assert.equal((await run({choices})).appearances,2);
  assert.equal((await readPlayerDemo(db,keeper)).games.length,0);
  const current=await run({choices});
  await run({...save,version:current.version,choices});
  await db.exec("update football.appearances set goals=2 where tournament='ft:history'");
  await assert.rejects(run({operation:'undo',version:(await run()).version}),{code:'40001'});
});

test('02.5 · conflicting FT revisions are not merged',async()=>{
  const game={_id:'abc',team:[{_id:'one'},{_id:'two'}],matchId:1,fullTime:[1,0]};
  await assert.rejects(loadHistory(async()=>[game,{...game,fullTime:[2,0]}]),{code:'40001'});
});
