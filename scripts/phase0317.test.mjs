import test from 'node:test';
import assert from 'node:assert/strict';
import {probe} from '../supabase/functions/probe-ea-cloud/probe.mjs';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';

test('EA probe returns counts only',async()=>{
  assert.deepEqual(await probe(async()=>Response.json(demoGames())),{http:200,status:'ok',count:2,valid:2});
});
test('EA probe stops after denial',async()=>{
  let calls=0;
  assert.deepEqual(await probe(async()=>{calls++;return new Response('private',{status:403});}),{http:403,status:'denied'});
  assert.equal(calls,1);
});
test('diagnostics disclose only categories and never follow redirects',async()=>{
  for(const [message,status] of [['dns error','dns'],['certificate expired','tls'],['connection reset','connection']]){
    assert.deepEqual(await probe(async()=>{throw Error(message+' private');}),{http:null,status});
  }
  assert.deepEqual(await probe(async()=>{throw new DOMException('private','TimeoutError');}),{http:null,status:'timeout'});
  for(const [http,status] of [[302,'redirect'],[429,'rate-limited'],[503,'http-error']]){
    assert.deepEqual(await probe(async(_,opts)=>{
      assert.equal(opts.redirect,'manual');
      return new Response(null,{status:http});
    }),{http,status});
  }
});
test('EA probe distinguishes empty, incomplete and failed reads',async()=>{
  const game=demoGames()[0];
  assert.deepEqual(await probe(async()=>Response.json([game,game,null])),{http:200,status:'partial',count:3,valid:1});
  assert.equal((await probe(async()=>Response.json([]))).status,'empty');
  assert.equal((await probe(async()=>new Response('html'))).status,'invalid');
  assert.equal((await probe(async()=>{throw Error('private');})).status,'unreachable');
});
