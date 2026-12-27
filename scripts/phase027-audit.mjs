// Read public FT data in memory. Emit coverage counts only.
import {clubId,hasScore} from '../src/services/fixtures.js';
import {seasonFor,rated,count} from './football-data.mjs';
import {get,pool,valid} from './ft-read.mjs';
const catalogue=await get('tournaments');
if(!Array.isArray(catalogue)||!catalogue.length)throw Error('FT catalogue unavailable');
const differences=[];
const matches=new Map(),seasons={},ids=new Set(),names=new Map(),prior=[],other=[];
let errors=0,repeated=0,missingIds=0,duplicates=0;
await pool(catalogue,async c=>{
  if(!valid(c._id)){errors++;return;}
  const calendar=await get('tournaments/fixtures/'+c._id);
  if(!Array.isArray(calendar)){errors++;return;}
  const games=calendar.filter(m=>m.team?.length===2&&m.team.some(t=>t?._id===clubId));
  if(!games.length)return;
  const label=seasonFor(c.comp?.game)||'unassigned';
  const group=seasons[label]??={cups:0,games:0,final:0,xi:0,apps:0,ratings:0,ratingSum:0,goals:0,assists:0,goalsReported:0,assistsReported:0,checkedScores:0,goalDifferences:0};
  group.cups++;
  for(const m of games){
    const key=c._id+'/'+m.matchId;
    if(matches.has(key)){repeated++;continue;}
    matches.set(key,{m,group,label});
    group.games++;
  }
});
console.log('calendar',catalogue.length,matches.size);
await pool(matches.values(),async({m,group,label})=>{
  if(!hasScore(m))return;
  group.final++;
  if(!valid(m._id)){errors++;return;}
  const sheet=await get('lineups/'+m._id);
  if(!sheet){errors++;return;}
  const home=m.team[0]._id===clubId;
  const team=home?sheet.home:sheet.away;
  const opponent=home?sheet.away:sheet.home;
  const date=Date.parse(m.kickOff);
  for(const p of opponent?.xI??[])if(p.player?._id)other.push([p.player._id,date]);
  if(!team?.xI?.length)return;
  group.xi++;
  const seen=new Set();
  let goals=0,complete=team.xI.length===11;
  for(const p of [...team.xI,...(team.sub||[]).filter(x=>rated(x.rawData?.matchRating))]){
    const id=p.player?._id;
    if(!id){missingIds++;complete=false;continue;}
    if(seen.has(id)){duplicates++;complete=false;continue;}
    seen.add(id);ids.add(id);
    if(!names.has(id))names.set(id,new Set());
    if(p.player.displayName)names.get(id).add(p.player.displayName.trim().toLowerCase());
    prior.push([id,date]);
    group.apps++;
    const s=p.rawData??{};
    if(rated(s.matchRating)){group.ratings++;group.ratingSum+=rated(s.matchRating); }
    for(const field of ['goals','assists']){
      const n=count(s[field]);
      if(n!==null){group[field]+=n;group[field+'Reported']++;}
      if(field==='goals'){if(n==null)complete=false;else goals+=n;}
    }
  }
  if(complete){group.checkedScores++;if(goals!==m.fullTime[home?0:1]){group.goalDifferences++;differences.push({label,match:m.matchId,goals,score:m.fullTime[home?0:1]});}}
});
const earlier=new Set();
for(const [id,d] of other)if(prior.some(([who,when])=>who===id&&when>d))earlier.add(id);
for(const g of Object.values(seasons)){g.avg=g.ratings?Number((g.ratingSum/g.ratings).toFixed(2)):null;delete g.ratingSum;}
console.log(JSON.stringify({seasons,differences,identities:ids.size,renamed:[...names.values()].filter(s=>s.size>1).length,
  earlierOpponentIds:earlier.size,missingIds,duplicates,repeated,errors}));
if(errors)process.exitCode=1;
