import { hasScore } from '../src/services/fixtures.js';

// Temporary review only. Never attach player stats to a different or revised result.
export function selectGame(match, games, override) {
  if (!hasScore(match) || match.team.length !== 2) return null;
  const ids = match.team.map(t => t?.eaClubId);
  if (!ids.every(Boolean) || !ids.some(id => String(id) === '671277')) return null;
  const candidates = games.filter(g => ids.every(id => g.clubs[id]))
    .map(g => ({ g, delta: Math.abs(g.timestamp * 1000 - Date.parse(match.kickOff)) }))
    .filter(({g, delta}) => delta <= 90 * 60000 &&
      ids.every((id,i) => String(g.clubs[id].score) === String(match.fullTime[i])))
    .sort((a,b) => a.delta - b.delta);
  const game = override ? games.find(g => g.matchId === override && ids.every(id => g.clubs[id]))
    : candidates[0]?.delta !== candidates[1]?.delta ? candidates[0]?.g : undefined;
  return game;
}

export function previewPlayers(...args) {
  const game = selectGame(...args);
  return Object.values(game?.players?.[671277] ?? {});
}

