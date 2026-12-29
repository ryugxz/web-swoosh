import {archiveInput} from '../sync-matches/sync.mjs';
import {cleanGame} from '../sync-matches/logic.mjs';
import {demoGames} from '../verify-ea-staging/demo.mjs';

const stage='https://sfchwssxxhxhaiccmxtk.supabase.co';
const reply=(status:number,result={})=>Response.json(result,{status,headers:{'Cache-Control':'no-store'}});
const fixtures=demoGames().map(cleanGame);
Deno.serve(async req=>{
  if(req.method!=='POST'||Deno.env.get('SUPABASE_URL')!==stage)return reply(403);
  const authorization=req.headers.get('authorization');
  if(!authorization?.startsWith('Bearer '))return reply(401);
  if(Number(req.headers.get('content-length')??Infinity)>4096)return reply(413);
  try{
    const {run,op,payload,missed=false}=await req.json();
    if(!['accept','cleanup','status'].includes(op)||typeof missed!=='boolean'||
      typeof run!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(run))return reply(400);
    const ids:number[]=[];
    if(op==='accept'){
      const batch=archiveInput(payload,true);
      if(batch.failure||batch.rejected_count||batch.games.length>2)return reply(422);
      for(const game of batch.games){
        if(!fixtures.some(f=>JSON.stringify(f)===JSON.stringify(game))||ids.includes(Number(game.id)))return reply(422);
        ids.push(Number(game.id));
      }
    }
    // The RPC verifies is_admin() and scopes all data to auth.uid() and this run.
    const response=await fetch(stage+'/rest/v1/rpc/qa314_queue',{method:'POST',redirect:'error',
      headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,authorization,'content-type':'application/json'},
      body:JSON.stringify({run,op,ids,missed}),signal:AbortSignal.timeout(10000)});
    if(!response.ok)return reply(response.status);
    return reply(200,await response.json());
  }catch{return reply(400);}
});
