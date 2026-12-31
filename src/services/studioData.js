import {clubId,format,getFixtures,hasScore} from './fixtures';
import {playerRepository} from '../repositories/playerRepository';
import {getPositionGroup} from '../utils/playerPosition';
import {portraitSheet} from '../utils/portraitSheets';
import defenders from '../assets/images/roster/team-0.webp';
import midfield from '../assets/images/roster/team-1.webp';
import captains from '../assets/images/roster/team-2.webp';
import unnumbered from '../assets/images/roster/team-4.webp';

export function studioInputs(calendar,players,now=Date.now()){
  const fixtures=calendar.filter(m=>m.team?.length===2&&m.team.every(t=>t?.name?.trim())&&
    m.team.some(t=>t._id===clubId)&&Number.isFinite(Date.parse(m.kickOff)));
  const ordered=[...fixtures.filter(m=>Date.parse(m.kickOff)>=now),
    ...fixtures.filter(m=>Date.parse(m.kickOff)<now).reverse()];
  const opponentLogo=m=>{
    const logo=m.team.find(t=>t._id!==clubId)?.logo;
    return logo?'https://api.ftleagues.com/api/images/clubs/50x50_'+encodeURIComponent(logo):null;
  };
  const games=ordered.map(m=>({
    league:m.tnm?.fullName||'SWOOSH',season:m.season||'',md:m.matchDay,
    opponentLogo:opponentLogo(m),teams:m.team.map(t=>t.name),club:m.team.findIndex(t=>t._id===clubId),
    date:format(m.kickOff,{day:'2-digit',month:'short',year:'numeric'}).toUpperCase(),
    time:format(m.kickOff,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}),
    score:hasScore(m)&&Date.parse(m.kickOff)<=now?m.fullTime:null
  }));
  const pool=players.filter(p=>p.is_active&&p.status==='active'&&p.nickname?.trim())
    .sort((a,b)=>Number(b.roster_group==='official')-Number(a.roster_group==='official'));
  const starters=['FWD','FWD','FWD','MID','MID','MID','DEF','DEF','DEF','DEF','GK'].map(role=>{
    const index=pool.findIndex(p=>getPositionGroup(p.position)===role);
    return index<0?null:pool.splice(index,1)[0];
  });
  const people=[...starters.map(p=>p||pool.shift()),...pool].filter(Boolean).map(p=>{
    const shot=portraitSheet(p);
    const sheet=[defenders,midfield,captains,unnumbered].indexOf(shot?.image);
    const i=sheet>=0&&(shot.number==null||shot.number===p.shirt_number)?sheet*4+shot.y*2+shot.x:null;
    return {name:p.nickname.trim(),pos:p.position,num:String(p.shirt_number??'–'),i};
  });
  return {games,people};
}

export async function studioData(signal){
  const [calendar,players]=await Promise.all([getFixtures({signal}),playerRepository.findActive()]);
  return studioInputs(calendar,players);
}
