export const clubId='6609798d55398026bf3eac3b';
const member=m=>m.team.some(t=>t?._id===clubId);
const clean=t=>t?{_id:t._id,name:t.name,abb:t.abb,logo:t.logo}:null;
export function seasonOf(game){
  const end=/^(?:EAFC|FIFA)(\d{2})$/.exec(game)?.[1];
  return Number(end)>0?(1999+Number(end))+'/'+end:null;
}

// Refresh active events and rotate through the rest, including finished tournaments.
export async function discover(catalogue,read,stamp){
  if(!Array.isArray(catalogue)||!catalogue.length)throw Error('Missing catalogue');
  const valid=catalogue.filter(c=>/^[-\w]+$/.test(c?._id||'')&&c.fullName?.trim());
  if(!valid.length)throw Error('Invalid catalogue');
  const tick=Math.floor(Date.parse(stamp)/900000);
  function round(list,n){
    const start=tick*n%list.length;
    return list.slice(start).concat(list.slice(0,start)).slice(0,n);
  }
  const active=c=>['ONGOING','UPCOMING'].includes(c.comp?.status);
  const queue=[...round(valid.filter(active),8),...round(valid.filter(c=>!active(c)),3)];
  const updates=[];
  let failed=0;
  async function worker(){
    while(queue.length){
      const cup=queue.shift();
      try{
        const rows=await read('tournaments/fixtures/'+cup._id);
        const fixtures=rows.filter(m=>Array.isArray(m?.team)&&m.team.length===2&&Number.isSafeInteger(+m.matchId)&&+m.matchId>0)
          .map(m=>({_id:m._id,matchId:+m.matchId,kickOff:m.kickOff,matchDay:m.matchDay,
            team:m.team.map(clean),fullTime:m.fullTime}));
        if(!fixtures.some(member))continue;
        if(new Set(fixtures.map(m=>m.matchId)).size!==fixtures.length)throw Error('Duplicate fixture');
        for(const m of fixtures){
          if(!Number.isFinite(Date.parse(m.kickOff)))m.kickOff=null;
        }
        let standings=null;
        if(cup.comp?.status==='ONGOING'){
          try{
            const table=await read('tournaments/standings?tnm='+cup._id);
            standings=table.map(r=>({club:clean(r.club),played:r.played,gd:r.gd,points:r.points})).filter(r=>r.club?._id);
          }catch{failed++;}
        }
        updates.push({id:cup._id,title:cup.fullName,game:cup.comp?.game,status:cup.comp?.status,
          season:seasonOf(cup.comp?.game),received:stamp,fixtures,standings});
      }catch{failed++;}
    }
  }
  await Promise.all([worker(),worker(),worker()]);
  return {updates,failed};
}

export function clubFixtures(cups){
  const games=cups.flatMap(c=>c.fixtures.filter(member).map(m=>({...m,cupId:c.id})));
  const owners=new Map();
  for(const m of games)owners.set(m.matchId,(owners.get(m.matchId)||0)+1);
  return games.filter(m=>owners.get(m.matchId)===1&&!m.ambiguous);
}

export function currentSeason(cups){
  const latest=list=>list.map(c=>c.season).filter(Boolean).sort().at(-1);
  return latest(cups.filter(c=>c.status==='ONGOING'))||latest(cups.filter(c=>c.status==='FINISHED'));
}
