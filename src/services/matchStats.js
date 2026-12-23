import { readReports } from '../repositories/clubFeed';
import { clubId, hasScore } from './fixtures';

export const reportsQuery = {
  queryKey:['club-reports'],
  staleTime:60000, refetchInterval:60000,
  queryFn: readReports,
};

const ranks = { goalkeeper: 0, defender: 1, midfielder: 2, forward: 3 };

export function ordered(players) {
  return [...players].sort((a,b) => (ranks[a.pos] ?? 4) - (ranks[b.pos] ?? 4));
}

export function matchStats(match) {
  const report = match.report;
  if (!hasScore(match) || report?.id !== match.matchId || Date.parse(report.kickoff) !== Date.parse(match.kickOff) ||
      report.squads?.length!==2 || !report.squads.every(Array.isArray) ||
      !match.team.every((t,i) => t?._id && t._id === report.teams?.[i] && match.fullTime[i] === report.score?.[i])) return null;
  return {...report, players:report.squads[match.team.findIndex(t=>t?._id===clubId)] ?? []};
}
