import {timingSafeEqual,createHash} from 'node:crypto';
import {intake} from './intake.mjs';

const url=Deno.env.get('SUPABASE_URL')!;
const staging=url==='https://sfchwssxxhxhaiccmxtk.supabase.co';
const reply=(status:number,body={})=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
Deno.serve(async req=>{
  if(req.method!=='POST')return reply(405);
  if(!staging&&url!=='https://nsdzplvxseckcempxzzi.supabase.co')return reply(403);
  const config=/^(\d{10}):([a-f0-9]{64})$/.exec(Deno.env.get('SWOOSH_0316_COLLECTOR')??'');
  const token=req.headers.get('x-collector-token');
  if(!config||!token||!timingSafeEqual(new TextEncoder().encode(config[2]),
    new TextEncoder().encode(createHash('sha256').update(token).digest('hex'))))return reply(403);
  if(Number(req.headers.get('content-length')??Infinity)>3100000)return reply(413);
  let input,missed;
  try{
    const body=await req.json();
    input=intake(body,Number(config[1]));
    missed=body.missed;
    if(staging&&input.games.some(g=>!['31102','31103'].includes(g.id)))return reply(422);
  }catch{return reply(400);}
  // Only invoke the private archive path. Never run the FT sync or publish.
  try{
    const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const post=(path:string,body:unknown,method='POST')=>fetch(url+'/rest/v1/'+path,{
      method,headers:{apikey:key,authorization:'Bearer '+key,'content-type':'application/json'},
      redirect:'error',signal:AbortSignal.timeout(10000),body:JSON.stringify(body)});
    const r=await post('rpc/archive_ea_games',input);
    if(!r.ok)return reply(503);
    const {added,duplicates,rejected}=await r.json();
    if(missed&&!(await post('club_ea_status?id=eq.1',{gap:true},'PATCH')).ok)return reply(503);
    return reply(200,{ea:'archived',added,duplicates,rejected});
  }catch{return reply(503);}
});
