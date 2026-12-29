import {cleanGame} from '../sync-matches/logic.mjs';

const url='https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10';

export async function probe(request=fetch){
  let http=null;
  try{
    const res=await request(url,{headers:{Accept:'application/json'},redirect:'manual',signal:AbortSignal.timeout(15000)});
    http=res.status;
    if(!res.ok || Number(res.headers.get('content-length'))>3000000){
      await res.body?.cancel();
      const status=http>=300&&http<400?'redirect':http===429?'rate-limited':
        [401,403].includes(http)?'denied':res.ok?'invalid':'http-error';
      return {http,status};
    }
    const bytes=new Uint8Array(await res.arrayBuffer());
    if(bytes.length>3000000)return {http,status:'invalid'};
    const games=JSON.parse(new TextDecoder().decode(bytes));
    if(!Array.isArray(games)||games.length>10)return {http,status:'invalid'};
    const ids=new Set();
    for(const row of games){
      try{
        const game=cleanGame(row);
        if(game && Number(row.timestamp)>0)ids.add(game.id);
      }catch{ /* Ignore malformed entries. */ }
    }
    return {http,status:!games.length?'empty':ids.size===games.length?'ok':'partial',count:games.length,valid:ids.size};
  }catch(error){
    if(error?.name==='TimeoutError')return {http,status:'timeout'};
    if(http)return {http,status:'invalid'};
    // Only release fixed categories, never the runtime error text or response.
    const message=String(error?.message??'');
    const status=/certificate|tls handshake/i.test(message)?'tls':
      /dns|name resolution/i.test(message)?'dns':
      /connection refused|connection reset/i.test(message)?'connection':'unreachable';
    return {http,status};
  }
}
