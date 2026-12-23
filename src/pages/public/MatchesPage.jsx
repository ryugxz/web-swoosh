import { reportsQuery } from '../../services/matchStats';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { clubId, format, fixturesQuery, hasScore } from '../../services/fixtures';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Team, Stats } from '../../components/MatchParts';
import MatchCentre, { CountdownPreview } from './MatchCentre';
import '../../styles/matches.css';

function Match({ match: m, updated }) {
  const played = hasScore(m);
  const scheduled = m.kickOff && Number.isFinite(Date.parse(m.kickOff));
  const clock = scheduled ? format(m.kickOff, {hour:'2-digit', minute:'2-digit'}) : 'TBC';
  const pending = !played && scheduled && Date.parse(m.kickOff) <= updated;
  return <article className="mt-row">
    <Link className="mt-open" to={'/matches/' + m.matchId}>
      <span className="mt-date">
        {scheduled ? format(m.kickOff,{ weekday:'short', day:'numeric', month:'short' }) : 'Date TBC'}
        <small>Matchday {m.matchDay} · {played ? "FT" : pending ? "Awaiting result" : "ICT"}</small>
      </span>
      <span className="mt-pair">
        <Team team={m.team[0]} />
        <strong>{played ? m.fullTime.join(' – ') : clock}</strong>
        <Team team={m.team[1]} />
      </span>
      <span className="mt-label">Match Centre</span>
    </Link>
    <Stats match={m} compact />
  </article>;
}

export default function MatchesPage() {
  const {matchId} = useParams();
  const [params,setParams] = useSearchParams();
  const {data: all = [], dataUpdatedAt: updated, isLoading, isError, refetch} = useQuery(fixturesQuery);
  const {data:reports={},isError:reportsError} = useQuery(reportsQuery);
  const data = all.filter(m => m.team.some(t => t?._id === clubId))
    .map(m=>({...m,report:reports[m.matchId],reportsError}));
  const [venue,setVenue] = useState('All venues');
  const results = data.filter(hasScore).reverse();
  const fixtures = data.filter(m => !hasScore(m));
  const current = params.get('tab') === 'results' ? 'Results' : 'Fixtures';
  if (import.meta.env.DEV && matchId === 'preview') return <CountdownPreview all={all}/>;
  if (matchId) {
    const match = data.find(m => String(m.matchId) === matchId);
    if (match) return <MatchCentre key={matchId + hasScore(match)} match={match} all={all} />;
    return <div className="mt fc-section"><Link to="/matches">← Matches</Link>
      <p role="status">{isLoading ? 'Loading match…' : isError ? 'FT Leagues unavailable' : 'Match not found'}</p>
      {isError && <button onClick={() => refetch()}>Retry</button>}
    </div>;
  }
  const visible = (current === 'Results' ? results : fixtures).filter(m =>
    venue === 'All venues' || (m.team[0]?._id === clubId ? 'Home' : 'Away') === venue);
  const groups = Object.groupBy(visible, m => m.kickOff && Number.isFinite(Date.parse(m.kickOff))
    ? format(m.kickOff,{month:'long', year:'numeric'}) : 'Date to be confirmed');
  return <section className="mt">
    <header>
      <span className="fc-kicker">First team &nbsp; / &nbsp; FT Leagues</span>
      <h1>Fixtures <i>&amp; Results</i></h1>
      <p>{data[0]?.tnm.fullName} {data.length > 0 && ' · '}Bangkok time (UTC+7)</p>
    </header>
    <div className="mt-content">
      <div className="mt-tabs">
        {['Fixtures','Results'].map(t => <button key={t} aria-pressed={current===t} onClick={() => setParams(t === 'Results' ? {tab:'results'} : {}, {replace:true})}>{t}</button>)}
        <select aria-label="Venue" value={venue} onChange={e => setVenue(e.target.value)}>
          <option>All venues</option><option>Home</option><option>Away</option>
        </select>
      </div>
      {isError && <p role="alert">FT Leagues unavailable. <button onClick={() => refetch()}>Retry</button></p>}
      {isLoading ? <p role="status">Loading matches…</p> : !visible.length && !isError &&
        <p role="status">No {current.toLowerCase()} {venue === 'All venues' ? 'announced yet' : 'for this venue'}.</p>}
      {Object.entries(groups).map(([month, rows]) => <section key={month}>
        <h2>{month}</h2>
        {rows.map(m => <Match key={m.matchId} match={m} updated={updated} />)}
      </section>)}
    </div>
  </section>;
}
