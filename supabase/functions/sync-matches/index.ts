import { createClient } from 'npm:@supabase/supabase-js@2';
import { archiveInput, prepareReviews } from './sync.mjs';
import { refreshLineups } from './lineups.mjs';

const url=Deno.env.get('SUPABASE_URL')!;
const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
const tournament='6adf2cea5f6fe62973e53db4';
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
    const calendar=await get(ftBase+'tournaments/fixtures/'+tournament);
    const fixtures=calendar.filter(m=>m.team?.some(t=>t?._id==='6609798d55398026bf3eac3b'));
    if(!fixtures.length) throw Error('Empty fixtures');
    phase='archive';
    const {data:old}=await db.from('club_review').select('*').throwOnError();
    const {data:reg}=await db.from('club_registration').select('roster').eq('tournament',tournament).maybeSingle().throwOnError();
    const games=[];
    for(let offset=0;;offset+=100){
      const {data:page}=await db.from('club_games').select('*').order('id').range(offset,offset+99).throwOnError();
      games.push(...page);
      if(page.length<100) break;
    }
    phase='review';
    const batch=await prepareReviews({fixtures,games,old,edit,registration:reg?.roster,
      detail:(id:number)=>get(ftBase+'matches/'+id)});
    let lineupSummary={updated:0,failed:0};
    try {
      const {data:prior}=await db.from('club_lineups').select('ft_id,checked_at').throwOnError();
      const {rows,failed}=await refreshLineups(fixtures,prior, (id:string)=>get(ftBase+'lineups/'+id),started);
      if(rows.length) await db.from('club_lineups').upsert(rows).throwOnError();
      lineupSummary={updated:rows.length,failed};
    } catch {
      lineupSummary.failed=1;
    }
    phase='publish';
    const info={ea,...counts,lineups:lineupSummary,checked:fixtures.length,pending:batch.filter(r=>r.fixture.issue).length,
      archived:games.length,verified:batch.filter(r=>r.selected).length};
    await db.rpc('publish_club_reports',{batch,run_at:started,info}).throwOnError();
    return reply(info);
  }catch(e){
    console.error(phase,e.code || e.name);
    await db.from('club_sync').update({status:'failed',finished_at:new Date().toISOString(),summary:{phase}}).eq('started_at',started);
    return edit.games ? reply({ea,...counts,ftFailed:true}) : reply({error:phase},502);
  }
});
