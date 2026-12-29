import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';
import {sanitize} from './ea-collector.mjs';
import {devCollector} from './ea-windows-dev.mjs';

const stage='https://sfchwssxxhxhaiccmxtk.supabase.co';
const endpoint=stage+'/functions/v1/verify-queue-staging';
const run=randomUUID();
const headers={apikey:process.env.VITE_DEV_ONLY_PUBLIC_KEY,'Content-Type':'application/json'};
assert(headers.apikey?.startsWith('sb_publishable_')&&process.env.QAUSER&&process.env.QAPASS);
const post=(url,body,h=headers)=>fetch(url,{method:'POST',headers:h,body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(15000)});
const denied=await post(endpoint,{run,op:'status'});
assert([401,403].includes(denied.status));
const auth=await post(stage+'/auth/v1/token?grant_type=password',{email:process.env.QAUSER,password:process.env.QAPASS});
assert.equal(auth.status,200);
const session={...headers,authorization:'Bearer '+(await auth.json()).access_token};
const send=async (op,input={})=>{
  const reply=await post(endpoint,{run,op,...input},session);
  assert.equal(reply.status,200);
  return reply.json();
};

function worker(step){
  const child=fork(new URL('./phase0314-worker.mjs',import.meta.url),[run,step],{
    env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH},windowsHide:true,timeout:55000
  });
  const receipts=[];
  return new Promise((resolve,reject)=>{
    child.on('error',reject);
    child.on('message',async data=>{
      try{
        if(step==='crash'){
          // A second process cannot start consuming this queue during upload.
          assert.throws(()=>devCollector(demoGames()[0].timestamp-900,run),/locked|busy/i);
        }
        const ack=await send('accept',data);
        receipts.push([ack.added,ack.duplicates,ack.archived,ack.gap]);
        child.send(ack);
      }catch(error){child.kill();reject(error);}
    });
    child.once('exit',code=>{
      if(code!==(step==='crash'?73:0))reject(Error('Worker failed: '+step));
      else resolve(receipts);
    });
  });
}

try{
  const invalid=demoGames().map(sanitize);
  delete invalid[0].players['671277'][0].identityKey;
  const refused=await post(endpoint,{run,op:'accept',payload:{games:invalid,collectedAt:new Date().toISOString()}},session);
  assert.equal(refused.status,422);
  assert.equal((await send('status')).archived,0);
  console.log('anonymous denied, malformed fixture rejected');
  assert.deepEqual(await worker('crash'),[[1,0,1,false]]);
  assert.equal((await send('status')).archived,1);
  console.log('first receipt saved, concurrent worker blocked, process exited before local ACK');
  assert.deepEqual(await worker('recover'),[[0,1,1,false],[1,0,2,false]]);
  assert.deepEqual(await worker('repeat'),[[0,0,2,false]]);
  assert.deepEqual(await worker('gap'),[[0,0,2,true]]);
  const state=await send('status');
  assert.equal(state.archived,2);
  assert.equal(state.gap,true);
  console.log('restart, retry, repeat and gap OK, archived 2');
}finally{
  try{
    assert.equal((await send('cleanup')).archived,0);
    assert.equal((await send('status')).archived,0);
    console.log('staging receipts cleared');
  }finally{
    await post(stage+'/auth/v1/logout?scope=local',{},session);
  }
}
