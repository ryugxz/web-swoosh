import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {openDevDb} from './dev-db.mjs';
import {initSeasons} from './seasons-fixture.mjs';
import {devCollector} from './ea-windows-dev.mjs';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';

test('persistent Windows test queue enforces lock, run boundary and retry order',async()=>{
  const run=randomUUID();
  const [a,b]=demoGames();
  const at=new Date().toISOString();
  assert.throws(()=>devCollector(a.timestamp,'../archive'),/Invalid Dev run/);
  const first=devCollector(a.timestamp,run);
  try{
    assert.throws(()=>devCollector(a.timestamp,run),/locked|busy/i);
    const offline=await first.tick(at,[a],async()=>new Response(null,{status:503}));
    assert.equal(offline.queued,1);
  }finally{first.close();}
  assert.throws(()=>devCollector(a.timestamp+1,run),/boundary/);
  const next=devCollector(a.timestamp,run);
  try{
    const sent=[];
    const state=await next.tick(at,[a,b],async(payload,missed)=>{
      sent.push([payload.games.map(g=>g.matchId),missed]);
      return Response.json({ea:'archived',added:1,duplicates:0,rejected:0});
    });
    assert.equal(state.queued,0);
    assert.deepEqual(sent,[[[a.matchId],false],[[b.matchId],false]]);
  }finally{next.close();}
});

test('private Staging queue: admin only, allowlisted games, isolated cleanup and gap',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await db.exec(await readFile(new URL('./phase0314-staging.sql',import.meta.url),'utf8'));
  const a=randomUUID(),b=randomUUID();
  const rpc=async(run,op,ids=[],missed=false)=>(await db.query(
    'select public.qa314_queue($1,$2,$3,$4) ack',[run,op,ids,missed])).rows[0].ack;
  await db.exec('set role anon');
  await assert.rejects(rpc(a,'status'),{code:'42501'});
  await db.exec("reset role; set role authenticated; select set_config('request.jwt.claim.sub',gen_random_uuid()::text,false)");
  await assert.rejects(rpc(a,'accept',[31102]),{code:'42501'});
  await db.exec("select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000023',false)");
  await assert.rejects(db.query('select * from football.qa314_receipts'),{code:'42501'});
  await assert.rejects(rpc(a,'accept',[9]),{code:'22023'});
  await assert.rejects(rpc(a,'accept',[31102,31102]),{code:'22023'});
  assert.equal((await rpc(a,'accept',[31102])).added,1);
  assert.equal((await rpc(a,'accept',[31102])).duplicates,1);
  assert.equal((await rpc(b,'accept',[31102,31103])).archived,2);
  assert.equal((await rpc(b,'accept',[],true)).gap,true);
  assert.equal((await rpc(a,'status')).gap,false);
  assert.equal((await rpc(a,'cleanup')).archived,0);
  assert.equal((await rpc(b,'status')).archived,2);
  assert.equal((await rpc(b,'cleanup')).archived,0);
});
