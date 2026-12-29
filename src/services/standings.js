import { hasScore, clubId } from './fixtures.js';

export function matchTable(match) {
  const rows=match.standings;
  if (!match.cupId || !match.season || !rows?.length || !rows.every(r=>r?.league && r.club?._id)) return null;
  const index=rows.findIndex(r=>r.club._id===clubId);
  if (index<0) return null;
  const start=Math.max(0,Math.min(index-2,rows.length-5));
  return {start,rows:rows.slice(start,start+5),final:rows[0].final &&
    ['COMPLETED','FINISHED'].includes(match.status)};
}

export function selectLeague(choices, season, cup) {
  const options = choices.filter(m => !season || m.season === season);
  if (cup) return options.find(m => m.cupId === cup);
  const tables = options.filter(m => m.standings?.length);
  return tables.find(m => m.status === 'ONGOING') ?? tables[0] ?? options[0];
}

const bangkokDay = new Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Bangkok'});
const compare = (a,b) => b.points-a.points || b.gd-a.gd || b.gf-a.gf;

// Reconstruct only the comparison column. Keep the published table in its original order.
function previousRanks(rows, records, lastDay) {
  const ranks = new Map();
  if (!lastDay || [...records.keys()].some(id=>!rows.some(r=>r.club?._id===id))) return ranks;
  const previous = [];
  for (const row of rows) {
    const id = row.club?._id;
    if (!id || row.gf == null || row.points == null || row.w*3+row.d !== Number(row.points)) return ranks;
    const before = {id, points:0, gd:0, gf:0};
    for (const game of records.get(id)?.games ?? []) {
      if (!game.day) return ranks;
      if (game.day === lastDay) continue;
      before.points += game.result === 'w' ? 3 : game.result === 'd' ? 1 : 0;
      before.gd += game.gf-game.ga;
      before.gf += game.gf;
    }
    previous.push(before);
  }
  previous.sort(compare);
  previous.forEach((row,i)=>{
    if (i && !compare(previous[i-1],row)) return;
    if (previous[i+1] && !compare(row,previous[i+1])) return;
    ranks.set(row.id,i+1);
  });
  return ranks;
}

export function standingRows(calendar, league, now = Date.now()) {
  if (!league?.standings?.length) return [];
  const records = new Map();
  const upcoming = new Map();
  let lastDay = '';
  for (const match of calendar) {
    if (match.cupId !== league.cupId) continue;
    if (!hasScore(match)) {
      const time = Date.parse(match.kickOff);
      if (!(time > now) || league.status === 'COMPLETED') continue;
      for (const [i, team] of match.team.entries()) {
        if (!team?._id || upcoming.get(team._id)?.time <= time) continue;
        upcoming.set(team._id, {time, opponent:match.team[1-i]});
      }
      continue;
    }
    const time = Date.parse(match.kickOff);
    const day = Number.isFinite(time) ? bangkokDay.format(time) : '';
    if (day > lastDay) lastDay = day;
    for (const [i, team] of match.team.entries()) {
      if (!team?._id) continue;
      const record = records.get(team._id) ?? { w:0, d:0, l:0, gf:0, ga:0, games:[] };
      const gf = match.fullTime[i], ga = match.fullTime[1-i];
      const result = gf > ga ? 'w' : gf === ga ? 'd' : 'l';
      record[result]++;
      record.gf += gf;
      record.ga += ga;
      record.games.push({time, day, result, gf, ga});
      records.set(team._id, record);
    }
  }
  const rows = league.standings.map((row, i) => {
    const entry = { ...row, rank:i+1, next:upcoming.get(row.club?._id)?.opponent };
    const record = records.get(row.club?._id) ?? { w:0, d:0, l:0, gf:0, ga:0, games:[] };
    const { games, ...details } = record;
    if (row.played == null || row.gd == null || games.length !== Number(row.played) ||
        record.gf - record.ga !== Number(row.gd)) return entry;
    const form = games.every(g => Number.isFinite(g.time))
      ? games.sort((a,b) => a.time-b.time).slice(-5).map(g => g.result) : [];
    return { ...entry, ...details, form };
  });
  const previous = previousRanks(rows,records,lastDay);
  return rows.map(row=>({...row, previousRank:previous.get(row.club?._id)}));
}
