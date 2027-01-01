import { useState } from 'react';
import PlayerPortrait from '../../components/ui/PlayerPortrait';
import { useSquad } from '../../hooks/queries/usePlayerQueries';
import { Team } from '../../components/MatchParts';
import { clubId, hasScore } from '../../services/fixtures';
import { ordered } from '../../services/matchStats';
import { numeric } from '../../services/lineups.mjs';

function ranks(lineup) {
  if (!lineup?.formation || lineup.starters.length !== 11) return [];
  const parts = lineup.formation.split('(')[0].trim().split(/[- ]+/).map(Number);
  if (parts.some(n => n < 1 || n > 6) || parts.reduce((a,b) => a+b, 0) !== 10) return [];
  const keeper = lineup.starters.find(p => p.pos === 'GK');
  if (!keeper) return [];
  const outfield = lineup.starters.filter(p => p !== keeper);
  return [[keeper], ...parts.map(n => outfield.splice(0,n))];
}

const events = {goals:'Goals', assists:'Assists', redcards:'Red cards'};

function EventIcon({kind}) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className="mp-icon">
    {kind === 'redcards' ? <rect x="5" y="2" width="14" height="20" fill="#e0392c" stroke="white"/> :
      kind === 'assists' ? <path d="M1 6l6-2 4 5 10 4 2 5H2zm2 13h4v2H3zm11 0h5v2h-5z"/> :
      <><circle cx="12" cy="12" r="11" fill="white"/>
        <path d="M12 7l5 4-2 6H9l-2-6zM9 1h6l-3 4zM1 8l4 1-3 5zm22 0-4 1 3 5zM5 20l2-4 3 6zm14 0-2-4-3 6z"/>
        <path stroke="#191815" d="M12 4v5M3 9l6 3m12-3-6 3M7 19l3-4m7 4-3-4"/>
      </>}
  </svg>;
}

function PlayerEvents({p}) {
  return <span className="mp-events" aria-hidden="true">{Object.keys(events).filter(k => p[k] > 0).map(k =>
      <span key={k} data-kind={k}><EventIcon kind={k}/>{p[k]>1 && p[k]}</span>)}</span>;
}

function PlayerMark({p, squad, own, children}) {
  const matches = own ? squad.filter(member => p.playername && member.name?.toLowerCase() === p.playername.toLowerCase()) : [];
  const portrait = matches.length === 1 && matches[0].photo_url ? matches[0] :
    p.photo ? {name:p.playername, photo_url:p.photo} : null;
  const kit = p.pos === 'GK' ? '#277f64' : own ? '#171512' : '#dce9fa';
  return <span className="mp-mark" aria-hidden="true">
    {portrait ? <PlayerPortrait player={portrait}/> :
      <svg viewBox="0 0 64 56" fill={kit}>
        <path stroke={own?'#e3bf76':'#6685a5'} d="M23 2Q32 15 41 2L55 6 63 20 51 25 49 20V54H15V20L13 25 1 20 9 6Z"/>
        <path d="M10 7L23 3Q32 17 41 3L54 7" stroke={own?'#e3bf76':'#457cb1'} strokeWidth="3" fill="none"/>
        <text x="32" y="40" textAnchor="middle" fill={kit==='#dce9fa'?'#18314b':'white'} fontSize="21" fontWeight="bold">{p.number}</text>
      </svg>}
    {children}
  </span>;
}

function status(match) {
  if (!hasScore(match)) return 'รอประกาศรายชื่อผู้เล่น';
  if (match.lineupLoading) return 'Loading lineups…';
  if (match.lineupFailed) return 'Lineup temporarily unavailable.';
  return 'Lineup unavailable for this match.';
}

export default function MatchLineups({ match, stats, lineups }) {
  const { data:squad=[] } = useSquad();
  const [selected, setSelected] = useState(null);
  const formations = match.team.map((_, i) => ranks(lineups[i]));
  const rosters = match.team.map((_, i) => lineups[i]?.starters ?? ordered(stats?.squads?.[i] ?? []));
  const hasBoard = formations.some(rows => rows.length);
  if (!rosters.some(players => players.length) && !lineups.some(side => side?.subs.length)) {
    return <p role="status">{status(match)}</p>;
  }

  function player(p, i, key, list = false) {
    const id = i + ':' + p.playername + ':' + p.number;
    const rating = numeric(p.rating);
    const text = [p.number, p.playername, p.pos, ...Object.keys(events).filter(k => p[k]>0).map(k => events[k]+' '+p[k]),
      rating !== null && 'Rating '+rating.toFixed(2)].filter(Boolean).join(' · ');
    return <button key={key} className={list?'mp-player':'mp-marker'} data-shirt={p.number}
      title={text} aria-label={text} aria-pressed={selected===id} onClick={()=>setSelected(selected===id ? null : id)}>
      <PlayerMark p={p} own={match.team[i]?._id===clubId} squad={squad}>
        {!list && <PlayerEvents p={p}/>}
      </PlayerMark>
      <span className="mp-name">{p.number!=null && <b>{p.number} </b>}{p.playername}</span>
      {list && <><PlayerEvents p={p}/><small>{p.pos}</small><strong>{rating?.toFixed(2) ?? '—'}</strong></>}
    </button>;
  }
  return <div className="mp-lineups">
    {hasBoard && <>
      <div className="mp-pair">{match.team.map((team,i) => <b key={i}>
        {team?.name || 'TBC'}{lineups[i]?.formation && ' · '+lineups[i].formation}
      </b>)}</div>
      <div className="board">
        <div className="mp-grass" aria-hidden="true"><i/></div>
        {formations.map((rows,i) => <div className="mp-half" key={i}>
          {rows.length ? rows.map((row,r) => <div className="mp-line" key={r}>
            {row.map((p,j) => player(p,i,j))}
          </div>) : <span>Formation unavailable</span>}
        </div>)}
      </div>
      <div className="mp-key">{Object.entries(events).map(([key,label])=>
        <span key={key}><EventIcon kind={key}/>{label}</span>)}</div>
    </>}
    <div className="mp-rosters">{match.team.map((team,i) => <section key={i}>
      <h3><Team team={team}/><span>{lineups[i]?.formation}</span></h3>
      {rosters[i].length ? rosters[i].map((p,j)=>player(p,i,j,true)) : <p>{status(match)}</p>}
      {!!lineups[i]?.subs.length && <><h4>Substitutes</h4>
        {lineups[i].subs.map((p,j)=>player(p,i,'sub'+j,true))}</>}
    </section>)}</div>
  </div>;
}
