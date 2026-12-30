/* global process */
const channelId = 'UCzaO3rKBtkJ3W72_5yZmETA';
const videoId = /^[A-Za-z0-9_-]{11}$/;
let cached, pending;

async function youtube(method, params, key) {
  const url = new URL('https://www.googleapis.com/youtube/v3/' + method);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: {'X-Goog-Api-Key': key},
    redirect: 'error',
    signal: AbortSignal.timeout(5000)
  });
  if (!response.ok) throw Error('Broadcast check unavailable');
  const {items} = await response.json();
  if (!Array.isArray(items)) throw Error('Invalid broadcast response');
  return items;
}

// Only the official public channel can supply IDs. Never accept a URL or ID from a viewer.
async function discover(key) {
  const recent = cached?.ids?.length && cached.discovered > Date.now() - 600000;
  const ids = recent ? cached.ids : (await youtube('search', {
    part:'id',channelId,type:'video',eventType:'live',maxResults:5,fields:'items(id/videoId)'
  },key)).map(item=>item.id?.videoId).filter(id=>videoId.test(id));
  const discovered = recent ? cached.discovered : Date.now();
  const videos = ids.length ? await youtube('videos',{
    part:'snippet,status,liveStreamingDetails',id:ids.join(','),
    fields:'items(id,snippet(channelId,title,liveBroadcastContent),status(embeddable,privacyStatus),liveStreamingDetails(actualStartTime,actualEndTime))'
  },key) : [];
  const streams = videos.filter(v=>ids.includes(v.id) && v.snippet?.channelId===channelId &&
    v.status?.privacyStatus==='public' && v.status.embeddable===true &&
    v.snippet.liveBroadcastContent==='live' && typeof v.snippet.title==='string' &&
    Number.isFinite(Date.parse(v.liveStreamingDetails?.actualStartTime)) && !v.liveStreamingDetails.actualEndTime)
    .map(v=>({id:v.id,title:v.snippet.title,started:v.liveStreamingDetails.actualStartTime}));
  const checked = Date.now();
  return {ids:streams.map(v=>v.id),discovered,expires:checked+(streams.length?30000:120000),
    body:{streams,checked}};
}

export default async function live(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method!=='GET' || req.url.includes('?')) return res.status(400).json({streams:[]});
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return res.status(503).json({streams:[]});
  if (!cached || cached.expires<=Date.now()) {
    pending ??= discover(key).catch(()=>({expires:Date.now()+30000,error:true}))
      .finally(()=>{pending=undefined;});
    cached = await pending;
  }
  const ttl = Math.max(1,Math.floor((cached.expires-Date.now())/1000));
  res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage='+ttl);
  return cached.error ? res.status(503).json({streams:[]}) : res.status(200).json(cached.body);
}
