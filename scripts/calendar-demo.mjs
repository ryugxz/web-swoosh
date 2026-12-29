import {demoFT} from './football-demo.mjs';
import {clubId, discover} from '../supabase/functions/sync-matches/competitions.mjs';

export async function initCalendar(db){
  if((await db.query('select 1 from football.ft_snapshots limit 1')).rows.length)return;
  const {catalogue,calendars}=demoFT();
  const team={_id:clubId,name:'Swoosh',abb:'SWO'};
  const rival={_id:'demo-away',name:'North United',abb:'NU'};
  for(const games of Object.values(calendars))for(const m of games){
    if(m.team[0]._id===clubId)m.team=[team,rival];
  }
  catalogue.push({_id:'E',fullName:'Demo Challenge Cup',comp:{status:'ONGOING',game:'EAFC27'}});
  const next=(matchId,days)=>({matchId,kickOff:new Date(Date.now()+days*86400000).toISOString(),team:[team,rival],fullTime:[]});
  calendars.E=[next(22,2)];
  calendars.B.push(next(22,5));
  const table=[{club:team,played:4,gd:6,points:10},{club:rival,played:4,gd:3,points:8}];
  catalogue[0].comp.fullName='Demo Fusion League Season 5';
  catalogue[0].type=catalogue[1].type='LEAGUE';
  catalogue[1].comp.fullName='Demo Fusion League Season 6';
  catalogue.at(-1).comp.fullName='Demo Fusion League Season 6';
  catalogue.push({_id:'G',fullName:'Demo League',comp:{fullName:'Demo Fusion League Season 7',game:'EAFC28',status:'UPCOMING'}});
  calendars.G=[];
  const {updates,directory}=await discover(catalogue,async path=>path.includes('standings')?
    path.endsWith('=B')?table:[{club:team,played:3,gd:3,points:7},{club:rival,played:3,gd:-3,points:1}]
    :calendars[path.split('/').at(-1)],new Date().toISOString());
  await db.query('select public.save_ft_calendar($1)',[JSON.stringify(updates)]);
  await db.query('select public.sync_ft_directory($1,now())',[JSON.stringify(directory)]);
  await db.exec(`update football.fixtures set lineup_checked=now()
    where tournament='ft:A' or (tournament='ft:B' and match_id=5);
    update football.fixtures set lineup_failures=1,lineup_retry=now()+interval '1 hour'
    where tournament='ft:B' and match_id=6;`);
}
