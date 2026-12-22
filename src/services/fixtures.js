export const clubId = '6609798d55398026bf3eac3b';
const tournament = '6adf2cea5f6fe62973e53db4';

export function hasScore(match) {
  return Array.isArray(match.fullTime) && match.fullTime.length === 2 &&
    match.fullTime.every(n => Number.isInteger(n) && n >= 0);
}

export async function getFixtures({ signal }) {
  const response = await fetch('https://api.ftleagues.com/api/tournaments/fixtures/' + tournament, { signal });
  if (!response.ok) throw Error('FT unavailable');
  const rows = await response.json();
  return tournamentCalendar(rows);
}

export function format(date, options) {
  return new Date(date).toLocaleString('en-GB', { timeZone: 'Asia/Bangkok', ...options });
}

export async function getStandings({signal}) {
  const response = await fetch('https://api.ftleagues.com/api/tournaments/standings?tnm=' + tournament, {signal});
  if (!response.ok) throw Error('Standings unavailable');
  const rows = await response.json();
  if (!Array.isArray(rows)) throw Error('Unexpected standings');
  return rows;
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
  queryKey: ['ft', 'tournament', tournament],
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
