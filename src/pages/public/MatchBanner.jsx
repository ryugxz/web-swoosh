import Countdown from '../../components/Countdown';
import { Team } from '../../components/MatchParts';
import { format, hasScore } from '../../services/fixtures';
import { matchStats } from '../../services/matchStats';
import '../../styles/match-banner.css';

function scorers(players, result) {
  const goals = players?.filter(player => Number(player.goals) > 0) ?? [];
  return goals.reduce((sum, player) => sum + Number(player.goals), 0) === result ? goals : [];
}

function GoalList({ team, players }) {
  return <div className="mb-goals">
    {players.map((p, i) => <span key={i}>
      <span className="mb-sr">{team?.name} · </span>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="#191815">
        <circle cx="12" cy="12" r="11" fill="white"/>
        <path d="M12 7l5 4-2 6H9l-2-6zM9 1h6l-3 4zM1 8l4 1-3 5zm22 0-4 1 3 5zM5 20l2-4 3 6zm14 0-2-4-3 6z"/>
        <path stroke="#191815" d="M12 4v5M3 9l6 3m12-3-6 3M7 19l3-4m7 4-3-4"/>
      </svg>
      {p.playername}{p.goals > 1 && ' ×' + p.goals}
    </span>)}
  </div>;
}

export default function MatchBanner({ match, schedule = false, children }) {
  const start = Date.parse(match.kickOff);
  const dated = Number.isFinite(start);
  const played = hasScore(match);
  const { stats } = played ? matchStats(match) : {};
  const goals = match.team.map((_, i) => played ? scorers(stats?.squads?.[i], match.fullTime[i]) : []);
  const scoring = goals.some(side => side.length);
  const goalList = i => <GoalList team={match.team[i]} players={goals[i]}/>;
  const club = i => <div className="mb-club">
    <Team team={match.team[i]} badgeOnly large/>
    <b>{match.team[i]?.name || 'TBC'}</b>
  </div>;
  return <div className="match-banner" data-schedule={schedule}>
    <div className="mb-board">
      {!schedule && goalList(0)}
      {club(0)}
      <div className="mb-info">
        <b>{match.tnm.fullName}</b>
        <div>{dated ? format(start, {day:'numeric', month:'short', year:'numeric'}) : 'Date TBC'}</div>
        <strong>{played ? match.fullTime.join(' – ') : dated ? format(start, {hour:'2-digit', minute:'2-digit'}) : 'TBC'}</strong>
        <span>{played ? 'Full time' : 'ICT'}</span>
      </div>
      {club(1)}
      {!schedule && goalList(1)}
    </div>
    {(schedule || !played) && <div className="mb-summary">
      {!played ? <Countdown key={start} start={start}/> :
        scoring ? <>{goalList(0)}{goalList(1)}</> :
        <span>{match.matchDay && match.matchDay !== 'TBC' ? 'Matchday ' + match.matchDay : match.season}</span>}
    </div>}
    {children}
  </div>;
}
