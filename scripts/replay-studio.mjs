import {lstat} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {combineCalendars,clubId} from '../src/services/fixtures.js';
import {draftFromMatch,splitMatches} from './replay-matches.mjs';
import {observations,video} from './replay-reader.mjs';
import {localEditor} from './news-local-ai.mjs';

const fail=()=>{throw Object.assign(Error('Invalid studio request'),{code:'22023'});};
export async function initStudio(db){
  await db.exec('alter table football.news add column if not exists moments jsonb;'+
    'create table if not exists football.studio_cuts ('+
    'id uuid primary key,cup text,game bigint,score jsonb,clip bytea,poster text,created timestamptz default now());'+
    'revoke all on football.studio_cuts from public,anon,authenticated');
}

// ตรวจซ้ำภายในธุรกรรมเดียวกับการบันทึกข่าว
export async function attachCuts(tx,id,cmd){
  const moments=cmd.moments??[];
  await tx.exec('reset role');
  if(cmd.moments===undefined){
    const {rows}=await tx.query("select to_jsonb(n)->'moments' cuts from football.news n where id=$1",[id]);
    if(rows[0]?.cuts)fail();
    return;
  }
  if(!Array.isArray(moments)||moments.length>12||
    (moments.length&&(cmd.highlight||!cmd.game||(cmd.action==='publish'&&cmd.reviewed!==true))))fail();
  const checked=[];
  for(const m of moments){
    if(!m||typeof m.label!=='string'||!m.label.trim()||m.label.length>80||
      /https?:|youtu|www\.|[<>]/i.test(m.label)||checked.some(c=>c.id===m.id))fail();
    const {rows}=await tx.query("select c.id from football.studio_cuts c join football.news_games g using(cup,game) "+
      "where c.id=$1 and c.cup=$2 and c.game=$3 and c.score=g.result->'score'",[m.id,cmd.cup,cmd.game]);
    if(!rows.length)fail();
    checked.push({id:rows[0].id,label:m.label.trim()});
  }
  await tx.query('update football.news set moments=$2 where id=$1',[id,checked.length?JSON.stringify(checked):null]);
}

async function cut(db,file,section,goal,signal,forCover){
  const start=Math.max(section.start,goal.at-10);
  const duration=Math.min(section.end,goal.at+5)-start;
  const input=['-protocol_whitelist','file','-ss',String(start),'-i',file,'-map','0:v:0','-an','-sn','-dn',
    '-map_metadata','-1','-map_chapters','-1'];
  const mask='scale=880:496,drawbox=x=630:y=10:w=250:h=70:c=0x11100e:t=fill,'+
    "drawtext=fontfile='C\\:/Windows/Fonts/arialbd.ttf':text='SWOOSH    TV':fontsize=20:fontcolor=0xdfbf7c:x=685:y=36";
  const clip=await video([...input,'-t',String(duration),'-vf','fps=4,'+mask,'-c:v','libx264','-preset','veryfast',
    '-pix_fmt','yuv420p','-crf','24','-g','16','-movflags','frag_keyframe+empty_moov','-f','mp4','pipe:1'],signal);
  async function image(offset,filter){
    const still=await video([...input,'-ss',String(offset),'-vf',filter,'-frames:v','1','-q:v','6','-f','mjpeg','pipe:1'],signal);
    const data='data:image/jpeg;base64,'+still.toString('base64');
    if(!still.length||data.length>150000)fail();
    return data;
  }
  if(clip.length<500||clip.length>4000000)fail();
  const centre=Math.min(duration-1,goal.at+1-start);
  const poster=await image(centre,mask);
  let sheet,frames;
  if(forCover){
    const offsets=[Math.max(0,goal.at-start-2),goal.at-start,centre];
    frames=[await image(offsets[0],mask),await image(offsets[1],mask),poster];
    // ส่งให้โมเดลในเครื่องเฉพาะตัวเลือกปกที่ปิด HUD แล้ว
    sheet=await image(0,mask+',fps=4,select=\''+offsets.map(t=>'eq(n,'+Math.round(t*4)+')').join('+')+
      '\',scale=352:198,tile=1x3');
  }
  const id=randomUUID(),m=section.match;
  await db.query('insert into football.studio_cuts(id,cup,game,score,clip,poster) values($1,$2,$3,$4,$5,$6)',
    [id,m.cupId,m.matchId,JSON.stringify(m.fullTime),clip,poster]);
  return {id,poster,side:goal.side,score:goal.score,start,end:start+duration,sheet,frames};
}

