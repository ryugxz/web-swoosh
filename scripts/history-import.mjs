import {previewHistory,sampleHistory} from './history-preview.mjs';
import {count,rated,seasonFor} from './football-data.mjs';
import {clubId,hasScore} from '../src/services/fixtures.js';

// Trusted server input only. Never spread browser commands into a batch.
const demoBatch={id:'history',game:'EAFC25',title:'Demo League',read:demoRead,
  sides:new Map([[40,'demo-harbour']])};
function reject(code='40001'){throw Object.assign(Error('History review invalid'),{code});}

// The Dev adapter exposes only synthetic FT responses. Never accept a URL from a browser.
async function demoRead(path){
  const fixtures=sampleHistory();
  const former={...fixtures[0],_id:'demo-40',matchId:40,kickOff:'2025-01-01T12:00:00Z',
    team:[{_id:'demo-west',name:'West City'},{_id:'demo-harbour',name:'Harbour FC'}],
    fullTime:[0,1],lineup:{away:{xI:[fixtures[0].lineup.home.xI[0]]}}};
  const rows=[former,...fixtures];
  if(path==='tournaments/fixtures/history')return rows.map(m=>({...m,lineup:undefined}));
  return rows.find(m=>'lineups/'+m._id===path)?.lineup;
}

export async function loadHistory(read=demoRead,batch=demoBatch){
  const tournament='ft:'+batch.id;
  const games=new Map();
  let duplicates=0;
  for(const m of await read('tournaments/fixtures/'+batch.id)){
    if(!hasScore(m)||!Number.isSafeInteger(m.matchId)||m.matchId<1)continue;
    if(!/^[\w-]+$/.test(m._id)||m.team?.length!==2||!m.team.every(t=>t?._id)||m.team[0]._id===m.team[1]._id)reject('22023');
    const prior=games.get(m.matchId);
    if(prior){
      if(JSON.stringify(prior)!==JSON.stringify(m))reject();
      duplicates++;
    }else games.set(m.matchId,m);
  }
  const fixtures=[];
  for(const m of games.values()){
    const historyClub=batch.sides?.get(m.matchId)??clubId;
    if(!m.team.some(t=>t._id===historyClub)){
      if(batch.sides?.has(m.matchId))reject();
      continue;
    }
    fixtures.push({...m,tournament,historyClub,lineup:await read('lineups/'+m._id)});
  }
  return {fixtures,duplicates};
}

async function snapshot(tx,tournament){
  const read=async sql=>(await tx.query(sql,[tournament])).rows;
  return {
    fixtures:await read('select * from football.fixtures where tournament=$1 order by match_id'),
    apps:await read('select * from football.appearances where tournament=$1 order by match_id,player'),
    cups:await read('select * from football.tournaments where id=$1'),
  };
}

async function undo(tx,last,tournament,season){
  const {after,added,links,fixtures,newCup,newSeason}=last.current_row;
  if(!(await tx.query('select $1::jsonb=$2::jsonb ok',[JSON.stringify(await snapshot(tx,tournament)),JSON.stringify(after)])).rows[0].ok)reject();
  for(const [match,player] of added)
    await tx.query('delete from football.appearances where tournament=$1 and match_id=$2 and player=$3',[tournament,match,player]);
  for(const [person,player] of links){
    if((await tx.query('select 1 from football.appearances where person=$1',[person])).rows.length)reject();
    const deleted=await tx.query('delete from football.identities where person=$1 and player=$2 returning person',[person,player]);
    if(!deleted.rows.length)reject();
  }
  for(const match of fixtures)await tx.query('delete from football.fixtures where tournament=$1 and match_id=$2',[tournament,match]);
  if(newCup)await tx.query('delete from football.tournaments where id=$1',[tournament]);
  if(newSeason)await tx.query('delete from football.seasons where label=$1',[season]);
  await tx.query("insert into football.audit(actor,entity,action,previous) values(auth.uid(),'history','UNDO',jsonb_build_object('batch',$1::text,'tournament',$2::text))",[last.id,tournament]);
  return added.length;
}

