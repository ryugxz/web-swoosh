import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {clubId} from '../src/services/fixtures.js';
import {splitMatches,draftFromMatch} from './replay-matches.mjs';
import {initStudio,studioCommands} from './replay-studio.mjs';
import {openDevDb} from './dev-db.mjs';
import {initSeasons} from './seasons-fixture.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {newsCommand} from './news-demo.mjs';

const game={cupId:'A',matchId:1,kickOff:'2026-01-01T08:00:00Z',team:[
  {_id:clubId,name:'Swoosh',abb:'SWO'},{_id:'n',name:'North United',abb:'NU'}
],fullTime:[2,0],tnm:{fullName:'League'},season:'2025/26'};
const other={...game,cupId:'B',fullTime:[0,1]};
const frames=(...scores)=>scores.flatMap(([h,a],i)=>[0,2,4].map(offset=>({
  at:6*i+offset,rows:['SW0'+h,'NU'+a]
})));

test('06.16 · แยกคู่ซ้ำ สกอร์เริ่มใหม่และรหัสนัดซ้ำข้ามรายการ',()=>{
  const input=frames('00','10','20','00','01');
  input.splice(4,0,{at:7,rows:['SWO9','NU0']});
  const found=splitMatches(input,[game,other]);
  assert.deepEqual(found.map(x=>x.match?.cupId),['A','B']);
  assert.deepEqual(found.map(x=>x.goals.map(g=>g.side)),[[0,0],[1]]);
});

test('06.16 · งดเดาเมื่อภาพขาด คู่ซ้ำ ผลไม่ตรง หรือไม่เห็นการเปลี่ยนสกอร์',()=>{
  for(const [samples,games] of [
    [frames('00','20'),[game]],[frames('10','20'),[game]],
    [frames('00','10','20'),[game,{...game,cupId:'C'}]],
    [frames('00','10'),[game]],[frames('00'),[{...game,fullTime:[0,0]}]],
    [frames('00','10','20','00','10','20'),[game]]
  ])assert(splitMatches(samples,games).every(x=>x.reason&&!x.match));
  assert.deepEqual(splitMatches(frames('00','10'),[{...game,fullTime:[]}]),[]);
});

test('06.16 · ชื่อมาจากสถิติ FT ที่ตรงนัดและไม่เดาลำดับประตู',()=>{
  const player=(name,goals,assists)=>({playername:name,ftStats:{rating:8,goals,assists}});
  const team={score:game.fullTime,starters:[player('DemoForward',2,0),player('DemoMid',0,2)],subs:[]};
  const m={...game,ftLineup:{ft_id:1,kickoff:game.kickOff,teams:[clubId,'n'],sides:[team,null]}};
  const draft=draftFromMatch(m);
  assert.equal(draft.names[0],'DemoForward');
  assert.match(draft.body,/ผู้แอสซิสต์ DemoMid/);
  team.starters=[player('DemoForward',1,0),player('DemoMid',1,0)];
  assert.equal(draftFromMatch(m).names[0],null);
  team.score=[1,0];
  assert.doesNotMatch(draftFromMatch(m).body,/DemoMid/);
});

test('06.16 · ป้องกันคลิปข้ามนัดและคลิปร่าง ตรวจสิทธิ์หลังถอนข่าว',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await initCalendar(db);
  await initStudio(db);
  const studio=studioCommands();
  const id=randomUUID();
  await db.query("insert into football.studio_cuts values ($1,'A',1,'[2,0]',$2,'demo',now())",[id,Buffer.from('clip')]);
  const media=()=>studio(db,{op:'media',id});
  const run=cmd=>newsCommand(db,cmd);
  const data={cup:'A',game:1,cover:'captains',title:'Report',body:'Test',moments:[{id,label:'Goal'}]};
  await assert.rejects(studio(db,{op:'start',hash:'../video'}));
  await assert.rejects(run({...data,action:'draft',cup:'B'}));
  await assert.rejects(run({...data,action:'publish'}));
  await assert.rejects(run({...data,action:'draft',moments:[{id,label:'https://youtu.be/demoGame123'}]}));
  const story=await run({...data,action:'draft'});
  await assert.rejects(media());
  const publish={...data,action:'publish',id:story,revision:1,reviewed:true};
  await assert.rejects(run({...publish,moments:undefined}));
  await run(publish);
  assert.match((await media()).clip,/^data:video\/mp4/);
  await run({action:'withdraw',id:story,revision:2});
  await assert.rejects(media());
});
