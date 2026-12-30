import test from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {initSeasons} from './seasons-fixture.mjs';
import {newsCommand} from './news-demo.mjs';
import {library,fixtureFor,matches} from '../src/services/tv.js';

test('07 · คลังวิดีโอ สิทธิ์ บันทึกร่าง แก้ไข ถอน และซ่อนตามรายการ',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);await initCalendar(db);
  const run=(cmd,user)=>newsCommand(db,cmd,user,true);
  const item={action:'draft',title:'Demo clip',category:'Highlights',cup:'A',game:1,video:'demoClip123',approved:true};
  const read=()=>run({action:'list'});
  const {rows:[user]}=await db.query("insert into auth.users(id,email) values(gen_random_uuid(),'tv@example.invalid') returning id");
  await assert.rejects(run(item,user.id),{code:'42501'});
  await assert.rejects(run({action:'editor'},user.id),{code:'42501'});
  for(const extra of [{game:999},{approved:false},{source:'private'},{video:'https://youtu.be/demoClip123'},{category:'unknown'}]){
    await assert.rejects(run({...item,...extra}));
  }
  const cut={label:'Goal',start:12.5,end:19};
  for(const bad of [{start:-1},{end:12},{label:''},{source:'private'},{label:'https://invalid.test'},{end:null}]){
    await assert.rejects(run({...item,segments:[{...cut,...bad}]}));
  }
  await assert.rejects(run({...item,segments:[cut],category:'Club'}));
  await assert.rejects(run({...item,segments:[cut],game:null,cup:null}));
  item.segments=[cut];
  const id=await run(item);
  assert.deepEqual(await read(),[]);
  await assert.rejects(run(item),{code:'23505'});
  const publish={...item,action:'publish',id,revision:1};
  await run(publish);
  assert.deepEqual((await read())[0].result.score,[2,0]);
  assert.deepEqual((await read())[0].segments,[cut]);
  const second=await run({...item,game:2,action:'publish',segments:[{...cut,start:32,end:40}]});
  const both=await read();
  assert.equal(library(both,[]).length,2);
  await run({action:'withdraw',id:second,revision:1});
  await assert.rejects(run(publish),{code:'40001'});
  await run({...publish,cup:'B',revision:2});
  assert.deepEqual((await read())[0].result.score,[0,1]);
  await db.exec("update football.tournaments set hidden=true where id='ft:B'");
  assert.deepEqual(await read(),[]);
  await run({id,action:'withdraw',revision:3});
  assert.ok((await run({action:'editor'})).every(row=>!row.published));
});
test('07 · รวมคลิปข่าวและคลังโดยไม่ซ้ำและไม่เดานัดที่กำกวม',()=>{
  const same={game:1,cup:'A',video:'demoClip123'};
  const list=library([{...same,id:'tv'}],[{...same,id:'news',highlight:same.video}]);
  assert.equal(list.length,1);
  assert.equal(list[0].article,'news');
  const match={team:[{name:'Prakan Gang'},{name:'SWOOSH U18'}],kickOff:'2026-12-22T16:00:00Z',fullTime:[0,2]};
  assert.equal(fixtureFor(matches[1],[match]),match);
  assert.equal(fixtureFor(matches[1],[match,match]),null);
});