async function analyse(db,file,job){
  const signal=job.controller.signal;
  const frames=await observations(file,signal,p=>{job.progress=Math.floor(p*.7);});
  const calendar=combineCalendars((await db.query('select public.ft_calendar() cups')).rows[0].cups);
  const sections=splitMatches(frames,calendar);
  const results=[];
  job.phase='draft';
  await db.exec("delete from football.studio_cuts c where created<now()-interval '1 day' and not exists "+
    "(select 1 from football.news n where n.moments @> jsonb_build_array(jsonb_build_object('id',c.id)))");
  for(const s of sections){
    signal.throwIfAborted();
    const match=s.match;
    const row={start:s.start,end:s.end,teams:s.teams.map(t=>t.replaceAll('0','O')),score:s.score,reason:s.reason};
    results.push(row);
    if(!match)continue;
    if(!match.ambiguous){
      match.ftLineup=(await db.query('select ft_id,kickoff,teams,sides from public.club_lineups where ft_id=$1',
        [match.matchId])).rows[0];
    }
    const cuts=[];
    const selected=s.goals.slice(0,12);
    const best=selected.find(g=>match.team[g.side]._id===clubId)||selected[0];
    for(const goal of selected)cuts.push(await cut(db,file,s,goal,signal,goal===best));
    const [scored,conceded]=match.team[0]._id===clubId?match.fullTime:[...match.fullTime].reverse();
    const candidate=cuts.find(c=>c.sheet);
    let choice;
    try{choice=await localEditor({scored,conceded,picture:candidate.sheet},{contactSheet:true,signal});}
    catch{signal.throwIfAborted();}
    const picture=candidate.frames[choice?.frame??2];
    const {names,...text}=draftFromMatch(match,choice,s.goals);
    const moments=cuts.map(({id,start,end,side,score,poster})=>({id,start,end,poster,
      label:(names[side]||match.team[side].name)+' · '+score.join('–')}));
    row.draft={...text,cup:match.cupId,game:match.matchId,cover:'captains',picture,moments};
    row.ai=Boolean(choice);
    row.teams=match.team.map(t=>t.name);
    job.progress=70+Math.floor(30*results.length/sections.length);
  }
  return results;
}

export function studioCommands(){
  let job;
  return async(db,input)=>{
    if(input.op==='media'){
      const {rows}=await db.query("select clip,poster from football.studio_cuts c where id=$1 and ($2 or exists "+
        "(select 1 from football.news n join football.news_games g using(cup,game) where n.published_at is not null "+
        "and n.moments @> jsonb_build_array(jsonb_build_object('id',c.id)) and c.score=g.result->'score'))",
        [input.id,input.editor===true]);
      if(!rows.length)fail();
      return {clip:'data:video/mp4;base64,'+Buffer.from(rows[0].clip).toString('base64'),poster:rows[0].poster};
    }
    if(input.op==='start'){
      if(!/^[0-9a-f]{64}$/.test(input.hash))fail();
      const dir=resolve(process.env.SWOOSH_REPLAY_DIR||'.dev-db/replays');
      let file;
      for(const ext of ['mp4','mkv','webm']){
        const path=join(dir,input.hash+'.'+ext);
        if((await lstat(path).catch(()=>null))?.isFile()){file=path;break;}
      }
      if(!file)return {phase:'waiting'};
      if(job?.controller)return {phase:'busy'};
      const current={id:randomUUID(),controller:new AbortController(),progress:0,phase:'scan'};
      job=current;
      analyse(db,file,current).then(results=>{
        current.results=results;
        current.phase='done';
      }).catch(()=>{current.phase='error';}).finally(()=>{
        current.controller=null;
        setTimeout(()=>{if(job===current)job=null;},120000).unref();
      });
      return {id:current.id,phase:'scan'};
    }
    if(!job||input.id!==job.id)fail();
    if(input.op==='cancel')job.controller?.abort();
    const {phase,progress,results}=job;
    return {phase,progress,results};
  };
}
