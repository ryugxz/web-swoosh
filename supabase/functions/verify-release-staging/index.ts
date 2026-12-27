import {discover,clubFixtures,clubId} from '../sync-matches/competitions.mjs';
import {prepareReviews} from '../sync-matches/sync.mjs';
// Staging-only probe. No service key, arbitrary URLs, payload logging or data writes.
import {profileBatch} from '../sync-matches/profile.mjs';
import {refreshLineups} from '../sync-matches/lineups.mjs';

const stage='https://sfchwssxxhxhaiccmxtk.supabase.co';
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
async function get(path:string){
  const res=await fetch('https://api.ftleagues.com/api/'+path,{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw new Error('upstream',{cause:res.status});
  return res.json();
}
Deno.serve(async req=>{
  if(req.method!=='POST'||Deno.env.get('SUPABASE_URL')!==stage)return reply({},403);
  const authorization=req.headers.get('authorization');
  if(!authorization?.startsWith('Bearer '))return reply({},401);
  let step='admin';
  try{
    const auth=await fetch(stage+'/rest/v1/rpc/is_admin',{method:'POST',redirect:'error',
      headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,authorization,'content-type':'application/json'},body:'{}'});
    if(!auth.ok||await auth.json()!==true)return reply({},403);
    step='catalogue';
    const catalogue=await get('tournaments');
    const now=new Date().toISOString();
    const {updates,failed}=await discover(catalogue,get,now);
    const fixtures=clubFixtures(updates);
    const sheets=new Map();
    step='lineups';
    const lineups=await refreshLineups(fixtures,[],async(id:string)=>{
      const sheet=await get('lineups/'+id);
      sheets.set(id,sheet);
      return sheet;
    },now);
    step='profiles';
    const games=updates.flatMap(item=>profileBatch(catalogue.find(c=>c._id===item.id),item.fixtures,sheets,now,true).games);
    const reviews=await prepareReviews({fixtures,games:[],detail:async()=>{throw Error('EA offline')}});
    // Independent synthetic pipeline. No upstream record is included in the response.
    step='synthetic';
    const cup={_id:'qa215',fullName:'QA 215',comp:{game:'EAFC27',status:'ONGOING'}};
    const game={_id:'abc123abc123abc123abc123',matchId:21501,team:[{_id:clubId,name:'Demo'},{_id:'qa-rival',name:'Rival'}],
      kickOff:'2026-12-15T12:00:00Z',fullTime:[1,0]};
    const demo={home:{xI:[{position:'GK',player:{_id:'qa-keeper',displayName:'DemoKeeper'},rawData:{matchRating:8,saves:3}}]}};
    const cases=[];
    for(let i=0;i<4;i++){
      const stamp='2099-01-0'+(i+1)+'T00:00:00Z';
      const m={...game,fullTime:i===3?[0,0]:[1,0]};
      const {updates:batch}=await discover([cup],async p=>p.includes('standings')?[]:[m],stamp);
      const show=i===1||i===2;
      const sheets=new Map();
      const lineup=await refreshLineups([m],[],async id=>{
        if(!show)throw Error('Pending');
        sheets.set(id,demo);
        return demo;
      },stamp);
      const profile=profileBatch(cup,[m],sheets,stamp);
      const review=await prepareReviews({fixtures:[m],games:[],detail:async()=>{throw Error('EA offline')}});
      cases.push({batch,profile,review,lineup:lineup.rows});
    }
    return reply({live:{catalogue:catalogue.length,competitions:updates.length,failed,fixtures:fixtures.length,
      reviews:reviews.length,played:games.length,lineups:lineups.rows.length,lineupErrors:lineups.failed,
      rated:games.filter(g=>g.sheet?.rated).length},cases});
  }catch{return reply({step},502);}
});
