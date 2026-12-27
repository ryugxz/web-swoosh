// Staging-only probe. No service key, arbitrary URLs, payload logging or data writes.
import {profileBatch} from '../sync-matches/profile.mjs';
import {refreshLineups} from '../sync-matches/lineups.mjs';

const stage='https://sfchwssxxhxhaiccmxtk.supabase.co';
const tournament='6adf2cea5f6fe62973e53db4';
const club='6609798d55398026bf3eac3b';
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
    const cup=catalogue.find((c:{_id:string})=>c._id===tournament);
    if(!cup)return reply({step,found:false},422);
    step='calendar';
    const calendar=await get('tournaments/fixtures/'+tournament);
    const fixtures=calendar.filter((m:{team?:{_id:string}[]})=>m.team?.some(t=>t?._id===club));
    const sheets=new Map();
    const now=new Date().toISOString();
    step='lineups';
    const {rows,failed}=await refreshLineups(fixtures,[],async(id:string)=>{
      const data=await get('lineups/'+id);
      sheets.set(id,data);
      return data;
    },now);
    step='projection';
    // Inspect the remaining current-season sheets once, in bounded pairs.
    const pending=fixtures.filter((m:{_id:string})=>/^[a-f0-9]{24}$/i.test(m._id)&&!sheets.has(m._id)).slice(0,20);
    let unavailable=0;
    for(let i=0;i<pending.length;i+=2){
      await Promise.all(pending.slice(i,i+2).map(async(m:{_id:string})=>{
        try{sheets.set(m._id,await get('lineups/'+m._id));}
        catch{unavailable++;}
      }));
    }
    let rawRatings=0,withXI=0,rawStats=0;
    for(const m of fixtures){
      const side=sheets.get(m._id)?.[m.team[0]._id===club?'home':'away'];
      if(side?.xI?.length)withXI++;
      for(const p of [...(side?.xI??[]),...(side?.sub??[])]){
        if(p?.rawData&&Object.keys(p.rawData).length)rawStats++;
        if(Number(p?.rawData?.matchRating)>0)rawRatings++;
      }
    }
    const batch=profileBatch(cup,fixtures,sheets,now);
    const stats={games:batch.games.length,sheets:rows.length,failed,players:0,ratings:0,held:0};
    for(const g of batch.games){
      if(g.sheet?.held)stats.held++;
      for(const p of g.sheet?.entries??[]){
        stats.players++;
        if(p.rating)stats.ratings++;
      }
    }
    return reply({season:batch.season,checked:sheets.size,unavailable,withXI,rawStats,rawRatings,fixtures:fixtures.length,...stats});
  }catch(e){
    return reply({step,status:e instanceof Error&&typeof e.cause==='number'?e.cause:null},502);
  }
});
