import { hasScore } from './fixtures';

const preview = import.meta.env.DEV
  ? Object.values(import.meta.glob('../pages/public/stats*.local.json', { eager: true, import: 'default' }))[0]
  : null;

const ranks = { goalkeeper: 0, defender: 1, midfielder: 2, forward: 3 };

export function ordered(players) {
  return [...players].sort((a,b) => (ranks[a.pos] ?? 4) - (ranks[b.pos] ?? 4));
}

export function matchStats(match) {
  if (!hasScore(match) || preview?.id !== match.matchId || preview.kickoff !== match.kickOff ||
      !match.team.every((t,i) => t?._id === preview.teams[i] && match.fullTime[i] === preview.score[i])) return null;
  return preview;
}
