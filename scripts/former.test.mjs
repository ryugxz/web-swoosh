import test from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {initSeasons} from './seasons-fixture.mjs';
import {initFormer,formerCommand} from './former-demo.mjs';

test('09 · สถิติที่ยืนยัน สิทธิ์ ร่าง การเผยแพร่และกลับเข้าทีม',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await initFormer(db);
  const run=(input,user)=>formerCommand(db,input,user);
  const list=async()=> (await run({action:'list'})).rows;
  const editor=await run({action:'editor'});
  const {id}=editor.rows.find(p=>p.name==='Nova');
  const {rows:[user]}=await db.query("insert into auth.users(id,email) values(gen_random_uuid(),'archive@example.invalid') returning id");
  const form={id,action:'publish',confirmed:true,revision:0,name:'Nova',apps:5,goals:0,assists:null,honours:[],joined:'2020-01',left_on:'2022-03'};
  await assert.rejects(run(form,user.id),{code:'42501'});
  await assert.rejects(run({action:'editor'},user.id),{code:'42501'});
  await assert.rejects(db.transaction(async tx=>{await tx.exec('set local role anon; select * from football.former_players')}),{code:'42501'});
  for(const change of [{confirmed:false},{joined:'2024-01'},{goals:-1},{honours:[user.id]},{name:''},{apps:0,goals:1},{id:user.id}]){
    await assert.rejects(run({...form,...change}));
  }
  const shown=async()=> (await list()).find(p=>p.name==='Nova');
  assert.equal(await shown(),undefined);
  assert.equal(await run({...form,action:'draft'}),1);
  assert.equal(await shown(),undefined);
  await assert.rejects(run(form),{code:'40001'});
  assert.equal(await run({...form,revision:1,honours:[editor.honours[0].id]}),2);
  const row=await shown();
  assert.equal(row.goals,0);assert.equal(row.assists,null);
  assert.equal(row.honours.length,1);assert.equal(row.joined,'2020-01');
  assert.notEqual(row.id,id);
  assert.deepEqual(Object.keys(row).sort(),['apps','assists','goals','honours','id','joined','left_on','name','position']);
  await run({action:'withdraw',id,revision:2});
  assert.equal(await shown(),undefined);
  await run({...form,revision:3});
  await db.query("update public.players set is_active=true,status='active' where id=$1",[id]);
  assert.equal(await shown(),undefined);
  await assert.rejects(run({...form,revision:5}));
  await db.query('update public.players set is_active=false where id=$1',[id]);
  assert.equal(await shown(),undefined);
});
