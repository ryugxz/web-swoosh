import test from 'node:test';
import assert from 'node:assert/strict';
import {projectLineups,refreshLineups} from '../supabase/functions/sync-matches/lineups.mjs';
import {matchLineups,recordedTotals,selectStats} from '../src/services/lineups.mjs';
import {openDevDb} from './dev-db.mjs';

const now='2026-01-01T00:00:00.000Z';
const match={matchId:100,_id:'a'.repeat(24),kickOff:now,team:[{_id:'home'},{_id:'away'}],fullTime:[1,0]};
const entry={player:{displayName:'Demo',internal:'omit'},position:'GK',shirtNumber:1,rawData:'omit'};
const raw={away:{formation:{name:'4-3-3 (2)'},xI:[entry],sub:[{player:{displayName:'Bench'},shirtNumber:20}]}};
const row=projectLineups(match,raw,now);
test('FT list and substitutes survive without EA, ignore account data and stale fixtures',()=>{
  assert.equal(JSON.stringify(row).includes('omit'),false);
  const [home,away]=matchLineups(match,row,null);
  assert.equal(home,null);
  assert.equal(away.formation,'4-3-3 (2)');
  assert.equal(away.subs[0].number,20);
  assert.equal(away.starters[0].rating,undefined);
  for(const change of [{ft_id:101},{teams:['away','home']},{kickoff:'2025-12-31'}]){
    assert.deepEqual(matchLineups(match,{...row,...change},null),[]);
  }
});
test('only join unambiguous same-side names, retaining historical FT shirt',()=>{
  const player={playername:'demo',number:8,rating:'7.20'};
  const stats={squads:[[],[player]]};
  const merged=matchLineups(match,row,stats)[1].starters[0];
  assert.equal(merged.number,1);
  assert.equal(merged.rating,'7.20');
  stats.squads[1].push(player);
  assert.equal(matchLineups(match,row,stats)[1].starters[0].rating,undefined);
});
test('lineup fetch bounded, does not replace data after failed or malformed responses',async()=>{
  const fixtures=Array.from({length:7},(_,i)=>({...match,matchId:i,_id:String(i).repeat(24)}));
  let calls=0;
  const result=await refreshLineups(fixtures,[],async ()=>{
    calls++;
    if(calls===1)throw Error('timeout');
    return calls===2?{home:{xI:'bad'}}:raw;
  },now);
  assert.equal(calls,4);
  assert.equal(result.failed,2);
  assert.equal(result.rows.length,2);
});
test('zero is different from missing totals',()=>{
  const totals=recordedTotals({squads:[[{shots:'0',saves:1},{shots:3}],[]],totals:[{redcards:'0'},{}]});
  assert.deepEqual(totals,[{shots:3,redcards:0},{}]);
});
test('lineups can be published independently of reports, clients can only read display columns',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await db.exec('alter role service_role bypassrls; set role service_role');
  await db.query('insert into public.club_lineups(ft_id,kickoff,teams,sides) values ($1,$2,$3,$4)',
    [row.ft_id,row.kickoff,row.teams,JSON.stringify(row.sides)]);
  for(const role of ['anon','authenticated']){
    await db.exec('reset role; set role '+role);
    assert.equal((await db.query('select ft_id,kickoff,teams,sides from public.club_lineups')).rows[0].sides[1].starters[0].number,1);
    await assert.rejects(db.exec('delete from public.club_lineups'),{code:'42501'});
    await assert.rejects(db.exec('select checked_at from public.club_lineups'),{code:'42501'});
  }
});

test('FT ratings take priority per side and survive missing EA without exposing private fields',()=>{
  const rawData={matchRating:8,passes:20,passAccuracy:84,shots:0,private:'omit',saves:-1};
  const projected=projectLineups(match,{away:{xI:[{...entry,rawData}]}},now);
  assert.equal(JSON.stringify(projected).includes('omit'),false);
  const ea={squads:[[{shots:4}],[{playername:'Demo',rating:6,shots:7}]],totals:[{shots:4},{shots:7}]};
  for(const fallback of [ea,null]){
    const sides=matchLineups(match,projected,fallback);
    const stats=selectStats(sides,fallback,1);
    assert.equal(stats.source,'FT Leagues');
    assert.equal(stats.players[0].rating,8);
    assert.equal(stats.players[0].saves,undefined);
    assert.equal(stats.players[0].passesmade,undefined);
    assert.equal(recordedTotals(stats)[1].shots,0);
    assert.equal(recordedTotals(stats)[0].shots,fallback ? 4 : undefined);
  }
  assert.equal(selectStats(matchLineups({...match,fullTime:[0,0]},projected,null),null,1),null);
});
test('score stands independently and missing FT ratings allow verified EA fallback',()=>{
  const projected=projectLineups(match,{away:{xI:[{...entry,rawData:{matchRating:null}}]}},now);
  const ea={squads:[[],[{playername:'Demo',rating:7}]]};
  assert.equal(selectStats(matchLineups(match,projected,ea),ea,1),ea);
  assert.equal(selectStats(matchLineups(match,projected,null),null,1),null);
  assert.deepEqual(match.fullTime,[1,0]);
});
