import { cleanGame } from '../supabase/functions/sync-matches/logic.mjs';

// Mirror public EA match fields only. No account IDs, arbitrary club queries or credentials.
const endpoint='https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10';
export default async function handler(req,res) {
  if(req.method!=='GET') return res.status(405).end();
  try {
    const response=await fetch(endpoint,{signal:AbortSignal.timeout(8000)});
    if(!response.ok) return res.status(502).json({upstream:response.status});
    const rows=await response.json();
    const games=rows.map(cleanGame).filter(Boolean);
    res.setHeader('Cache-Control','public, s-maxage=120');
    return res.status(200).json(games);
  } catch {
    return res.status(502).json({error:'EA unavailable'});
  }
}
