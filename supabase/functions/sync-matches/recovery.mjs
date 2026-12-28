import {clubId} from './competitions.mjs';
import {projectLineups} from './lineups.mjs';
import {projectSheet} from './profile.mjs';

const hour=3600000;
export function dueLineups(cups,progress,stamp){
  const now=Date.parse(stamp);
  const index=new Map(progress.games.map(g=>[g.cup+':'+g.id,g]));
  const queue=[];
  for(const cup of cups)for(const m of cup.fixtures){
    const record=index.get('ft:'+cup.id+':'+m.matchId);
    const time=Date.parse(m.kickOff);
    if(!record||!Number.isFinite(time)||time>now||!m.team.every(t=>t?._id)||
      !m.team.some(t=>t._id===clubId)||!/^([a-f\d]{24})$/i.test(m._id)||
      m.fullTime?.length!==2||!m.fullTime.every(Number.isInteger))continue;
    const checked=Date.parse(record.checked)||0;
    const retry=Date.parse(record.retry);
    const recent=now-time<48*hour;
    const delay=recent?hour:record.state==='rated'?30*24*hour:7*24*hour;
    if(Number.isFinite(retry)?retry>now:checked&&now-checked<delay)continue;
    const priority=recent&&!checked?0:record.state==='pending'?1:recent?2:3;
    queue.push({cup:'ft:'+cup.id,m,priority,order:checked||-time});
  }
  return queue.sort((a,b)=>a.priority-b.priority||a.order-b.order).slice(0,4);
}

export async function recoverLineups(cups,progress,stamp,read,record){
  const due=dueLineups(cups,progress,stamp);
  const results=await Promise.allSettled(due.map(async({cup,m})=>{
    const [home,away]=m.team.map(t=>t._id);
    const [hg,ag]=m.fullTime;
    const item={cup,id:m.matchId,checked:stamp,kickoff:m.kickOff,home,away,hg,ag,ambiguous:m.ambiguous};
    try{
      const raw=await read(m._id);
      const side=home===clubId?0:1;
      const {sides}=projectLineups(m,raw,stamp);
      const squad=side?raw.away:raw.home;
      const sheet=projectSheet(squad,m.fullTime[side]);
      if(squad?.xI?.length&&!sheet?.entries.length)throw Error('Incomplete identities');
      if(sheet?.held && sides[side]){
        for(const p of [...sides[side].starters,...sides[side].subs])delete p.ftStats;
      }
      if(sheet)item.sheet=sheet;
      item.sides=sides;
    }catch{
      return record({...item,error:true});
    }
    return record(item);
  }));
  const updated=results.filter(r=>r.status==='fulfilled'&&r.value===true).length;
  return {updated,failed:due.length-updated};
}
