import { matchLineups, selectStats } from './lineups.mjs';
import { readReports } from '../repositories/clubFeed';
import { clubId, hasScore } from './fixtures';

export const reportsQuery = {
  queryKey:['club-reports'],
  staleTime:60000, refetchInterval:60000,
  queryFn: readReports,
};

const ranks = {
  goalkeeper:0, GK:0, defender:1, LB:1, CB:1, RB:1, LCB:1, RCB:1, LWB:1, RWB:1,
  midfielder:2, DM:2, CDM:2, CM:2, CAM:2, AM:2, LM:2, RM:2, LCM:2, RCM:2,
  forward:3, LW:3, RW:3, ST:3, CF:3, LS:3, RS:3,
};

export function ordered(players) {
  return [...players].sort((a,b) => (ranks[a.pos] ?? 4) - (ranks[b.pos] ?? 4));
}

export function matchStats(match) {
  const ea=verifiedEA(match);
  const row=Object.hasOwn(match,'demoLineup') ? match.demoLineup : match.ftLineup;
  const lineups=hasScore(match) ? matchLineups(match,row,ea) : [];
  return {lineups,stats:selectStats(lineups,ea,match.team.findIndex(t=>t?._id===clubId))};
}

function verifiedEA(match) {
  const report = match.report;
  if (!hasScore(match) || report?.id !== match.matchId || Date.parse(report.kickoff) !== Date.parse(match.kickOff) ||
      report.squads?.length!==2 || !report.squads.every(Array.isArray) ||
      !match.team.every((t,i) => t?._id && t._id === report.teams?.[i] && match.fullTime[i] === report.score?.[i])) return null;
  return {...report, players:report.squads[match.team.findIndex(t=>t?._id===clubId)] ?? []};
}
