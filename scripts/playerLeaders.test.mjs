import test from 'node:test';
import assert from 'node:assert/strict';
import {clubId} from '../src/services/fixtures.js';
import {seasonStats} from '../src/services/seasonStats.js';
import {playerLeaders} from '../src/services/playerLeaders.js';

const season='2026/27';
const league={season,matchId:1,cupId:'league',team:[{_id:clubId},{_id:'rival'}],fullTime:[2,0]};
const cup={...league,cupId:'cup',team:[...league.team].reverse(),fullTime:[1,2]};
const fixtures=[league,cup];
const home={season,tournament:'ft:league',match_id:1,club_id:clubId,role:'start',
  home:clubId,away:'rival',home_goals:2,away_goals:0,goals:1,assists:null};
const away={...home,tournament:'ft:cup',role:'sub_on',home:'rival',away:clubId,
  home_goals:1,away_goals:2,goals:null,assists:0};
const profile=(name,...games)=>({player:{name,id:name},games});

test('leaderboards separate cup IDs, filter seasons and count each appearance once',()=>{
  const profiles=[profile('Mid',home,home,away,{...away,season:'2025/26',goals:8})];
  const all=playerLeaders(profiles,seasonStats(fixtures));
  assert.equal(all.appearances.rows[0].value,2);
  assert.equal(all.goals.rows[0].value,1);
  assert.equal(all.assists.rows[0].value,0);
  assert.equal(all.assists.matches.size,1);
  const filtered=playerLeaders(profiles,seasonStats(fixtures,season,'cup'));
  assert.equal(filtered.appearances.rows[0].value,1);
  assert.deepEqual(filtered.goals.rows,[]);
  assert.equal(filtered.assists.rows[0].value,0);
});

test('ties share rank, coverage counts unique matches and missing is not zero',()=>{
  const profiles=[profile('Beta',home),profile('Alpha',home),profile('Keeper',{...home,goals:0}),profile('Sub',away)];
  const board=playerLeaders(profiles,seasonStats(fixtures));
  assert.deepEqual(board.goals.rows.map(r=>[r.player.name,r.rank]),[['Alpha',1],['Beta',1],['Keeper',3]]);
  assert.equal(board.goals.matches.size,1);
  assert.equal(board.appearances.matches.size,2);
});

test('exclude unconfirmed, opponent, stale, ambiguous side and unlisted records',()=>{
  const profiles=[profile('Other',...[{role:'pending'},{club_id:'rival'},{club_id:null},
    {home_goals:3},{away:clubId},{match_id:7},{season:'2025/26'}].map(p=>({...home,...p})))];
  assert.equal(playerLeaders(profiles,seasonStats(fixtures)).appearances.rows.length,0);
});
