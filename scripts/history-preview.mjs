import {goalConflict} from './football-data.mjs';
import { clubId,hasScore } from '../src/services/fixtures.js';

// Shared by the review screen and the transactional import.
export function previewHistory(fixtures,players,verified,choices={},existing=new Set()) {
  const seen=new Set(),people=new Map(),eligible=[];
  const entriesByMatch=[],held=[];
  let duplicates=0,missing=0,unidentified=0;
  for(const match of fixtures){
    const side=match.team.findIndex(t=>t._id===(match.historyClub||clubId));
    if(side<0||!hasScore(match)||!match.tournament||!match.matchId) continue;
    const key=match.tournament+'/'+match.matchId;
    if(seen.has(key)||existing.has(key)){duplicates++;continue;}
    seen.add(key);
    const squad=match.lineup?.[side?'away':'home'];
    if(!squad?.xI?.length){missing++;continue;}
    const disputed=goalConflict(squad,match.fullTime[side]);
    if(disputed)held.push(key);
    else eligible.push(key);
    const entries=[...squad.xI,...(squad.sub||[]).filter(p=>p.rawData?.matchRating>0&&p.rawData.matchRating<=10)];
    for(const entry of entries){
      const id=entry.player?._id;
      if(!id){unidentified++;continue;}
      entriesByMatch.push({match,entry:disputed?{...entry,rawData:null}:entry,id,home:side===0,start:squad.xI.includes(entry)});
      if(!people.has(id))people.set(id,{id,names:new Set(),matches:new Set(),duplicate:false});
      const person=people.get(id);
      if(entry.player.displayName)person.names.add(entry.player.displayName.trim());
      if(person.matches.has(key))person.duplicate=true;
      person.matches.add(key);
    }
  }
  const identities=[...people.values()].map(person=>{
    const names=[...person.names];
    const saved=verified.get(person.id);
    const selected=saved||choices[person.id];
    const player=players.find(p=>p.id===selected);
    const suggestions=players.filter(p=>names.some(name=>name.toLowerCase()===p.name.toLowerCase()));
    return {...person,names,saved,selected,player,suggestions,conflict:person.duplicate};
  });
  const claimed=new Map();
  for(const row of identities){
    if(!row.player)continue;
    for(const match of row.matches){
      const key=match+'/'+row.player.id;
      const prior=claimed.get(key);
      if(prior)prior.conflict=row.conflict=true;
      claimed.set(key,row);
    }
  }
  const ready=identities.filter(r=>r.player&&!r.conflict);
  return {entriesByMatch,held,identities,duplicates,missing,unidentified,eligible:eligible.length,ready:ready.length,
    appearances:ready.reduce((total,row)=>total+row.matches.size,0)};
}

export function sampleHistory(){
  const player=(_id,displayName)=>({player:{_id,displayName},position:_id==='demo-8'?'CM':_id==='demo-9'?'ST':'GK',
    rawData:{matchRating:_id==='demo-8'?8.3:7,goals:Number(_id==='demo-8'),passes:16,completed:14}});
  const team=[{_id:clubId,name:'SWOOSH FC'},{_id:'demo-away',name:'Atlas FC'}];
  const fixture=(matchId,xI)=>({_id:'demo-'+matchId,kickOff:new Date(Date.UTC(2025,0,matchId-40,14)).toISOString(),matchId,team,tournament:'ft:history',fullTime:[1,0],lineup:{home:{xI}}});
  const first=fixture(41,[player('demo-8','DemoMid'),player('demo-1','DemoKeeper'),player('demo-9','OldForward')]);
  return [first,first,fixture(42,[player('demo-8','FormerMid'),player('demo-1','DemoKeeper'),player('demo-10','DemoKeeper'),player(null,'Unknown')]),fixture(43,[])];
}
