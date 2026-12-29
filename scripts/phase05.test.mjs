import test from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {canAccessAdmin} from '../src/services/adminAccess.js';
import {summarizeOffice,syncStatus} from '../src/services/adminOverview.js';

test('05.3 · visible competitions, pending report slots and missing sources',()=>{
  const calendar={seasons:['B','A'],defaults:{season:'A'},competitions:[
    {season:'B'},{season:'A',hidden:true},{season:'A'},
  ]};
  assert.deepEqual(summarizeOffice(calendar,[{game:1},{game:1},{game:2,player:'p'},{game:3}]),
    {season:'A',competitions:1,pending:3,games:2});
  assert.equal(summarizeOffice(null,[]).pending,0);
  assert.equal(summarizeOffice(null,[{player:'p',conflict:true}]).pending,1);
  assert.equal(summarizeOffice(null,null).pending,null);
  assert.equal(summarizeOffice(null,[]).competitions,null);
  assert.equal(syncStatus({status:'running',started_at:new Date(0).toISOString()},121000),'expired');
  assert.equal(syncStatus({status:'failed'},0),'failed');
});

test('05.4 · session, SQL gate and privileged reads agree for synthetic accounts',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  const {rows:[{id}]}=await db.query("insert into auth.users(id,email) values(gen_random_uuid(),'office@example.invalid') returning id");
  assert.equal(canAccessAdmin(null,id),false);
  assert.equal(canAccessAdmin({id,role:'admin',status:'active'},'another'),false);
  const reads=['select public.manage_football_seasons()','select public.review_ea_players()'];
  await db.exec('set role anon');
  for(const sql of reads)await assert.rejects(db.query(sql),{code:'42501'});
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
  for(const role of ['member','admin'])for(const status of ['active','inactive','suspended']){
    const allowed=role==='admin' && status==='active';
    assert.equal(canAccessAdmin({id,role,status},id),allowed);
    await db.query('update public.profiles set role=$1,status=$2 where id=$3',[role,status,id]);
    await db.exec('set role supabase_auth_admin');
    const hook=await db.query("select public.swoosh_admin_only(jsonb_build_object('user_id',$1::text)) as result",[id]);
    assert.equal(hook.rows[0].result.user_id===id,allowed);
    await db.exec('reset role;set role authenticated');
    assert.equal((await db.query('select public.is_admin() as allowed')).rows[0].allowed,allowed);
    for(const sql of reads) {
      if(allowed)await db.query(sql);
      else await assert.rejects(db.query(sql),{code:'42501'});
    }
    await db.exec('reset role');
  }
});
