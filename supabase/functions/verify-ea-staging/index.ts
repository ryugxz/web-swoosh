import {archiveInput} from '../sync-matches/sync.mjs';
import {buildReview,cleanGame} from '../sync-matches/logic.mjs';
import {demoGames} from './demo.mjs';

const stage='https://sfchwssxxhxhaiccmxtk.supabase.co';
const reply=(status:number,result={})=>Response.json(result,{status,headers:{'Cache-Control':'no-store'}});
Deno.serve(async req=>{
  if(req.method!=='POST'||Deno.env.get('SUPABASE_URL')!==stage)return reply(403);
  const authorization=req.headers.get('authorization');
  if(!authorization?.startsWith('Bearer '))return reply(401);
  try {
    const auth=await fetch(stage+'/rest/v1/rpc/is_admin',{method:'POST',redirect:'error',
      headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,authorization,'content-type':'application/json'},body:'{}'});
    if(!auth.ok||await auth.json()!==true)return reply(403);
    if(Number(req.headers.get('content-length')??Infinity)>4096)return reply(413);
    const batch=archiveInput(await req.json(),true);
    const expected=demoGames().map(cleanGame);
    if(JSON.stringify(batch.games)!==JSON.stringify(expected)||batch.rejected_count||batch.failure)return reply(422);
    const [a,b]=batch.games.map(g=>g.game.clubs['671277'].players[0]);
    if(!a.identityKey||a.identityKey!==b.identityKey||a.playername===b.playername)return reply(422);
    for(const g of batch.games){
      const review=buildReview({matchId:g.id,kickOff:g.kickoff,fullTime:[g.game.clubs['671277'].score,0],
        team:[{_id:'demo',eaClubId:671277},{_id:'demo-away',eaClubId:22}]},batch.games,null);
      if(!review.report||JSON.stringify(review).includes('identityKey')||g.game.clubs['22'].players[0].identityKey)return reply(422);
    }
    return reply(200,{verified:2,renamed:true,publicReportClean:true});
  } catch {return reply(400);}
});
