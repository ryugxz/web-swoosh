import test from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {initSeasons} from './seasons-fixture.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {initNews,newsCommand} from './news-demo.mjs';

test('06 · publishing, revisions, withdrawal and access control',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await initCalendar(db);
  const run=cmd=>newsCommand(db,cmd);
  const list=()=>run({action:'list'});
  const entry={title:'Trial',body:'Draft text',action:'draft',cover:'keeper'};
  const id=await run(entry);
  assert.deepEqual(await list(),[]);
  assert.equal((await run({action:'editor'}))[0].id,id);
  const {rows:[other]}=await db.query("insert into auth.users(id,email) values(gen_random_uuid(),'news@example.invalid') returning id");
  for(const [role,status] of [['admin','inactive'],['admin','suspended'],['member','active']]){
    await db.query('update public.profiles set role=$1,status=$2 where id=$3',[role,status,other.id]);
    for(const cmd of [{action:'editor'},entry])await assert.rejects(newsCommand(db,cmd,other.id),{code:'42501'});
  }
  await db.exec('set role anon');
  for(const sql of ["select public.save_club_news('{}')",'select public.club_news(true)','select * from football.news']){
    await assert.rejects(db.query(sql),{code:'42501'});
  }
  await db.exec('reset role');
  const publish={...entry,id,revision:1,action:'publish'};
  await run(publish);
  assert.equal((await list())[0].title,entry.title);
  await assert.rejects(run(publish),{code:'40001'});
  await run({id,revision:2,action:'withdraw'});
  assert.deepEqual(await list(),[]);
  await assert.rejects(run({...entry,title:'  '}),{code:'23514'});
  await assert.rejects(run({...entry,cover:'unknown'}),{code:'23514'});
});

test('06 · official score, duplicate match numbers, hidden competition and future games',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await initCalendar(db);
  await initNews(db);
  const list=()=>newsCommand(db,{action:'list'});
  assert.equal((await list()).length,3);
  const report={title:'Sample',body:'Test',cover:'captains',action:'publish'};
  for(const cup of ['A','B'])await newsCommand(db,{...report,cup,game:1});
  const score=async cup=>(await list()).find(row=>row.cup===cup&&row.game===1)?.result.score;
  assert.deepEqual(await score('A'),[2,0]);
  assert.deepEqual(await score('B'),[0,1]);
  const link=()=>newsCommand(db,{action:'match',cup:'A',game:1});
  assert.deepEqual(Object.keys(await link()).sort(),['id','title']);
  await assert.rejects(newsCommand(db,{...report,cup:'A',game:1}),{code:'23505'});
  await assert.rejects(newsCommand(db,{...report,cup:'E',game:22}),{code:'22023'});
  await db.exec("update football.ft_snapshots set fixtures=jsonb_set(fixtures,'{0,fullTime}','[3,0]') where tournament='ft:A'");
  assert.deepEqual(await score('A'),[3,0]);
  await db.exec("update football.tournaments set hidden=true where id='ft:A'");
  assert.equal(await score('A'),undefined);
  assert.equal(await link(),null);
  assert.equal((await newsCommand(db,{action:'editor'})).length,5);
});

import {matchDraft,youtubeId} from '../src/services/newsMedia.js';

test('06.10 · separate replay and highlights, score from the correct side',()=>{
  for(const url of ['https://youtu.be/demoClip123','https://www.youtube.com/live/demoClip123?si=x','https://youtube.com/watch?v=demoClip123']){
    assert.equal(youtubeId(url),'demoClip123');
  }
  for(const url of ['https://youtube.com.example/live/demoClip123','javascript:alert(1)','https://youtube.com/watch?v=x','https://youtu.be/demoClip123/extra']){
    assert.equal(youtubeId(url),null);
  }
  const game={team:[{name:'Demo'},{_id:'club'}],fullTime:[0,2],season:'2026/27',tnm:{fullName:'Cup'}};
  assert.match(matchDraft(game,'club').title,/ชนะ Demo 2–0/);
  assert.deepEqual(game.fullTime,[0,2]);
  assert.doesNotMatch(matchDraft({...game,fullTime:[1,0]},'club',{focus:'attack'}).title,/เก็บชัย/);
});

test('06.10 · public highlights require explicit approval, block source links and direct writer',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  const run=cmd=>newsCommand(db,cmd);
  const base={action:'draft',title:'Example',body:'Summary',cover:'keeper'};
  for(const fields of [{highlight:'demoClip123'},{source:'private'},{body:'https://youtu.be/demoGame123'},{title:'youtube.com/live/demoGame123'},{picture:'data:image/svg+xml;base64,AAAA'},{highlight:'not-an-id',approved:true}]){
    await assert.rejects(run({...base,...fields}),e=>['22023','23514'].includes(e.code));
  }
  await db.exec('set role authenticated');
  await assert.rejects(db.query("select public.save_news_text('{}')"),{code:'42501'});
  await db.exec('reset role');
  const item={...base,highlight:'demoClip123',approved:true};
  const id=await run(item);
  assert.deepEqual(await run({action:'list'}),[]);
  await run({...item,id,revision:1,action:'publish'});
  assert.equal((await run({action:'list'}))[0].highlight,item.highlight);
  await run({id,revision:2,action:'withdraw'});
  assert.deepEqual(await run({action:'list'}),[]);
});
