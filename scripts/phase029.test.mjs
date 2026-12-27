import test from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {demoFT,demoSync} from './football-demo.mjs';
import {syncFootball} from './football-data.mjs';
import {historyCommand} from './history-import.mjs';
import {initSeasons} from './seasons-fixture.mjs';
import {sampleHistory,previewHistory} from './history-preview.mjs';

test('02.9 · FT result, repeated sync, score discrepancy, correction and empty lineup',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  const demo=demoFT();
  await demoSync(db,demo);
  const match=demo.calendars.C[0];
  match.team.reverse();
  match.fullTime=[0,1];
  const xI=Array.from({length:11},(_,i)=>({player:{_id:i?'unknown-'+i:'demo-8'},
    rawData:{goals:0,matchRating:8}}));
  let lineup={away:{xI}};
  const sync=()=>syncFootball(db,{read:path=>path==='lineups/C0'?lineup:demo.read(path)});
  const read=async()=> (await db.query(`select away_goals,goals,rating::float from football.fixtures
    left join football.appearances using(tournament,match_id) where tournament='ft:C'`)).rows;
  assert.deepEqual((await sync()).stats.held,[{tournament:'ft:C',match:4}]);
  assert.deepEqual(await read(),[{away_goals:1,goals:null,rating:null}]);
  const preview=previewHistory([{...match,tournament:'ft:C',lineup}],[],new Map());
  assert.deepEqual(preview.held,['ft:C/4']);
  assert.equal(preview.entriesByMatch[0].entry.rawData,null);
  xI[0].rawData.goals=1;
  for(let i=0;i<2;i++)assert.equal((await sync()).stats.failed,0);
  const expected=[{away_goals:1,goals:1,rating:8}];
  assert.deepEqual(await read(),expected);
  lineup={away:null};
  await sync();
  assert.deepEqual(await read(),expected);
  match.fullTime=[0,2];
  await sync();
  assert.deepEqual(await read(),[{away_goals:2,goals:null,rating:null}]);
});

test('02.9 · four isolated FT seasons, approved former side, idempotence and scoped undo',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  const run=(year,command={})=>db.transaction(async tx=>{
    await tx.query("select set_config('request.jwt.claim.sub',id::text,true) from public.profiles where role='admin' and status='active' limit 1");
    const fixture=sampleHistory()[0];
    fixture.kickOff='20'+year+'-01-01T12:00:00Z';
    fixture.team[1].logo='away.png';
    fixture.lineup.away={xI:[{...fixture.lineup.home.xI[0],rawData:{matchRating:7,goals:0}}]};
    return historyCommand(tx,command,{id:'cup'+year,title:'Season test',game:'EAFC'+year,
      sides:year===24?new Map([[41,'demo-away']]):undefined,
      read:async path=>path==='tournaments/fixtures/cup'+year?[fixture]:fixture.lineup});
  });
  for(const year of [24,25,26,27]){
    const preview=await run(year);
    assert.equal(preview.appearances,1);
    assert.equal((await run(year,{operation:'save',version:preview.version})).added,1);
    assert.equal((await run(year)).appearances,0);
  }
  const count=async view=>(await db.query("select count(*)::int n from "+view+" where tournament like 'ft:cup%'")).rows[0].n;
  assert.equal(await count('public.football_player_matches'),4);
  assert.equal(await count('public.football_season_totals'),3);
  assert.equal((await run(24,{operation:'undo',version:(await run(24)).version})).removed,1);
  assert.equal(await count('public.football_player_matches'),3);
  assert.equal(await count('public.football_season_totals'),3);
});
