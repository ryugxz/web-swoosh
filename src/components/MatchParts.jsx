import { useState } from 'react';
import { matchStats, ordered } from '../services/matchStats';
import { clubId } from '../services/fixtures';
import logo from '../assets/images/logo-swoosh.png';
import { statPair } from '../services/lineups.mjs';
import PlayerStats from './PlayerStats';

export function ClubBadge({ team, large=false }) {
  const [attempt, retry] = useState(0);
  const size=(large?[200,100,50]:[50])[attempt];
  if (team?._id === clubId) return <span className="fc-brand"><span><img src={logo} alt="" /></span></span>;
  if (!team?.logo || !size) return <b aria-hidden="true">{team?.abb || team?.name?.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase() || '?'}</b>;
  return <img className="mt-badge" alt="" src={`https://api.ftleagues.com/api/images/clubs/${size}x${size}_${encodeURIComponent(team.logo)}`}
    onError={()=>retry(attempt+1)}/>;
}

export function Team({ team, badgeOnly, large }) {
  return <span className="mt-team">
    {!badgeOnly && (team?.name || 'TBC')}
    <ClubBadge key={team?.logo} team={team} large={large}/>
  </span>;
}

export function Stats({ match, compact, lineup }) {
  const {stats} = matchStats(match);
  if (!stats?.players?.length) return null;
  if (!compact) return <PlayerStats key={match.matchId} players={stats.players}
    team={match.team.find(t=>t?._id===clubId)?.name} lineup={lineup}/>;
  const players = ordered(stats.players);
  const table = <div className="mt-stats" tabIndex={0}>
    <table>
      <caption>Player stats</caption>
      <thead><tr>{['Player','Position','Rating','Goals','Assists','Shots','Passes','Tackles','Saves'].map(h => <th key={h}>{h}</th>)}</tr></thead>
      <tbody>{players.map((p,i) => <tr key={i}>
        <th>{p.playername}</th><td>{p.pos}</td><td>{p.rating}</td>
        <td>{p.goals ?? "—"}</td><td>{p.assists ?? "—"}</td><td>{p.shots ?? "—"}</td>
        <td>{statPair(p,true)}</td><td>{statPair(p,false)}</td><td>{p.saves ?? "—"}</td>
      </tr>)}</tbody>
    </table>
  </div>;
  return <details className="mt-quick"><summary>Player stats</summary>{table}</details>;
}
