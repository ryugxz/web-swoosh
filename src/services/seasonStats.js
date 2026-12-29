import { clubId, currentSeason, hasScore, matchLink } from './fixtures.js';

function record(rows) {
  const played = rows.length;
  let wins = 0, draws = 0, gf = 0, ga = 0, cleanSheets = 0;
  for (const game of rows) {
    wins += Number(game.gf > game.ga);
    draws += Number(game.gf === game.ga);
    gf += game.gf;
    ga += game.ga;
    cleanSheets += Number(game.ga === 0);
  }
  return {
    played, wins, draws, losses:played-wins-draws, gf, ga, gd:gf-ga, cleanSheets,
    winRate:played ? Math.round(wins*100/played) : null,
  };
}

export function seasonStats(calendar, requestedSeason, requestedCup) {
  const club = calendar.filter(m=>m.season && m.team.filter(t=>t?._id===clubId).length===1);
  const seasons = [...new Set(club.map(m=>m.season))].sort().reverse();
  const season = seasons.includes(requestedSeason)
    ? requestedSeason : currentSeason(club) || seasons[0];
  const games = club.filter(m=>m.season===season);
  const competitions = new Map(games.map(m=>[m.cupId,m]));
  const cup = competitions.has(requestedCup) ? requestedCup : '';
  const finished = new Map();
  for (const m of games) {
    if ((cup && m.cupId!==cup) || !hasScore(m) || m.matchId==null) continue;
    const side = m.team[0]?._id===clubId ? 0 : 1;
    finished.set(matchLink(m), {
      home:side===0, gf:m.fullTime[side], ga:m.fullTime[1-side], time:Date.parse(m.kickOff),
    });
  }
  const rows = [...finished.values()];
  const form = rows.filter(r=>Number.isFinite(r.time)).sort((a,b)=>a.time-b.time)
    .slice(-5).map(r=>r.gf>r.ga ? 'W' : r.gf===r.ga ? 'D' : 'L');
  return {
    seasons, season, cup, choices:[...competitions.values()], finished,
    home:record(rows.filter(r=>r.home)), away:record(rows.filter(r=>!r.home)),
    total:record(rows), form,
  };
}
