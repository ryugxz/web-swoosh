import { clubId } from '../../supabase/functions/sync-matches/competitions.mjs';
export { clubId, currentSeason } from '../../supabase/functions/sync-matches/competitions.mjs';

export function hasScore(match) {
  return Array.isArray(match.fullTime) && match.fullTime.length === 2 &&
    match.fullTime.every(n => Number.isInteger(n) && n >= 0);
}

export async function getFixtures({ signal }) {
  const {readCalendar}=await import('../repositories/calendar.js');
  return combineCalendars(await readCalendar(signal));
}

export const matchLink=m=>'/matches/'+m.matchId+'?cup='+encodeURIComponent(m.cupId);
export function combineCalendars(cups){
  return cups.flatMap(({fixtures,id,title,season,status,standings,parent,parentId})=>
    tournamentCalendar(fixtures).map(m=>({...m,cupId:id,parent,parentId,tnm:{fullName:title},season,status,standings})))
    .sort((a,b)=>(Date.parse(a.kickOff)||Infinity)-(Date.parse(b.kickOff)||Infinity));
}

export function format(date, options) {
  return new Date(date).toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', ...options });
}

// FT's public matchday selector groups the full competition by Bangkok calendar date.
const bangkok = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'});

export function tournamentCalendar(rows) {
  const days = new Map();
  return rows.filter(m => m.team?.length === 2)
    .sort((a,b) => (Date.parse(a.kickOff) || Infinity) - (Date.parse(b.kickOff) || Infinity))
    .map(m => {
      const time = Date.parse(m.kickOff);
      const date = Number.isFinite(time) ? bangkok.format(time) : null;
      if (date && !days.has(date)) days.set(date, days.size + 1);
      return {...m, sourceMatchDay:m.matchDay, matchDay:days.get(date) ?? 'TBC'};
    });
}

export const fixturesQuery = {
  queryKey: ['ft', 'calendar'],
  queryFn: getFixtures,
  staleTime: 60000,
  refetchInterval: 60000,
  retry: 1,
};

// tournamentCalendar returns chronological fixtures, followed by undated games.
export function featuredMatch(calendar, now) {
  const games = calendar.filter(m => m.team.some(t => t?._id === clubId));
  const next = games.find(m => !hasScore(m) && Date.parse(m.kickOff) > now);
  if (next) return { match: next, label: 'Next match' };
  const undated = games.find(m => !hasScore(m) && !Number.isFinite(Date.parse(m.kickOff)));
  if (undated) return { match: undated, label: 'Next match' };
  const latest = games.findLast(m => Date.parse(m.kickOff) <= now);
  return { match: latest, label: !latest ? 'Next match' : hasScore(latest) ? 'Latest result' : 'Awaiting result' };
}

// Keep the same featured match as the calendar, with up to three neighbours per side.
export function homeMatches(calendar, now, liveGame) {
  const {match, label} = liveGame ? {match:liveGame,label:'Live'} : featuredMatch(calendar, now);
  if (!match) return {games:[], focus:-1};
  const clubGames = calendar.filter(m=>m.team.some(t=>t?._id===clubId));
  const at = clubGames.indexOf(match);
  const first = Math.max(0, Math.min(at-3, clubGames.length-7));
  return {games:clubGames.slice(first,first+7), focus:at-first, label};
}
