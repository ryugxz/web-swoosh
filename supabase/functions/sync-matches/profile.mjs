import { seasonOf } from './competitions.mjs';

export const count = n => /^\d+$/.test(String(n)) && Number.isSafeInteger(+n) ? +n : null;
export const rated = n => ['string','number'].includes(typeof n) && +n>0 && +n<=10 ? +n : null;
// Only reconcile complete sheets. Missing goals are unknown, never zero.
export function goalConflict(squad,score){
  if(squad?.xI?.length!==11)return false;
  const entries=[...squad.xI,...(squad.sub??[]).filter(p=>rated(p.rawData?.matchRating))];
  const ids=new Set(entries.map(p=>p.player?._id).filter(Boolean));
  const goals=entries.map(p=>count(p.rawData?.goals));
  return ids.size===entries.length && !goals.includes(null) && goals.reduce((a,b)=>a+b,0)!==score;
}

const club='6609798d55398026bf3eac3b';
const text=(v,max=100)=>typeof v==='string'?v.trim().slice(0,max):null;

// The private RPC needs stable FT IDs. Never forward the embedded account record.
export function projectSheet(squad,score){
  if(!Array.isArray(squad?.xI)||!squad.xI.length)return null;
  const held=goalConflict(squad,score);
  const entries=[],seen=new Set();
  for(const [role,list] of [['start',squad.xI],['sub_on',squad.sub??[]]]){
    for(const item of list){
      const raw=item.rawData;
      const rating=rated(raw?.matchRating);
      if(role==='sub_on'&&!rating)continue;
      const person=item.player?._id;
      if(typeof person!=='string'||!/^[-\w]{1,80}$/.test(person))continue;
      if(seen.has(person))return null;
      seen.add(person);
      const row={person,name:text(item.player.displayName,80)||person,role,
        position:/^[A-Z]{1,5}$/.test(item.position)?item.position:null};
      if(!held&&rating){
        row.rating=rating;
        for(const field of ['goals','assists','shots','passes','tackles','saves','redCards']){
          row[field]=count(raw[field]);
        }
        for(const [made,total] of [['completed','passes'],['won','tackles']]){
          const n=count(raw[made]);
          if(n!=null&&row[total]!=null&&n<=row[total])row[made]=n;
        }
      }
      entries.push(row);
    }
  }
  return {held,rated:entries.some(e=>e.rating),entries};
}

export function profileBatch(cup,fixtures,sheets,received,allowOverride=false){
  const season=seasonOf(cup?.comp?.game);
  if((!season&&!allowOverride)||!cup?.fullName?.trim()||!cup._id)throw Error('Unknown FT competition');
  const games=[],seen=new Set();
  for(const m of fixtures){
    const side=m.team?.findIndex(t=>t?._id===club);
    const id=Number(m.matchId);
    if(!(side>=0)||m.team.length!==2||!Number.isSafeInteger(id)||id<=0||seen.has(id))continue;
    const [a,b]=m.team;
    if(!a?._id||!b?._id||a._id===b._id)continue;
    const score=m.fullTime;
    if(!Array.isArray(score)||score.length!==2||!score.every(n=>Number.isSafeInteger(n)&&n>=0))continue;
    seen.add(id);
    const game={id,home:a._id,away:b._id,homeName:text(a.name),awayName:text(b.name),
      homeLogo:text(a.logo,255),awayLogo:text(b.logo,255),kickoff:m.kickOff||null,hg:score[0],ag:score[1]};
    try{game.sheet=projectSheet(sheets.get(m._id)?.[side?'away':'home'],score[side]);}
    catch{game.sheet=null;}
    games.push(game);
  }
  return {id:cup._id,title:text(cup.fullName,200),status:text(cup.comp?.status),
    game:cup.comp?.game,season,received,games};
}
