// Dev rehearsal only. No OS scheduler, real credentials or network transport.
import {mkdirSync,mkdtempSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {collect,flush,openArchive,status} from './ea-collector.mjs';
import {openDevDb} from './dev-db.mjs';
import {initSeasons,executeSeasons} from './seasons-fixture.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {initPlayerDemo,readPlayerDemo} from './player-demo.mjs';
import {demoFT} from './football-demo.mjs';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';
import {archiveInput,prepareReviews} from '../supabase/functions/sync-matches/sync.mjs';

const destination={SWOOSH_EA_ENDPOINT:'https://demo.supabase.co/functions/v1/sync-matches',SWOOSH_EA_TOKEN:'synthetic'};
const interval=15*60*1000;

export function devCollector(start,run){
  if(!Number.isSafeInteger(start)||start<=0)throw Error('Invalid start');
  if(run!==undefined && (typeof run!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(run)))throw Error('Invalid Dev run');
  const root=fileURLToPath(new URL('../node_modules/.cache/swoosh-ea-dev/',import.meta.url));
  mkdirSync(root,{recursive:true});
  const directory=run?join(root,'qa314-'+run):mkdtempSync(join(root,'run-'));
  mkdirSync(directory,{recursive:true});
  // A separate SQLite lock survives archive reopens and is released on process exit.
  const lock=new DatabaseSync(join(directory,'worker.sqlite'));
  let db;
  try{
    lock.exec('pragma busy_timeout=0; begin immediate');
    db=openArchive(directory);
    db.exec('create table if not exists dev_window(start integer primary key,ids text)');
    const prior=db.prepare('select start from dev_window').get();
    if(prior && prior.start!==start)throw Error('Dev boundary changed');
    if(!prior)db.prepare('insert into dev_window(start) values(?)').run(start);
  }catch(error){
    db?.close();
    lock.close();
    throw error;
  }
  let busy=false;
  return {
    async tick(at,window,receive){
      if(busy)throw Error('Already collecting');
      if(typeof receive!=='function'||Date.parse(at)<start*1000||!Number.isFinite(Date.parse(at)))throw Error('Invalid Dev tick');
      busy=true;
      try {
        const result=await collect(db,async()=>window===null?new Response(null,{status:503}):Response.json(window),at,start);
        try{
          await flush(db,destination,async(_,options)=>{
            const {gap}=db.prepare('select gap from polls where pending=1 order by seq limit 1').get();
            return receive(JSON.parse(options.body),Boolean(gap));
          });
        }catch{
          // An unacknowledged batch remains pending even after a restart.
        }
        const state=status(db);
        return {at,...result,delivered:state.queued===0,...state};
      }finally{busy=false;}
    },
    restart(){
      if(busy)throw Error('Already collecting');
      db.close();
      db=openArchive(directory);
    },
    close(){
      if(busy)throw Error('Already collecting');
      try{db.close();}finally{lock.close();}
    }
  };
}

// Simulate logon and subsequent timer ticks using an injected clock. Waking
// after a long gap triggers one poll of the current window, never a backlog
// of polls purporting to observe games while the computer was offline.
export function schedule(collector,receive){
  let due=0;
  let running=false;
  return async function wake(now,read){
    if(!Number.isSafeInteger(now)||now<=0)throw Error('Invalid clock');
    if(running||now<due)return null;
    due=now+interval;
    running=true;
    try{
      let snapshot;
      try{snapshot=await read();}catch{snapshot=null;}
      return await collector.tick(new Date(now).toISOString(),snapshot,receive);
    }finally{
      running=false;
    }
  };
}

async function service(db,fn){
  return db.transaction(async tx=>{
    await tx.exec('set local role service_role');
    return fn(tx);
  });
}

async function publish(db,ft){
  const {rows:games}=await db.query('select * from public.club_games');
  const batch=await prepareReviews({fixtures:ft,games,detail:async matchId=>({
    team:ft.find(f=>f.matchId===matchId).team.map((team,i)=>({...team,eaClubId:i?22:671277}))
  })});
  await service(db,async tx=>{
    await tx.exec("update public.club_sync set status='running', started_at=now() where id=1");
    await tx.query("select public.publish_club_reports($1,now(),'{}')",[JSON.stringify(batch)]);
  });
  return batch.filter(r=>r.selected).length;
}

export async function rehearse(){
  const [first,second]=demoGames();
  const start=first.timestamp-900;
  const collector=devCollector(start);
  const db=await openDevDb('memory://');
  try{
    await initSeasons(db);
    await initPlayerDemo(db);
    await initCalendar(db);
    await db.exec(`alter role service_role bypassrls;
      update football.appearances set role='start' where tournament='ft:A' and match_id=3;
      update football.fixtures set ft_sheet='{"entries":[{"name":"Demo Eight","role":"start","person":"demo-8"}]}'
        where tournament='ft:A' and match_id in (2,3);`);
    const ft=demoFT().calendars.A.slice(1);
    const history=[];
    let duplicates=0;
    let now=start*1000;
    const receiver=async payload=>{
      const input=archiveInput(payload,true,new Date(now));
      const {rows:[{ack}]}=await service(db,tx=>tx.query('select public.archive_ea_games($1,$2,$3,$4,$5) ack',
        [JSON.stringify(input.games),input.rejected_count,input.origin,input.collected_at,input.failure]));
      duplicates+=ack.duplicates;
      return Response.json({ea:'archived',...ack});
    };
    let transport=receiver;
    const wake=schedule(collector,payload=>transport(payload));
    const tick=async (n,window,send=receiver)=>{
      now=start*1000+n*interval;
      transport=send;
      const row=await wake(now,()=>window);
      if(row)history.push(row);
    };
    const old={...first,matchId:'31000',timestamp:start-3600};
    await tick(0,[old]);
    await tick(1,[first,old],async()=>new Response(null,{status:503}));
    collector.restart();
    await tick(2,[first,old],async payload=>{
      await receiver(payload);
      throw Error('Lost response');
    });
    await tick(3,[first,old]);
    const waiting=await publish(db,[]);
    const matchedFirst=await publish(db,ft.slice(0,1));
    // Simulate signing back in two days later.
    await tick(193,[second,first,{...first,matchId:'31104',clubs:{...first.clubs,22:{score:0,matchType:1}}}]);
    await tick(194,null);
    await tick(195,[second,first]);
    const matched=await publish(db,ft);
    const rows=await executeSeasons(db,{action:'eaPlayers',input:{}});
    const player=rows.find(row=>row.automatic)?.player;
    const games=player?(await readPlayerDemo(db,player)).games.filter(g=>g.tournament==='ft:A'&&g.source==='EA'):[];
    return {history,duplicates,waiting,matchedFirst,matched,automatic:rows.filter(r=>r.automatic&&r.player===player).length,
      games:games.length,goals:games.reduce((n,g)=>n+g.goals,0)};
  }finally{collector.close();await db.close();}
}

if(import.meta.main){
  const {history,...summary}=await rehearse();
  console.table(history.map(({at,success,added,rejected,delivered,queued,archived})=>
    ({at,success,added,rejected,delivered,queued,archived})));
  console.log(summary);
  if(summary.waiting!==0||summary.matchedFirst!==1||summary.matched!==2||summary.automatic!==2||
    summary.games!==2||summary.goals!==1||history.at(-1).queued!==0)process.exitCode=1;
}
