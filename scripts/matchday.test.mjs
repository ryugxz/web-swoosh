import assert from 'node:assert/strict';
import test from 'node:test';
import {clubId,homeMatches} from '../src/services/fixtures.js';
import {findBroadcast,inBroadcastWindow} from '../src/services/matchday.js';

const now=Date.parse('2026-09-01T13:00:00Z');
const game=(name,minutes)=>({matchId:name,matchDay:4,cupId:'demo',
  team:[{_id:clubId,name:'Swoosh'},{_id:name,name}],kickOff:new Date(now+minutes*60000).toISOString()});
const first=game('West City',-22),second=game('East Town',0),later=game('North Town',35);
const stream={id:'testStream1',started:first.kickOff,title:'SWOOSH vs East Town / Matchday 4'};
const find=(calendar,title)=>findBroadcast(calendar,{checked:now,streams:[{...stream,title}]},now);
test('Only a verified match receives LIVE, including on a double header',()=>{
  const calendar=[first,second,later];
  const live=find(calendar,stream.title);
  assert.equal(live.game,second);
  const home=homeMatches(calendar,now,live.game);
  assert.equal(home.games[home.focus],second);
  assert.equal(homeMatches(calendar,now).label,'Next match');
  assert.equal(find([second],'MD4').game,second);
  for(const title of ['Training','MD4','West City / East Town','East Town MD 5'])
    assert.equal(find(calendar,title),null);
  for(const m of [later,{...second,fullTime:[0,0]},{...second,ambiguous:true},game('Late',-100)])
    assert.equal(inBroadcastWindow(m,now),false);
  assert.equal(findBroadcast(calendar,{checked:now-180000,streams:[stream]},now),null);
  assert.equal(findBroadcast(calendar,{checked:now,streams:[stream,stream]},now),null);
});

test('Server validates public, embeddable, live, official and only returns safe fields',async t=>{
  const old=process.env.YOUTUBE_API_KEY;
  t.after(()=>{if(old===undefined)delete process.env.YOUTUBE_API_KEY;else process.env.YOUTUBE_API_KEY=old});
  process.env.YOUTUBE_API_KEY='test';
  const {default:handler}=await import('../api/matchday.js');
  const base={id:stream.id,snippet:{channelId:'UCzaO3rKBtkJ3W72_5yZmETA',title:stream.title,liveBroadcastContent:'live'},
    status:{privacyStatus:'public',embeddable:true},liveStreamingDetails:{actualStartTime:stream.started}};
  const videos=[base,{...base,status:{...base.status,privacyStatus:'unlisted'}},
    {...base,status:{...base.status,privacyStatus:'private'}},{...base,status:{...base.status,embeddable:false}},
    {...base,snippet:{...base.snippet,channelId:'other'}},{...base,snippet:{...base.snippet,liveBroadcastContent:'upcoming'}},
    {...base,liveStreamingDetails:{...base.liveStreamingDetails,actualEndTime:stream.started}}]
    .map((v,i)=>({...v,id:'testStream'+(i+1)}));
  const api=t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url.origin,'https://www.googleapis.com');
    assert.equal(options.headers['X-Goog-Api-Key'],'test');
    return Response.json({items:url.pathname.endsWith('search')?videos.map(v=>({id:{videoId:v.id}})):videos});
  });
  const res={setHeader(){},status(code){this.code=code;return this},json(data){this.data=data}};
  await handler({method:'GET',url:'/api/matchday?url=demo'},res);
  assert.equal(res.code,400);
  for(let i=0;i<2;i++){
    await handler({method:'GET',url:'/api/matchday'},res);
    assert.equal(res.code,200);
    assert.deepEqual(res.data.streams,[stream]);
  }
  assert.equal(api.mock.callCount(),2);
});
