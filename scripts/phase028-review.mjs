import {get,pool,valid} from './ft-read.mjs';
import {clubId,hasScore} from '../src/services/fixtures.js';
import {seasonFor,rated,count,goalConflict} from './football-data.mjs';
import {prepareReviews} from '../supabase/functions/sync-matches/sync.mjs';
import {cleanGame} from '../supabase/functions/sync-matches/logic.mjs';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,existsSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import process from 'node:process';

const seasons=new Map();
const fixtures=new Map(),people=new Map(),others=[],checks=[],latest=[],sheets=new Map();
const catalogue=await get('tournaments');
if(!catalogue?.length)throw Error('No FT calendar');
await pool(catalogue,async c=>{
  if(!valid(c._id))throw Error('Invalid tournament');
  const list=await get('tournaments/fixtures/'+c._id);
  if(!Array.isArray(list))throw Error('Incomplete calendar');
  for(const m of list){
    if(!hasScore(m)||!m.team?.some(t=>t?._id===clubId))continue;
    const key=c._id+'/'+m.matchId;
    if(fixtures.has(key)||!valid(m._id))throw Error('Check fixture key');
    fixtures.set(key,{m,season:seasonFor(c.comp?.game)});
  }
});
console.log('FT',fixtures.size);
await pool(fixtures.values(),async({m,season})=>{
  const sheet=await get('lineups/'+m._id);
  if(!sheet)throw Error('Lineup read failed');
  const side=m.team.findIndex(t=>t._id===clubId);
  const us=side?sheet.away:sheet.home,opp=side?sheet.home:sheet.away;
  const date=Date.parse(m.kickOff);
  const starters=us?.xI||[];
  const subs=(us?.sub||[]).filter(x=>rated(x.rawData?.matchRating));
  const entries=[...starters,...subs];
  if(!seasons.has(season))seasons.set(season,{games:0,empty:0,held:0,players:new Set()});
  const bucket=seasons.get(season);
  bucket.games++;
  if(!starters.length)bucket.empty++;
  if(goalConflict(us,m.fullTime[side]))bucket.held++;
  for(const x of entries)if(x.player?._id)bucket.players.add(x.player._id);
  if(season==='2026/27'&&!entries.some(x=>rated(x.rawData?.matchRating))){
    latest.push(m);sheets.set(m.matchId,entries);
  }
  for(const x of opp?.xI||[])if(x.player?._id)others.push({id:x.player._id,date,club:m.team[1-side].name,match:m.matchId});
  if(!starters.length) return;
  const seen=new Set();
  for(const x of entries){
    const id=x.player?._id;
    if(!id||seen.has(id))continue;
    seen.add(id);
    if(!people.has(id))people.set(id,{id,names:new Set(),dates:[],seasons:new Set()});
    const p=people.get(id);
    if(x.player.displayName)p.names.add(x.player.displayName.trim());
    if(Number.isFinite(date))p.dates.push(date);
    p.seasons.add(season);
  }
  const score=m.fullTime[side];
  if(!goalConflict(us,score))return;
  const goals=entries.reduce((a,p)=>a+count(p.rawData.goals),0);

  const detail=await get('matches/'+m.matchId);
  const same=detail?._id===m._id&&detail.team?.every((t,i)=>t._id===m.team[i]._id)&&JSON.stringify(detail.fullTime)===JSON.stringify(m.fullTime);
  const conceded=[...new Set((opp?.xI||[]).map(p=>count(p.rawData?.goalsConceded)).filter(n=>n!==null))];
  const extra=(us?.sub||[]).filter(p=>!rated(p.rawData?.matchRating)&&count(p.rawData?.goals)>0).length;
  const copies=entries.filter(p=>count(p.performance?.rawData?.goals)!=null&&count(p.performance.rawData.goals)!==count(p.rawData.goals)).length;
  checks.push({match:m.matchId,season,goals,score,same,conceded,extra,copies,et:detail?.extraTime,pen:detail?.penaltyShootout});
});
const games=new Map();
const archive=join(process.env.LOCALAPPDATA,'Swoosh','EA','archive.sqlite');
function add(raw){const g=cleanGame(raw);if(g)games.set(g.id,g);}
if(existsSync(archive)){
  const db=new DatabaseSync(archive,{readOnly:true});
  try{for(const {payload} of db.prepare('select payload from games').all())add(JSON.parse(payload));}finally{db.close();}
}
const archived=games.size;
const response=await fetch('https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10',{redirect:'error',signal:AbortSignal.timeout(12000)}).catch(()=>null);
if(response?.ok)for(const raw of await response.json())add(raw);
const batch=await prepareReviews({fixtures:latest,games:[...games.values()],detail:id=>get('matches/'+id)});
const norm=s=>s?.trim().toLowerCase()||'';
const ea=batch.filter(r=>r.selected||r.candidates.length||r.fixture.issue).map(r=>{
  const squad=r.report?.squads[r.report.teams.indexOf(clubId)]||[];
  const names=sheets.get(r.id).filter(p=>p.player?._id).map(p=>norm(p.player.displayName));
  const unique=squad.filter(p=>names.filter(n=>n===norm(p.playername)).length===1&&squad.filter(x=>norm(x.playername)===norm(p.playername)).length===1);
  return {match:r.id,matched:!!r.selected,issue:r.fixture.issue,players:squad.length,names:unique.length,ratings:squad.filter(p=>rated(p.rating)).length};
});
const file='src/pages/public/roster.local.json';
const roster=new Set(existsSync(file)?Object.keys(JSON.parse(readFileSync(file,'utf8'))[clubId]||{}).map(norm):[]);
const rows=[...people.values()].map(p=>{
  const first=Math.min(...p.dates),last=Math.max(...p.dates);
  const prior=others.filter(x=>x.id===p.id&&x.date<first);
  const between=others.filter(x=>x.id===p.id&&x.date>=first&&x.date<last);
  return {...p,first,last,prior,between,hint:[...p.names].some(n=>roster.has(norm(n)))};
}).sort((a,b)=>b.last-a.last||a.id.localeCompare(b.id));
checks.sort((a,b)=>a.match-b.match);
console.log(JSON.stringify({checks,archived,live:response?.status,total:games.size,ea,latest:latest.length,players:rows.length,roster:roster.size,hints:rows.filter(p=>p.hint).length,prior:rows.filter(p=>p.prior.length).length,between:rows.filter(p=>p.between.length&&!p.prior.length).length}));
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const day=d=>new Date(d).toLocaleDateString('en-GB',{timeZone:'Asia/Bangkok'});
const table=(headers,data)=>'<div><table><thead><tr>'+headers.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+data.map(row=>'<tr>'+row.map(s=>'<td>'+escape(s)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const clubs=list=>list.sort((a,b)=>a.date-b.date).map(x=>x.club+' #'+x.match).join(' · ')||'—';
mkdirSync('club-preview',{recursive:true});
writeFileSync('club-preview/Reconciliation.html',`<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Swoosh · 02.8</title><style>body{background:#0b0b0a;color:#f5f2eb;font:15px/1.65 Arial,Tahoma;margin:4vw}h1,h2{font:normal clamp(30px,4vw,58px) Georgia;color:#dfbf7b}h2{font-size:30px;margin-top:48px}div{overflow:auto}table{width:100%;border-collapse:collapse;text-align:left;background:#171613}td,th{padding:12px;border-bottom:1px solid #ffffff24}th,small{color:#dfbf7b;white-space:nowrap}tr:hover{background:#30291e}td:first-child{font-weight:bold}small{letter-spacing:2px}</style>
<small>SWOOSH FC　 /　 02.8</small><h1>Historical <i>review</i></h1>
<p>ตรวจจาก FT · ${day(Date.now())} · อ่านอย่างเดียว · ยังไม่ผูกบัญชีหรือแก้ผลการแข่งขัน</p>
<h2>Score review</h2>ยึดสกอร์ทีมจาก FT เสมอ คอลัมน์เสียประตูแสดงค่าที่พบฝั่งคู่แข่งโดยไม่นับซ้ำ
${table(['FT','ฤดูกาล','ผลรวมรายคน','สกอร์ทีม','รายละเอียดตรงปฏิทิน','เสียประตูฝั่งคู่แข่ง'],checks.map(c=>[c.match,c.season,c.goals,c.score,c.same?'ตรง':'ตรวจเพิ่ม',c.conceded.join(', ')||'—']))}
<h2>EA Clubs</h2>เฉพาะนัดที่พบเกมใกล้เคียงหรือรอตรวจ ชื่อเหมือนกันยังไม่ยืนยันตัวตน
${table(['FT','ทีม เวลา และสกอร์','มี Rating','ชื่อที่ตรงแบบหนึ่งต่อหนึ่ง'],ea.map(r=>[r.match,r.matched?'ตรง':'พักไว้',r.matched?r.ratings:'—',r.matched?r.names:'—']))}
<h2>Player mapping · ${rows.length}</h2>ใช้ Ctrl+F ค้นชื่อหรือรหัส FT · เทียบเฉพาะรายชื่อในเครื่อง ${roster.size} ชื่อ · วันแรกนับจากหลักฐานที่พบ ไม่ใช่วันย้ายทีม
${table(['ชื่อที่แสดงใน FT','FT Player ID','นัด','พบครั้งแรก','รายชื่อในเครื่อง','คู่แข่งก่อนนัดแรก','คู่แข่งระหว่างช่วง'],rows.map(p=>[[...p.names].join(' / '),p.id,p.dates.length,day(p.first),p.hint?'ชื่อเหมือน · รอยืนยัน':'รอตรวจ',clubs(p.prior),clubs(p.between)]))}
</html>`);

if(process.argv.includes('--identity')){
  const {identityReview}=await import('./identity-review.mjs');
  writeFileSync('club-preview/Identity.html',identityReview({rows,seasons,checks,table,day}));
}
