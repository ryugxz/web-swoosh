import {probe} from './probe.mjs';
const stage='https://sfchwssxxhxhaiccmxtk.supabase.co';
const reply=(status:number,result={})=>Response.json(result,{status,headers:{'Cache-Control':'no-store'}});
let used=false;
Deno.serve(async req=>{
  if(req.method!=='POST'||Deno.env.get('SUPABASE_URL')!==stage)return reply(403);
  const authorization=req.headers.get('authorization');
  if(!authorization?.startsWith('Bearer '))return reply(401);
  try{
    const auth=await fetch(stage+'/rest/v1/rpc/is_admin',{method:'POST',redirect:'error',
      headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,authorization,'content-type':'application/json'},body:'{}'});
    if(!auth.ok||await auth.json()!==true)return reply(403);
    if(used)return reply(409);
    used=true;
    return reply(200,await probe());
  }catch{return reply(503);}
});
