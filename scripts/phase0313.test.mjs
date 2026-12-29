import test from 'node:test';
import assert from 'node:assert/strict';
import {devCollector,rehearse,schedule} from './ea-windows-dev.mjs';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';

const [game]=demoGames();
const start=game.timestamp;
const at=i=>new Date((start+i*900)*1000).toISOString();
const ack=payload=>Response.json({ea:'archived',added:payload.games?.length??0,
  rejected:payload.localRejected,duplicates:0});
const windowOf=first=>Array.from({length:10},(_,i)=>({...game,matchId:String(first+i)}));

test('15 minute Dev schedule polls immediately, skips overlap and catches up once after sleep',async t=>{
  const c=devCollector(start);
  t.after(()=>c.close());
  const wake=schedule(c,ack);
  const time=start*1000;
  let reads=0;
  const read=()=>{reads++;return [game];};
  const first=wake(time,read);
  assert.equal(await wake(time+900000,read),null);
  assert.equal((await first).added,1);
  assert.equal(await wake(time+899999,read),null);
  assert.equal((await wake(time+900000,read)).added,0);
  const resumed=await wake(time+86400000,read);
  assert.equal(resumed.queued,0);
  assert.equal(reads,3);
  const offline=await wake(time+87300000,async()=>{throw Error('offline');});
  assert.equal(offline.success,false);
  assert.equal(offline.lastSuccess,resumed.at);
});

test('Windows Dev rehearsal: retry, crash recovery, delay until FT and no duplicate stats',async()=>{
  const {history,...totals}=await rehearse();
  assert.deepEqual(totals,{duplicates:1,waiting:0,matchedFirst:1,matched:2,automatic:2,games:2,goals:1});
  assert.deepEqual(history.map(row=>row.added),[0,1,0,0,1,0,0]);
  assert.deepEqual(history.map(row=>row.queued),[0,1,2,0,0,0,0]);
  assert.deepEqual(history.map(row=>row.delivered),[true,false,false,true,true,true,true]);
  assert.equal(history[4].rejected,1);
  assert.equal(history[5].success,false);
  assert.equal(history[5].lastSuccess,history[4].at);
  assert.equal(history[6].lastSuccess,history[6].at);
  assert.equal(history[6].archived,2);
});

test('new window only, no pre-start uploads, raw IDs or rival keys, local gap survives restart',async t=>{
  const c=devCollector(start);
  t.after(()=>c.close());
  const sizes=[];
  const receive=p=>{
    assert(!JSON.stringify(p).includes('311000008'));
    for(const g of p.games??[]){
      assert(g.timestamp>=start);
      assert.match(g.players[671277][0].identityKey,/^[a-f0-9]{64}$/);
      assert(!g.players[22][0].identityKey);
    }
    sizes.push(p.games?.length??null);
    return ack(p);
  };
  await c.tick(at(0),[{...game,matchId:'999',timestamp:start-1}],receive);
  await c.tick(at(1),[game,game],receive);
  await c.tick(at(2),windowOf(31102),receive);
  await c.tick(at(3),windowOf(31104),receive);
  await c.tick(at(4),null,receive);
  c.restart();
  const gap=await c.tick(at(5),windowOf(31200),receive);
  assert.equal(gap.gap,true);
  const next=await c.tick(at(6),windowOf(31200),receive);
  assert.equal(next.gap,false);
  assert.equal(next.lastGap,gap.at);
  assert.deepEqual(sizes,[0,1,9,2,null,10,0]);
});

test('overlap skipped and partial acknowledgement retried after reopening the Dev queue',async t=>{
  const c=devCollector(start);
  t.after(()=>c.close());
  const calls=[];
  const {promise,resolve}=Promise.withResolvers();
  const first=c.tick(at(0),[game],async p=>{
    calls.push(p);
    await promise;
    return Response.json({ea:'archived',added:0,duplicates:0,rejected:0});
  });
  await assert.rejects(c.tick(at(1),[],ack),/Already collecting/);
  assert.throws(()=>c.restart(),/Already collecting/);
  resolve();
  assert.equal((await first).queued,1);
  c.restart();
  const result=await c.tick(at(2),[game],p=>{calls.push(p);return ack(p);});
  assert.equal(result.queued,0);
  assert.deepEqual(calls[0],calls[1]);
  assert.equal(calls[2].games.length,0);
  assert.equal(result.archived,1);
});
