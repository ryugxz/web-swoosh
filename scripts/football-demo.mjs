import { clubId } from '../src/services/fixtures.js';
import { syncFootball } from './football-data.mjs';

export function demoFT() {
  const catalogue = ['A','B','C','D'].map((_id,i)=>({
    _id,fullName:i<2?'Demo League':'Demo Cup',
    comp:{game:['EAFC26','EAFC27',null,'EAFC27'][i],status:i?'ONGOING':'FINISHED'}
  }));
  const game=(matchId,date,fullTime,home=clubId)=>({
    matchId,kickOff:date+'T14:00:00Z',team:[{_id:home},{_id:'demo-away'}],fullTime
  });
  const calendars={
    A:[game(1,'2025-12-20',[2,0]),game(2,'2026-01-20',[1,0]),game(3,'2026-01-22',[0,0])],
    B:[game(1,'2026-12-20',[0,1])],
    C:[game(4,'2099-01-01',[])],
    D:[game(5,'2099-01-01',[],'other')]
  };
  const mid={player:{_id:'demo-8'},position:'CAM'};
  const lineups=[
    {home:{xI:[{...mid,rawData:{matchRating:8,goals:2}},{player:{_id:'unknown'},rawData:{goals:3}}]}},
    {home:{xI:[mid]}},
    {home:{xI:[],sub:[mid]}}
  ];
  const sheets = {};
  for(const [id,games] of Object.entries(calendars)) games.forEach((m,i)=>{
    m._id=id+i;
    sheets[m._id]=id==='A'?lineups[i]:{home:null,away:null};
  });
  return {catalogue,calendars,lineups,read:async path=>{
    const [type,part,code]=path.split('/');
    if(type==='lineups') return sheets[part];
    return part==='fixtures'?calendars[code]:catalogue;
  }};
}

// Only use a fresh, in-memory database. Never seed the persistent database here.
export async function demoSync(db,demo) {
  await db.exec(`insert into football.identities select 'demo-8',id from public.players
    where nickname='DemoMid' on conflict do nothing`);
  const result=await syncFootball(db,{read:demo.read});
  if (result.failed.length || result.stats.failed) throw Error(JSON.stringify(result));
  return result;
}
