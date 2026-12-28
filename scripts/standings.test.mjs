import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectLeague, standingRows } from '../src/services/standings.js';

test('movement compares against the start of the latest Bangkok date, including both matches across UTC midnight',()=>{
  const [a,b,c]=['A','B','C'].map(_id=>({_id}));
  const match=(kickOff,team,fullTime)=>({cupId:'A',kickOff,team,fullTime});
  const schedule=[
    match('2026-02-01T15:00Z',[a,c],[2,0]),
    match('2026-02-01T18:00Z',[b,a],[3,0]),
    match('2026-02-02T01:00Z',[b,c],[1,0])
  ];
  const table={cupId:'A',standings:[
    {club:b,played:2,points:6,gd:4},{club:a,played:2,points:3,gd:-1},{club:c,played:2,points:0,gd:-3}
  ]};
  const prior=games=>standingRows(games,table).map(row=>row.previousRank);
  assert.deepEqual(prior(schedule),[2,1,3]);
  assert.deepEqual(prior(schedule.slice(1)),[undefined,undefined,undefined]);
  assert.deepEqual(prior(schedule.map(m=>({...m,kickOff:'2026-02-02'}))),[undefined,undefined,undefined]);
});

const team=[{_id:'a'},{_id:'b'}];
const league={cupId:'A',season:'2026/27',status:'ONGOING',standings:[
  {club:team[1],points:11,played:6,gd:2},
  {club:team[0],points:5,played:6,gd:-2}
]};
const games=[[0,2],[1,0],[1,1],[0,0],[0,2],[2,1]].map((fullTime,i)=>({
  team,fullTime,cupId:'A',kickOff:'2026-01-0'+(i+1)
}));
test('next uses the earliest future fixture for either side even with incomplete results',()=>{
  const fixture={team,cupId:'A',kickOff:'2026-02-10'};
  const other=[team[0],{_id:'c'}];
  const calendar=[
    {...fixture,team:other,kickOff:'2026-02-15'},fixture,
    {...fixture,team:other,kickOff:'2026-02-02',cupId:'B'},
    {...fixture,team:other,kickOff:'2026-02-03',fullTime:[1,0]},
    {...fixture,team:other,kickOff:'2026-01-31'},
    {...fixture,team:other,kickOff:null}
  ];
  const [b,a]=standingRows(calendar,league,Date.parse('2026-02-01'));
  assert.equal(b.next,team[0]);
  assert.equal(a.next,team[1]);
  assert.equal(standingRows(calendar,league,Date.parse('2026-02-16'))[0].next,undefined);
});
test('keeps published order and points, derives home and away stats and last five within a competition',()=>{
  const [b,a]=standingRows([...games].reverse().concat({...games[0],cupId:'B'},{team,cupId:'A'}),league);
  assert.equal(b.club._id,'b');
  assert.equal(a.points,5);
  assert.deepEqual([a.w,a.d,a.l,a.gf,a.ga],[2,2,2,4,6]);
  assert.deepEqual(b.form,['l','d','d','w','l']);
});
test('omits unverified totals and undated form, preserves the official table',()=>{
  assert.equal(standingRows(games.slice(1),league)[0].gf,undefined);
  assert.equal(standingRows([{...games[0],fullTime:[0,3]},...games.slice(1)],league)[0].w,undefined);
  assert.deepEqual(standingRows([{...games[0],kickOff:null},...games.slice(1)],league)[0].form,[]);
  assert.deepEqual(standingRows([],null),[]);
});
test('prefers an ongoing table and respects season and explicit cup selection',()=>{
  const old={...league,status:'COMPLETED',season:'2025/26',cupId:'B'};
  const cup={...league,standings:null,cupId:'C'};
  const choices=[old,cup,league];
  assert.equal(selectLeague(choices),league);
  assert.equal(selectLeague(choices,old.season),old);
  assert.equal(selectLeague(choices,'','C'),cup);
});
