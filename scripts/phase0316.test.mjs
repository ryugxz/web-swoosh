import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';
import {cycle} from './ea-live.mjs';
import {intake} from '../supabase/functions/collect-ea/intake.mjs';
import {openArchive,record,sanitize} from './ea-collector.mjs';

const [first,second]=demoGames();
const directory=()=>mkdtempSync(join(tmpdir(),'swoosh-316-'));
const config=()=>({start:first.timestamp,token:'a'.repeat(64),target:'staging',directory:directory()});

test('collector only accepts fresh sanitized matches, no sync/admin commands',()=>{
  const p={games:[sanitize(first)],collectedAt:new Date().toISOString(),missed:false};
  assert.equal(intake(p,first.timestamp).games.length,1);
  assert.throws(()=>intake(p,first.timestamp+1));
  for(const extra of [{ft_id:1},{choice:'hold'},{games:[{},...p.games]},{games:[...p.games,...p.games]},
    {games:[{...p.games[0],timestamp:4102444800}]},{failure:true},{missed:'yes'}]){
    assert.throws(()=>intake({...p,...extra},first.timestamp));
  }
});

test('live cycle separates target, persists retry, forwards gap and excludes earlier games',async()=>{
  const c=config();
  await assert.rejects(cycle(c),/configuration/);
  const old={...first,timestamp:first.timestamp-1,matchId:'111'};
  const read=async()=>Response.json([old,first]);
  const failed=await cycle({...c,read,send:async()=>new Response(null,{status:503})});
  assert.equal(failed.queued,1);
  assert.equal(failed.archived,1);
  await assert.rejects(cycle({...c,target:'production',read,send:assert.fail}),/mismatch/);
  const messages=[];
  const send=async (url,req)=>{
    assert.equal(url,'https://sfchwssxxhxhaiccmxtk.supabase.co/functions/v1/collect-ea');
    assert.equal(req.redirect,'error');
    assert.equal(req.headers['x-collector-token'],c.token);
    const body=JSON.parse(req.body);
    const input=intake(body,c.start);
    messages.push([input.games.map(g=>g.id),body.missed,input.failure]);
    return Response.json({ea:'archived',added:input.games.length,duplicates:0,rejected:0});
  };
  const next=await cycle({...c,read:async()=>Response.json([first,second]),send});
  assert.equal(next.queued,0);
  assert.equal(next.archived,2);
  const gap=await cycle({...c,send,read:async()=>Response.json(Array.from({length:10},(_,i)=>({...old,matchId:String(999+i)})))});
  assert(gap.lastGap);
  const rejected=await cycle({...c,send,read:async()=>new Response(null,{status:403})});
  assert.equal(rejected.reason,'source');
  assert.deepEqual(messages,[[['31102'],false,false],[['31103'],false,false],[[],true,false],[[],false,true]]);
});

test('previous collector queue cannot be adopted',async()=>{
  const c=config();
  const db=openArchive(c.directory);
  record(db,[first]);
  db.close();
  await assert.rejects(cycle({...c,read:assert.fail,send:assert.fail}),/Pre-existing/);
});
