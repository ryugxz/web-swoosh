// The FT response embeds account records. Project only matchday display fields.
function performance(raw) {
  // FT percentages may be rounded. Never infer successful attempts.
  if (!Number.isFinite(raw?.matchRating) || raw.matchRating<=0 || raw.matchRating>10) return {};
  const stats={rating:raw.matchRating};
  for (const key of ['goals','assists','shots','passes','tackles','saves','redCards','passAccuracy','tackleSuccessRate']) {
    const value=raw[key];
    const percent=key==='passAccuracy' || key==='tackleSuccessRate';
    if (value>=0 && (percent ? Number.isFinite(value) && value<=100 : Number.isSafeInteger(value))) {
      stats[key==='redCards'?'redcards':key]=value;
    }
  }
  return {ftStats:stats};
}

function player(entry) {
  const name=entry?.player?.displayName;
  if (typeof name!=='string' || !name.trim()) return [];
  const shirt=entry.shirtNumber;
  return [{
    ...performance(entry.rawData),
    playername:name.trim().slice(0,80),
    number:/^\d{1,3}$/.test(String(shirt)) ? Number(shirt) : null,
    pos:typeof entry.position==='string' && /^[A-Z]{1,5}$/.test(entry.position) ? entry.position : null
  }];
}

function side(data) {
  if (data==null) return null;
  if (!Array.isArray(data.xI)) throw Error('Invalid starting lineup');
  const starters=data.xI.flatMap(player);
  const subs=Array.isArray(data.sub) ? data.sub.flatMap(player) : [];
  const name=data.formation?.name;
  if (!starters.length && !subs.length) return null;
  return {formation:typeof name==='string' && /^[0-9 -]+(?:\(\d+\))?$/.test(name) ? name : null, starters,subs};
}

export function projectLineups(match,raw,now) {
  if (!raw || typeof raw!=='object' || Array.isArray(raw) ||
      Object.keys(raw).some(k=>!['home','away'].includes(k))) throw Error('Unexpected FT lineup');
  return {ft_id:match.matchId,kickoff:match.kickOff,teams:match.team.map(t=>t._id),
    checked_at:now,sides:[raw.home,raw.away].map(data=>{
      const lineup=side(data);
      return lineup && {...lineup,score:match.fullTime};
    })};
}

// Bounded round-robin backfill. Failures must not prevent publishing verified EA reports.
export async function refreshLineups(fixtures,previous,fetchOne,now) {
  const seen=new Map(previous.map(r=>[String(r.ft_id),Date.parse(r.checked_at)]));
  const last=m=>seen.get(String(m.matchId)) || 0;
  const eligible=fixtures.filter(m=>/^[a-f0-9]{24}$/i.test(m._id) && m.team?.length===2 &&
    m.team.every(t=>t?._id) && Number.isFinite(Date.parse(m.kickOff)) && m.fullTime?.length===2)
    .sort((a,b)=>Date.parse(b.kickOff)-Date.parse(a.kickOff));
  // Reserve one slot for the latest result and rotate one even if older calls keep failing.
  const due=eligible.slice(0,1);
  const older=eligible.slice(1);
  if (older.length>3) due.push(...older.splice(Math.floor(Date.parse(now)/900000)%older.length,1));
  due.push(...older.sort((a,b)=>last(a)-last(b)).slice(0,4-due.length));
  const results=await Promise.allSettled(due.map(async m=>projectLineups(m,await fetchOne(m._id),now)));
  return {rows:results.filter(r=>r.status==='fulfilled').map(r=>r.value),
    failed:results.filter(r=>r.status==='rejected').length};
}