export async function historyCommand(tx,{operation,choices={},version},batch=demoBatch){
  const {id,game,title,read}=batch;
  const tournament='ft:'+id,season=seasonFor(game);
  if(!season||!/^[-\w]+$/.test(id)||!title?.trim()||typeof read!=='function')reject('22023');
  if(!(await tx.query('select public.is_admin() ok')).rows[0].ok)reject('42501');
  await tx.exec('lock table football.identities,football.fixtures,football.appearances in share row exclusive mode');
  const last=(await tx.query("select id,action,current_row from football.audit where entity='history' and coalesce(current_row->>'tournament',previous->>'tournament','ft:history')=$1 order by id desc limit 1",[tournament])).rows[0];
  const before=await snapshot(tx,tournament);
  if(before.cups.length&&before.cups[0].season!==season)reject();
  const {fixtures,duplicates}=await loadHistory(read,batch);
  const players=(await tx.query('select id,nickname as name from public.players where is_active order by id')).rows;
  const verified=new Map((await tx.query('select person,player from football.identities order by person')).rows.map(r=>[r.person,r.player]));
  const report=previewHistory(fixtures,players,verified,choices);
  // Bind the review to the data shown, including changes outside the import log.
  const selections=report.identities.map(row=>[row.id,row.selected||null]);
  const inputs=JSON.stringify([tournament,game,title,last?.id??0,before,players,[...verified],fixtures,selections]);
  const digest=await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(inputs));
  const revision=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
  if(operation&&version!==revision)reject();
  if(operation==='undo'){
    if(last?.action!=='IMPORT')reject();
    return {removed:await undo(tx,last,tournament,season)};
  }
  const fresh=[];
  for(const m of fixtures){
    const old=before.fixtures.find(f=>Number(f.match_id)===m.matchId);
    if(!old)fresh.push(m);
    else if(old.home!==m.team[0]._id||old.away!==m.team[1]._id||old.home_goals!==m.fullTime[0]||
      old.away_goals!==m.fullTime[1]||Date.parse(old.kickoff)!==Date.parse(m.kickOff))reject();
  }
  const rows=report.identities.map(r=>({...r,matches:r.matches.size}));
  const pending=[];
  for(const item of report.entriesByMatch){
    const row=rows.find(r=>r.id===item.id);
    if(!row.player)continue;
    const exists=before.apps.find(a=>Number(a.match_id)===item.match.matchId&&a.player===row.player.id);
    if(exists){
      if(exists.person!==item.id||exists.played_home!==item.home)row.conflict=true;
    }else pending.push({...item,row});
  }
  const inserts=pending.filter(p=>!p.row.conflict);
  const state={version:revision,rows,duplicates,held:report.held,missing:report.missing,eligible:report.eligible,
    unidentified:report.unidentified,canUndo:last?.action==='IMPORT',before:before.apps.length,
    newMatches:fresh.length,appearances:inserts.length};
  if(!operation)return state;
  if(operation!=='save'||rows.some(r=>r.conflict)||(!fresh.length&&!inserts.length))reject('22023');
  const newSeason=(await tx.query('insert into football.seasons values($1,$2) on conflict do nothing returning label',[season,Number(season.slice(0,4))])).rows.length>0;
  if(!before.cups.length)await tx.query("insert into football.tournaments(id,title,game,suggested) values($1,$2,$3,$4)",[tournament,title,game,season]);
  for(const m of fresh)await tx.query(`insert into football.fixtures
    (tournament,match_id,kickoff,home,away,home_name,away_name,home_logo,away_logo,home_goals,away_goals,source)
    values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'FT')`,
    [tournament,m.matchId,m.kickOff,...m.team.map(t=>t._id),...m.team.map(t=>t.name),...m.team.map(t=>t.logo??null),...m.fullTime]);
  const links=[],added=[];
  for(const {match,entry,id,home,start,row} of inserts){
    const player=row.player.id;
    if(!verified.has(id)){
      await tx.query('insert into football.identities(person,player) values($1,$2)',[id,player]);
      verified.set(id,player);
      links.push([id,player]);
    }
    const s=entry.rawData||{};
    await tx.query(`insert into football.appearances
      (tournament,match_id,player,person,played_home,role,position,rating,goals,assists,shots,passes,completed,tackles,won,saves,red_cards)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [tournament,match.matchId,player,id,home,start?'start':'sub_on',entry.position??null,rated(s.matchRating),
        ...[s.goals,s.assists,s.shots,s.passes,s.completed,s.tackles,s.won,s.saves,s.redCards].map(count)]);
    added.push([match.matchId,player]);
  }
  const after=await snapshot(tx,tournament);
  await tx.query("insert into football.audit(actor,entity,action,current_row) values(auth.uid(),'history','IMPORT',$1::jsonb)",
    [JSON.stringify({tournament,after,added,links,newSeason,newCup:!before.cups.length,fixtures:fresh.map(m=>m.matchId)})]);
  return {added:added.length,total:after.apps.length};
}
