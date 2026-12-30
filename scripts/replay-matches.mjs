import {clubId,hasScore} from '../src/services/fixtures.js';
import {matchLineups} from '../src/services/lineups.mjs';
import {matchDraft} from '../src/services/newsMedia.js';

const normal=s=>s.toUpperCase().replaceAll('O','0');
const equal=(a,b)=>a[0]===b[0]&&a[1]===b[1];

function decode(row,abb){
  if(!abb||!normal(row).startsWith(normal(abb)))return null;
  const goals=normal(row.slice(abb.length));
  return /^\d{1,2}$/.test(goals)?Number(goals):null;
}

// ต้องอ่านสกอร์เดียวกันซ้ำก่อนนับเป็นเหตุการณ์
function stableRuns(frames,pairs){
  const runs=[];
  for(const {at,rows} of frames){
    const reads=pairs.map(teams=>({teams,score:teams.map((t,i)=>decode(rows[i],t))}))
      .filter(r=>!r.score.includes(null));
    if(reads.length!==1)continue;
    const [{teams,score}]=reads;
    const prev=runs.at(-1);
    if(prev?.teams===teams&&equal(prev.score,score)&&at-prev.end<=8){
      prev.end=at;
      prev.count++;
    }else runs.push({teams,score,start:at,end:at,count:1});
  }
  return runs.filter(r=>r.count>=2);
}

export function splitMatches(frames,calendar){
  const games=calendar.filter(m=>hasScore(m)&&m.team?.length===2&&m.team.some(t=>t?._id===clubId)
    &&m.team.every(t=>/^[A-Z0-9]{2,4}$/i.test(t?.abb??'')));
  const pairs=[...new Map(games.map(m=>{
    const codes=m.team.map(t=>normal(t.abb));
    return [codes.join('/'),codes];
  })).values()];
  const sections=[];
  for(const r of stableRuns(frames,pairs)){
    const s=sections.at(-1);
    if(!s||s.teams!==r.teams||r.start-s.end>100||r.score.some((x,i)=>x<s.score[i])){
      sections.push({...r,goals:[],complete:equal(r.score,[0,0])});
      continue;
    }
    if(!equal(s.score,r.score)){
      const side=r.score.findIndex((v,i)=>v>s.score[i]);
      if(r.score[side]===s.score[side]+1&&r.score[1-side]===s.score[1-side]&&r.start-s.end<=18){
        s.goals.push({at:r.start,side,score:r.score});
      }else s.complete=false;
    }
    s.score=r.score;
    s.end=r.end;
  }
  for(const s of sections){
    const candidates=games.filter(m=>equal(m.team.map(t=>normal(t.abb)),s.teams)&&equal(m.fullTime,s.score));
    // ไม่มีเวลาแข่งจากภาพที่ยืนยันได้ ห้ามเลือกนัดซ้ำหรือใช้เพียงชื่อทีม
    if(candidates.length===1&&s.complete&&s.goals.length>0&&
       sections.filter(t=>t.teams===s.teams&&equal(t.score,s.score)).length===1)s.match=candidates[0];
    else s.reason=!s.complete?'ภาพเริ่มกลางเกมหรือสกอร์ขาดช่วง':!s.goals.length?'ยังไม่มีหลักฐานจบเกมจากภาพ':
      !candidates.length?'ผลไม่ตรงกับ FT':'คู่และผลซ้ำ ต้องตรวจนัด';
  }
  return sections;
}

export function draftFromMatch(match,choice,goals=[]){
  const draft=matchDraft(match,clubId,choice);
  const lineups=matchLineups(match,match.ftLineup,null);
  const players=[0,1].map(side=>{
    const team=lineups[side];
    if(!team?.primary)return [];
    const squad=[...team.starters,...team.subs].filter(p=>p.ftStats?.rating>0);
    return squad.reduce((sum,p)=>sum+Number(p.goals??0),0)===match.fullTime[side]?squad:[];
  });
  const ours=players[match.team.findIndex(t=>t._id===clubId)];
  const credit=(field,label)=>{
    const people=ours.filter(p=>p[field]>0).map(p=>p.playername+' ('+p[field]+')');
    return people.length?label+' '+people.join(', '):'';
  };
  const details=[credit('goals','ผู้ทำประตู'),credit('assists','ผู้แอสซิสต์')].filter(Boolean);
  // ยอดรวมยืนยันคนยิงของแต่ละจังหวะได้เมื่อมีผู้ทำประตูเพียงคนเดียว
  const scorers=players.map(side=>side.filter(p=>p.goals>0));
  const names=scorers.map(side=>side.length===1?side[0].playername:null);
  if(goals.length&&equal(goals.at(-1).score,match.fullTime)){
    const story=goals.map(({side,score},i)=>{
      const team=match.team[side].name;
      const action=!i?'ขึ้นนำ':score[side]===score[1-side]?'ตีเสมอ':
        score[side]<score[1-side]?'ไล่ตามมา':score[side]-score[1-side]===1?'ขึ้นนำ':'หนีไป';
      const actor=names[side]?names[side]+' ยิงให้ '+team:team;
      return actor+' '+action+' '+score[side]+'–'+score[1-side];
    });
    const [lead,close]=draft.body.split('\n\n');
    draft.body=[lead,story.join(' ก่อนที่ '),close].join('\n\n');
  }
  if(details.length)draft.body+='\n\n'+details.join('\n');
  return {...draft,names};
}
