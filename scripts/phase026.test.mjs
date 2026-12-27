import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {openDevDb} from './dev-db.mjs';
import {registerSeasonRoutes,initSeasons,executeSeasons} from './seasons-dev.mjs';
import {initPlayerDemo} from './player-demo.mjs';
import {initialSelection,playerGames} from '../src/services/playerSeasonStats.mjs';

test('02.6 · Dev routes → import → admin defaults → profile → hide → undo',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await initPlayerDemo(db);
  const routes=new Map();
  registerSeasonRoutes({middlewares:{use:(key,handler)=>routes.set(key,handler)}},async()=>db);
  const host='127.0.0.1:5210',origin='http://'+host;
  async function call(command,expected=200,from=origin){
    const req=Object.assign(Readable.from([JSON.stringify(command??{})]),{
      method:command?'POST':'GET',socket:{remoteAddress:'127.0.0.1',localPort:5210},
      headers:{origin:from,host,'content-type':'application/json','sec-fetch-site':'same-origin'}
    });
    const res={statusCode:200,setHeader(){},end(body){this.data=JSON.parse(body)}};
    await routes.get(command?'/__season_demo':'/__dev_db/rest/v1/players')(req,res);
    assert.equal(res.statusCode,expected,JSON.stringify(res.data?.code));
    return res.data;
  }
  await call({action:'history'},403,'http://127.0.0.1:5211');
  const squad=await call();
  const player=squad.find(p=>p.nickname==='DemoMid').id;
  const profile=()=>call({action:'profile',player});
  const history={action:'history'};
  const tournament='ft:history',season='2024/25';
  const before=await profile();
  const {version}=await call(history);
  const save={...history,operation:'save',version};
  assert.equal((await call(save)).added,3);
  assert.equal((await call(save,400)).code,'40001');
  const admin=await call({action:'defaults',tournament,season});
  assert.equal(Number(admin.summary.find(s=>s.tournament===tournament).appearances),2);
  const data=await profile();
  const games=playerGames(data.games);
  assert.deepEqual(initialSelection(data,games),{season,tournament});
  assert.deepEqual(games.filter(g=>g.tournament===tournament).map(g=>g.teamName),['SWOOSH FC','SWOOSH FC','Harbour FC']);
  await call({action:'edit',tournament,previousHidden:false,hidden:true,season:null});
  const hidden=await profile();
  assert.equal(hidden.defaults.tournament,null);
  assert.deepEqual(hidden.games,before.games);
  assert(!hidden.competitions.some(c=>c.id===tournament));
  const undo={...history,operation:'undo',version:(await call(history)).version};
  assert.equal((await call(undo,400)).code,'40001');
  await call({action:'edit',tournament,previousHidden:true,hidden:false,season:null});
  await call({action:'defaults',season:'2026/27',tournament:null});
  assert.equal((await call({...undo,version:(await call(history)).version})).removed,3);
  assert.deepEqual((await profile()).games,before.games);
});

test('02.6 · changed player mapping invalidates the preview before saving',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  const request={action:'history'};
  const {version}=await executeSeasons(db,request);
  await db.exec("insert into football.identities select 'demo-1',id from public.players where nickname='DemoKeeper'");
  await assert.rejects(executeSeasons(db,{...request,version,operation:'save'}),{code:'40001'});
  assert.equal((await executeSeasons(db,request)).before,0);
});

test('02.6 · changing a draft selection requires a fresh review even for the same count',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  const run=args=>executeSeasons(db,{action:'history',...args});
  const {rows}=await run({});
  const keeper=rows.find(r=>r.id==='demo-1').suggestions[0].id;
  const striker=(await db.query("select id from public.players where nickname='DemoStriker'")).rows[0].id;
  const preview=await run({choices:{'demo-9':keeper}});
  const choices={'demo-9':striker};
  await assert.rejects(run({operation:'save',version:preview.version,choices}),{code:'40001'});
  const current=await run({choices});
  assert.equal(current.before,0);
  assert.equal(current.appearances,preview.appearances);
  assert.equal((await run({operation:'save',version:current.version,choices})).added,4);
});
