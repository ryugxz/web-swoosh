import {clubId, hasScore} from './fixtures.js';

const minute = 60000;
export function inBroadcastWindow(game, now) {
  const age = now - Date.parse(game.kickOff);
  return age >= -15*minute && age <= 90*minute && !hasScore(game) &&
    game.team.some(t=>t?._id===clubId) && !game.ambiguous;
}

const words = value => ' '+String(value??'').toLowerCase().normalize('NFKC')
  .replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()+' ';

export function findBroadcast(calendar, snapshot, now) {
  if (!Number.isFinite(snapshot?.checked) || now-snapshot.checked > 2*minute ||
      !Array.isArray(snapshot.streams)) return null;
  const near = calendar.filter(m=>inBroadcastWindow(m,now));
  const hits = [];
  for (const {id,title,started} of snapshot.streams) {
    if (!/^[\w-]{11}$/.test(id) || !(Math.abs(Date.parse(started)-now)<6*60*minute)) continue;
    const text = words(title);
    const day = text.match(/ (?:md|match ?day) *(\d+) /)?.[1];
    const candidates = near.filter(m=>!day || Number(day)===m.matchDay);
    const named = candidates.filter(m=>{
      const opponent=m.team.find(t=>t && t._id!==clubId);
      const name=words(opponent?.name);
      return name.trim().length>=2 && text.includes(name);
    });
    // Never guess a pair from kick-off alone. A bare MD is insufficient on double headers.
    const scoped = named.length ? named : day ? candidates.filter(m=>{
      const sameDay = calendar.filter(other=>other.cupId===m.cupId && other.matchDay===m.matchDay &&
        other.team.some(t=>t?._id===clubId));
      return sameDay.length===1;
    }) : [];
    if (scoped.length===1) hits.push({game:scoped[0],id});
  }
  return hits.length===1?hits[0]:null;
}
