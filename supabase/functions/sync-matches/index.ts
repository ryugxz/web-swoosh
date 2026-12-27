import { createClient } from 'npm:@supabase/supabase-js@2';
import { archiveInput, prepareReviews } from './sync.mjs';
import { profileBatch } from './profile.mjs';
import { refreshLineups } from './lineups.mjs';

import { discover, clubFixtures } from './competitions.mjs';
const url=Deno.env.get('SUPABASE_URL')!;
const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const ftBase='https://api.ftleagues.com/api/';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers:cors});
async function get(path:string) {
  const res=await fetch(path,{signal:AbortSignal.timeout(10000)});
  if (!res.ok) throw Error('HTTP '+res.status);
  return res.json();
}
async function allowed(req:Request){
  const token=req.headers.get('x-collector-token');
  if (token) {
    const expected=Deno.env.get('EA_COLLECTOR_SHA256');
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
    const hash=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
    return expected && expected===hash ? 'collector' : null;
  }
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

async function finishCalendar(started:string,updated:number,failed:number){
  const summary={discovery:{updated,failed},checked:0};
  await db.from('club_sync').update({status:'done',finished_at:new Date().toISOString(),summary})
    .eq('started_at',started).throwOnError();
  return reply(summary);
}
Deno.serve(async req=>{
  if(req.method==='OPTIONS') return new Response('ok',{headers:cors});
  if(req.method!=='POST') return reply({},405);
  const role=await allowed(req);
  if(!role) return reply({error:'Admin required'},403);
  let edit;
  try {
    const body=role==='cron' ? '{}' : await req.text();
    if (new TextEncoder().encode(body).length>3100000) return reply({error:'Batch too large'},413);
    edit=JSON.parse(body);
    if (!edit || typeof edit!=='object' || Array.isArray(edit)) throw Error();
  } catch { return reply({error:'Invalid JSON'},400); }

  // Collectors can only archive games. They cannot edit choices, publish or run FT.
  let counts: Record<string,number>={};
  if (role==='collector' || edit.games!==undefined) {
    let input;
    try { input=archiveInput(edit,role==='collector'); }
    catch { return reply({error:'Invalid batch'},400); }
    const {data,error}=await db.rpc('archive_ea_games',input);
    if(error) return reply({error:'Archive unavailable'},503);
    counts={added:data.added,duplicates:data.duplicates,rejected:data.rejected,archived:data.archived};
    if(role==='collector') return reply({ea:'archived',...counts});
    if(!input.games.length) return reply({error:'No friendly matches'},422);
    edit={games:true};
  }
  if (edit.ackGap===true) {
    const {error}=await db.rpc('ack_ea_gap');
    return error ? reply({error:'Update failed'},503) : reply({acknowledged:true});
  }
  const started=new Date().toISOString();
  const expires=new Date(Date.now()-120000).toISOString();
  const lock=await db.from('club_sync').update({started_at:started,status:'running'}).eq('id',1)
    .or('status.neq.running,started_at.lt.'+expires).select('id');
  const ea=edit.games?'imported':'archive';
  if(!lock.data?.length) return edit.games ? reply({ea,...counts,ftFailed:true}) : reply({error:'Sync busy'},409);
  let phase='FT fixtures';
  try {
    const catalogue=await get(ftBase+'tournaments');
    const {updates,failed}=await discover(catalogue,(path:string)=>get(ftBase+path),started);
    if(!updates.length && failed) throw Error('Calendar unavailable');
    await db.rpc('save_ft_calendar',{items:updates}).throwOnError();
    const {data:cups}=await db.rpc('ft_calendar').throwOnError();
    const fixtures=clubFixtures(cups);
    const sheets=new Map();
    let lineupSummary={updated:0,failed:0};
    try {
      const {data:prior}=await db.from('club_lineups').select('ft_id,checked_at').throwOnError();
      const {rows,failed}=await refreshLineups(fixtures.filter(m=>updates.some(u=>u.id===m.cupId)),prior, async(id:string)=>{
        const sheet=await get(ftBase+'lineups/'+id);
        sheets.set(id,sheet);
        return sheet;
      },started);
      if(rows.length) await db.from('club_lineups').upsert(rows).throwOnError();
      lineupSummary={updated:rows.length,failed};
    } catch {
      lineupSummary.failed=1;
    }
    const profile={received:0,failed:false};
    for(const item of updates){
      if(!cups.some((c:{id:string})=>c.id===item.id)) continue;
      try {
        const cup=catalogue.find((c:{_id:string})=>c._id===item.id);
        const batch=profileBatch(cup,item.fixtures,sheets,started,true);
        const {data}=await db.rpc('receive_football_ft',{batch}).throwOnError();
        profile.received+=data;
        if(data!==batch.games.length) profile.failed=true;
      } catch { profile.failed=true; }
    }
    if(!fixtures.length) return await finishCalendar(started,updates.length,failed);
    phase='archive';
    const {data:old}=await db.from('club_review').select('*').throwOnError();
    const {data:reg}=await db.from('club_registration').select('tournament,roster').throwOnError();
    const games=[];
    for(let offset=0;;offset+=100){
      const {data:page}=await db.from('club_games').select('*').order('id').range(offset,offset+99).throwOnError();
      games.push(...page);
      if(page.length<100) break;
    }
    phase='review';
    const batch=await prepareReviews({fixtures,games,old,edit,rosters:new Map(reg.map(r=>[r.tournament,r.roster])),
      detail:(id:number)=>get(ftBase+'matches/'+id)});
    phase='publish';
    const info={discovery:{updated:updates.length,failed},ea,profile,...counts,lineups:lineupSummary,checked:fixtures.length,pending:batch.filter(r=>r.fixture.issue).length,
      archived:games.length,verified:batch.filter(r=>r.selected).length};
    await db.rpc('publish_club_reports',{batch,run_at:started,info}).throwOnError();
    return reply(info);
  }catch(e){
    console.error(phase,e.code || e.name);
    await db.from('club_sync').update({status:'failed',finished_at:new Date().toISOString(),summary:{phase}}).eq('started_at',started);
    return edit.games ? reply({ea,...counts,ftFailed:true}) : reply({error:phase},502);
  }
});
