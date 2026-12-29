import test from 'node:test';
import assert from 'node:assert/strict';
import { clubId } from '../src/services/fixtures.js';
import { seasonStats } from '../src/services/seasonStats.js';

const home = [{_id:clubId},{_id:'away'}];
const away = [...home].reverse();
function game(matchId, fullTime, extra={}) {
  return {matchId, fullTime, team:home, season:'2026/27', status:'ONGOING', cupId:'league',
    kickOff:new Date(matchId*60000).toISOString(), ...extra};
}

test('season totals count every result and form shows only the last five in time order', ()=>{
  const games = [game(1,[2,1]), game(2,[0,0]), game(3,[1,3],{team:away}),
    game(4,[1,0],{team:away}), game(5,[3,3]), game(6,[1,0])];
  const stats = seasonStats(games.reverse());
  assert.deepEqual(stats.total,{played:6,wins:3,draws:2,losses:1,gf:9,ga:6,gd:3,cleanSheets:2,winRate:50});
  assert.deepEqual(stats.form,['D','W','L','D','W']);
  assert.equal(stats.home.played,4);
  assert.equal(stats.away.gf,3);
  assert.equal(stats.away.ga,2);
  assert.equal(stats.away.wins,1);
});

test('competition keys distinguish matching IDs and exclude other clubs and missing scores', ()=>{
  const games = [game(1,[1,0]),game(1,[1,0]),game(1,[1,2],{cupId:'cup'}),
    game(2,[4,0],{team:[null,{_id:'other'}],cupId:'other'}),game(3,[0,null]),game(4,[]),game(5,[-1,0])];
  assert.equal(seasonStats(games).total.played,2);
  assert.equal(seasonStats(games).choices.length,2);
  const cup=seasonStats(games,'2026/27','cup');
  assert.equal(cup.total.losses,1);
  assert.equal(cup.total.winRate,0);
  assert.equal(cup.away.winRate,null);
});

test('active year defaults, explicit season resets invalid cup, empty records have no percentage', ()=>{
  const games=[game(1,[1,2]),game(2,[],{season:'2027/28',status:'UPCOMING',cupId:'future'})];
  assert.equal(seasonStats(games).season,'2026/27');
  const future=seasonStats(games,'2027/28','league');
  assert.equal(future.cup,'');
  assert.equal(future.total.winRate,null);
  assert.deepEqual(seasonStats([]).seasons,[]);
});

test('undated results count in totals but cannot be placed in form', ()=>{
  const stats=seasonStats([game(1,[0,0],{kickOff:null})]);
  assert.equal(stats.total.cleanSheets,1);
  assert.deepEqual(stats.form,[]);
});
