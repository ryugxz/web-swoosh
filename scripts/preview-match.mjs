import { writeFile } from 'node:fs/promises';
import { previewPlayers, selectGame } from './match-selection.mjs';

// Run locally with node scripts/preview-match.mjs. Only one match in the review.
async function get(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(15000)});
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response.json();
}
const ft = await get('https://api.ftleagues.com/api/matches/13219');
const games = await get('https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10');
const players = previewPlayers(ft, games);
if (!players.length) throw Error('No unique matching friendly in recent games');
const game = selectGame(ft, games);
const metrics = ['shots','passesmade','passattempts','tacklesmade','tackleattempts','saves','assists','redcards'];
const totals = ft.team.map(t => Object.fromEntries(metrics.map(k => [k,game.aggregate?.[t.eaClubId]?.[k]])));
const fields = ['playername','pos','rating','goals','assists','shots','passesmade','passattempts','tacklesmade','tackleattempts','saves'];
await writeFile('src/pages/public/stats.local.json', JSON.stringify({
  squads: ft.team.map(t => Object.values(game.players[t.eaClubId] ?? {}).map(({playername,pos,rating,goals,assists}) => ({playername,pos,rating,goals,assists}))),
  totals, id: ft.matchId, score: ft.fullTime, kickoff: ft.kickOff, teams: ft.team.map(t => t._id),
  players: players.map(p => Object.fromEntries(fields.map(key => [key,p[key]])))
}));
console.log(ft.matchId, players.length, ft.team.map(t=>t._id));
