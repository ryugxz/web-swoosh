import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clubId,discover,leagueSnapshot} from '../supabase/functions/sync-matches/competitions.mjs';
import {matchTable} from '../src/services/standings.js';

const teams=Array.from({length:8},(_,i)=>({_id:i===4?clubId:'demo'+i,name:'Demo '+i}));
const table=teams.map((club,i)=>({club,played:14,gd:7-i*2,points:32-i*3}));
const match={cupId:'L',season:'2025/26',status:'COMPLETED',standings:leagueSnapshot(table,'COMPLETED')};
test('league history follows the competition and excludes group and knockout standings',async()=>{
  const cups=['LEAGUE','GROUP','KNOCKOUT'].map(type=>({_id:type,type,fullName:type,comp:{status:'COMPLETED',game:'EAFC26'}}));
  const requests=[];
  const {updates,failed}=await discover(cups,async path=>{
    if(path.startsWith('tournaments/fixtures/'))return [{team:[teams[4],teams[0]],matchId:1}];
    requests.push(path);
    return table;
  },'2026-10-01T00:00:00Z');
  assert.equal(failed,0);
  assert.deepEqual(requests,['tournaments/standings?tnm=LEAGUE']);
  assert.deepEqual(updates.find(c=>c.id==='LEAGUE').standings,match.standings);
  for(const cup of updates.filter(c=>c.id!=='LEAGUE'))assert.deepEqual(cup.standings,[]);
});
test('broken or unrelated responses preserve the previous snapshot',()=>{
  for(const rows of [[],null,table.slice(0,4),[...table,table[0]],[...table,{}],table.map(r=>({...r,points:null}))]){
    assert.equal(leagueSnapshot(rows,'ONGOING'),null);
  }
  assert.equal(matchTable({...match,standings:table}),null);
  assert.equal(matchTable({...match,standings:[]}),null);
  assert.equal(matchTable({...match,standings:leagueSnapshot(table,'ONGOING')}).final,false);
});
test('five published positions around Swoosh, including both ends',()=>{
  for(const [index,start] of [[0,0],[4,2],[7,3]]){
    const rows=[...match.standings];
    [rows[index],rows[4]]=[rows[4],rows[index]];
    assert.deepEqual(matchTable({...match,standings:rows}),{start,rows:rows.slice(start,start+5),final:true});
  }
});
