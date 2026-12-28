import test from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {initSeasons,executeSeasons} from './seasons-fixture.mjs';
import {clubId,currentSeason,discover,competitionInfo} from '../supabase/functions/sync-matches/competitions.mjs';
import {dueLineups,recoverLineups} from '../supabase/functions/sync-matches/recovery.mjs';

const cup={_id:'A',fullName:'Premier D1',comp:{fullName:'Fusion League Season 5',status:'COMPLETED',game:'EAFC26'}};
const match={_id:'abc123abc123abc123abc123',matchId:1,kickOff:'2025-12-20T14:00:00Z',
  fullTime:[2,0],team:[{_id:clubId},{_id:'demo-away'}]};
const list=[{id:'A',fixtures:[match]}];
const stamp='2099-01-01T00:00:00Z';
test('02.16 · group names, completed fallback, no announcement for unrelated fixtures',async()=>{
  assert.equal(currentSeason([{status:'COMPLETED',season:'2025/26'},{status:'UPCOMING',season:'2026/27'}]),'2025/26');
  assert.equal(competitionInfo(cup).title,'Premier D1 · Season 5');
  const other={...match,team:[{_id:'other'},match.team[1]]};
  const {directory}=await discover([cup],async()=>[other],stamp);
  assert.equal(directory[0].empty,false);
});
test('02.17 · newest first, skip retries, rotate independently of catalogue, max four',()=>{
  const fixtures=Array.from({length:8},(_,i)=>({...match,matchId:i+1}));
  fixtures[7].kickOff='2098-12-31T23:00:00Z';
  const games=fixtures.map(m=>({id:m.matchId,cup:'ft:A',state:'pending'}));
  games[0].retry='2099-01-02T00:00:00Z';
  const due=dueLineups([{id:'A',fixtures}],{games},stamp);
  assert.deepEqual(due.map(x=>x.m.matchId),[8,2,3,4]);
});

test('02.16–17 · permissions, rollover, stale responses, partial and repeated sheets, retry',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  const sql=async(q,args=[])=>(await db.query(q,args)).rows[0]?.v;
  const progress=()=>sql('select public.ft_archive_progress() v');
  const record=item=>sql('select public.record_ft_lineup($1) v',[JSON.stringify(item)]);
  await db.exec('set role anon');
  await assert.rejects(progress(),{code:'42501'});
  await db.exec('reset role;set role authenticated');
  await assert.rejects(progress(),{code:'42501'});
  await assert.rejects(record({}),{code:'42501'});
  await db.exec('reset role;set role service_role');
  const directory=[competitionInfo(cup),{id:'Future',groupId:'G7',group:'Season 7',status:'ONGOING',empty:true,title:'Cup'}];
  await sql('select public.sync_ft_directory($1,$2)',[JSON.stringify(directory),stamp]);
  assert.deepEqual((await progress()).waiting,['Season 7']);
  await db.exec('reset role');
  const admin=await executeSeasons(db);
  assert.equal(admin.competitions.find(c=>c.id==='ft:A').ft_status,'COMPLETED');
  assert.ok(!admin.competitions.some(c=>c.id==='ft:Future'));
  await db.exec('set role service_role');
  const only={games:[{id:1,cup:'ft:A',state:'pending'}]};
  const run=(day,raw)=>recoverLineups(list,only,'2099-01-0'+day+'T00:00:00Z',async()=>raw,record);
  const info=async()=>(await progress()).games.find(g=>g.cup==='ft:A'&&g.id===1);
  const squad={home:{xI:[{position:'CM',player:{_id:'demo-8',displayName:'DemoMid'},rawData:{goals:2,matchRating:9}}]}};
  assert.equal((await run(1,undefined)).failed,1);
  assert.ok((await info()).retry);
  assert.equal((await run(2,squad)).updated,1);
  assert.equal((await info()).state,'rated');
  await run(3,{});
  await run(4,{home:{xI:[{...squad.home.xI[0],rawData:null}]}});
  assert.equal((await info()).ratings,1);
  await run(5,squad);
  assert.equal((await info()).ratings,1);
  assert.equal(await sql("select count(*)::int v from football.appearances where tournament='ft:A' and match_id=1"),1);
  await db.exec("update football.fixtures set home_goals=0 where tournament='ft:A' and match_id=1");
  assert.equal((await info()).state,'pending');
  assert.equal((await run(6,squad)).updated,0);
  const changed=[{id:'A',fixtures:[{...match,fullTime:[0,0]}]}];
  const conflict={home:{xI:Array.from({length:11},(_,i)=>({
    player:{_id:'synthetic-'+i,displayName:'Demo '+i},rawData:{goals:i===0?1:0,matchRating:8}
  }))}};
  await recoverLineups(changed,only,'2099-01-07T00:00:00Z',async()=>conflict,record);
  assert.equal((await info()).state,'held');
  assert.equal((await info()).ratings,0);
  // Match 1 also belongs to cup B. Only a unique match may publish a lineup.
  // Match hosted service_role in this isolated in-memory database only.
  await db.exec('reset role;alter role service_role bypassrls;set role service_role');
  const unique={...changed[0].fixtures[0],matchId:3,kickOff:'2026-01-22T14:00:00Z'};
  const result=await recoverLineups([{id:'A',fixtures:[unique]}],{games:[{id:3,cup:'ft:A',state:'pending'}]},stamp,async()=>conflict,record);
  assert.equal(result.updated,1);
  await db.exec("reset role;set role anon");
  assert.equal(await sql("select ft_id v from public.club_lineups where ft_id=1"),undefined);
  const player=await sql("select sides#>'{0,starters,0}' v from public.club_lineups where ft_id=3");
  assert.equal(player.playername,'Demo 0');
  assert.equal(player.ftStats,undefined);
});

test('02.17 · recover 199 pending games without repeating checked results',async()=>{
  const fixtures=Array.from({length:199},(_,i)=>({...match,matchId:i+1}));
  const games=fixtures.map(m=>({id:m.matchId,cup:'ft:A',state:'pending'}));
  const seen=new Set();
  for(let round=0;round<50;round++){
    const at=new Date(Date.parse(stamp)+round*900000).toISOString();
    const result=await recoverLineups([{id:'A',fixtures}],{games},at,async()=>({}),async item=>{
      assert.ok(!seen.has(item.id));
      seen.add(item.id);
      Object.assign(games[item.id-1],{checked:at,state:'empty'});
      return true;
    });
    assert.equal(result.failed,0);
    assert.ok(result.updated<=4);
  }
  assert.equal(seen.size,199);
});
