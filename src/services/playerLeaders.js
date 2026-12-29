import { clubId, matchLink } from './fixtures.js';

export const leaderMetrics = { appearances:'Appearances', goals:'Goals', assists:'Assists' };

export function playerLeaders(profiles, { season, finished }) {
  const metrics = Object.keys(leaderMetrics);
  const boards = Object.fromEntries(metrics.map(key=>[key,{rows:[],matches:new Set()}]));

  for (const {player,games} of profiles) {
    const seen = new Set();
    const totals = {};
    for (const game of games) {
      if (game.season!==season || game.club_id!==clubId || game.role==='pending' ||
          !game.tournament || game.match_id==null) continue;
      const id = matchLink({cupId:game.tournament.replace(/^ft:/,''),matchId:game.match_id});
      const result = finished.get(id);
      if (!result || seen.has(id)) continue;
      const home = game.home===clubId;
      if (home===(game.away===clubId) || home!==result.home ||
          (home ? game.home_goals : game.away_goals)!==result.gf ||
          (home ? game.away_goals : game.home_goals)!==result.ga) continue;
      seen.add(id);
      for (const key of metrics) {
        const value = key==='appearances' ? 1 : game[key];
        if (!Number.isInteger(value) || value<0) continue;
        totals[key] = (totals[key] ?? 0) + value;
        boards[key].matches.add(id);
      }
    }
    for (const [key,value] of Object.entries(totals)) {
      boards[key].rows.push({player,value});
    }
  }

  for (const {rows} of Object.values(boards)) {
    rows.sort((a,b)=>b.value-a.value || a.player.name.localeCompare(b.player.name));
    rows.forEach((row,i)=>{
      row.rank = rows[i-1]?.value===row.value ? rows[i-1].rank : i+1;
    });
  }
  return boards;
}
