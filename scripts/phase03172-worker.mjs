// Preview only. No working credentials or deadline in the repository.
const expected='REPLACE_DIGEST';
const deadline=Number('REPLACE_TIME');
let used=false;
export default {
  async fetch(req){
    const deny=()=>new Response(null,{status:404});
    if(!['GET','POST'].includes(req.method)||used||!(Date.now()<deadline))return deny();
    const key=req.headers.get('x-probe')||'';
    if(key.length!==64)return deny();
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key));
    if(used||Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==expected)return deny();
    if(req.method==='GET')return Response.json({ready:true},{headers:{'Cache-Control':'no-store'}});
    used=true;
    let http=null;
    const reply=(status,count=null,valid=null)=>Response.json({http,status,count,valid},{headers:{'Cache-Control':'no-store'}});
    try{
      const res=await fetch('https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10',{
        headers:{Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(15000)
      });
      http=res.status;
      if(!res.ok)return reply('http-error');
      if(Number(res.headers.get('content-length'))>3000000)return reply('oversize');
      const rows=await res.json();
      if(!Array.isArray(rows)||rows.length>10)return reply('invalid');
      const ids=new Set(rows.filter(g=>g?.matchId&&Number(g.timestamp)>0&&g.clubs?.['671277']&&
        Object.keys(g.clubs).length===2&&Object.values(g.clubs).every(c=>String(c?.matchType)==='5')&&
        Object.keys(g.players?.['671277']||{}).length).map(g=>String(g.matchId)));
      return reply('read',rows.length,ids.size);
    }catch(e){return reply(e?.name==='TimeoutError'?'timeout':http?'invalid':'unreachable');}
  }
};
