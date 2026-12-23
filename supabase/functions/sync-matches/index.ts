import { createClient } from 'npm:@supabase/supabase-js@2';
import { buildReview, cleanGame, resolveDuplicates } from './logic.mjs';

const url=Deno.env.get('SUPABASE_URL')!;
const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const tournament='6adf2cea5f6fe62973e53db4';
const ftBase='https://api.ftleagues.com/api/';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
async function get(path:string) {
  const client=path.startsWith('https://proclubs.ea.com/') ? Deno.createHttpClient({http2:false}) : undefined;
  try {
  const res=await fetch(path,{client,signal:AbortSignal.timeout(10000)});
  if (!res.ok) throw Error('HTTP '+res.status);
  const body=await res.text();
  if (!body.trim()) throw Error('Empty body');
  return JSON.parse(body);
  }finally{client?.close()}
}
async function allowed(req:Request){
  const secret=req.headers.get('x-sync-token');
  if(secret){
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret));
    const key=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
    const {data}=await db.from('club_scheduler').select('token_hash').eq('token_hash',key).maybeSingle();
    return data ? 'cron' : null;
  }
  const auth=req.headers.get('authorization');
  if(!auth?.startsWith('Bearer ')) return null;
  const user=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}}});
  const {data}=await user.rpc('is_admin');
  return data===true ? 'admin' : null;
}

Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
  if(req.method!=='POST') return reply({},405);
  const role=await allowed(req);
  if(!role) return reply({error:'Admin required'},403);
  const edit=role==='admin' ? await req.json().catch(()=>({})) : {};
  const started=new Date().toISOString();
  const expires=new Date(Date.now()-120000).toISOString();
  const lock=await db.from('club_sync').update({started_at:started,status:'running'}).eq('id',1)
    .or('status.neq.running,started_at.lt.'+expires).select('id');
  if(!lock.data?.length) return reply({error:'Sync busy'},409);
  let phase='EA';
  try {
    let ea='ok';
    try{
      const response=edit?.games ?? await get('https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10');
      if(!Array.isArray(response)||response.length>10) throw Error('Invalid data');
      const clean=response.map(cleanGame).filter(Boolean);
      if(edit?.games && !clean.length) throw Error('Invalid data');
      if(edit?.games) ea='imported';
      if(clean.length) await db.from('club_games').upsert(clean,{ignoreDuplicates:true}).throwOnError();
      else ea='empty';
    }catch(e){if(edit?.games) throw e; ea=/^(HTTP [0-9]+|Empty body)$/.test(e.message) ? e.message : e.name;console.error('EA',e.name,e.message?.slice(-210))}
    phase='FT fixtures';
    const calendar=await get(ftBase+'tournaments/fixtures/'+tournament);
    const fixtures=calendar.filter(m=>m.team?.some(t=>t?._id==='6609798d55398026bf3eac3b'));
    if(!fixtures.length) throw Error('Empty fixtures');
    phase='archive';
    const {data:old}=await db.from('club_review').select('*').throwOnError();
    const {data:reg}=await db.from('club_registration').select('roster').eq('tournament',tournament).maybeSingle().throwOnError();
    const {data:games}=await db.from('club_games').select('*').order('kickoff',{ascending:false}).limit(1000).throwOnError();
    const batch=[];
    let pending=0,changed=false;
    for(const fixture of fixtures){
      const prior=old.find(o=>o.ft_id===fixture.matchId);
      const relevant=games.filter(g=>Math.abs(Date.parse(g.kickoff)-Date.parse(fixture.kickOff))<=5400000);
      if(!relevant.length) continue;
      let ids=prior?.fixture?.ids;
      if(!ids || !fixture.team.every((t,i)=>t?._id===ids[i]?.club)){
        try{
          const detail=await get(ftBase+'matches/'+fixture.matchId);
          if(!detail.team.every((t,i)=>t.eaClubId && t._id===fixture.team[i]?._id)) throw Error('Team missing');
          ids=detail.team.map(t=>({club:t._id,ea:t.eaClubId}));
        }catch{pending++;continue}
      }
      fixture.team.forEach((t,i)=>t.eaClubId=ids[i].ea);
      let choice=prior?.choice ?? null;
      const editing=edit?.ft_id===fixture.matchId;
      if(editing) choice=edit.choice || null;
      const row=buildReview(fixture,relevant,choice,reg?.roster);
      if(editing){
        if(choice && choice!=='hold' && !row.selected) throw Error('Invalid selection');
        changed=true;
      }
      row.fixture.ids=ids;
      batch.push(row);
    }
    if(edit?.ft_id && !changed) throw Error('Fixture missing');
    phase='publish';
    resolveDuplicates(batch);
    const info={ea,checked:fixtures.length,pending,archived:games.length,verified:batch.filter(r=>r.selected).length};
    await db.rpc('publish_club_reports',{batch,run_at:started,info}).throwOnError();
    return reply(info);
  }catch(e){
    console.error(phase,e.code || e.name);
    await db.from('club_sync').update({status:'failed',finished_at:new Date().toISOString(),summary:{phase}}).eq('started_at',started);
    return reply({error:phase},502);
  }
});