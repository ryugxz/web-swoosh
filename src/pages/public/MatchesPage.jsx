import CompetitionOptions from '../../components/CompetitionOptions';
import { readLineups } from '../../repositories/clubFeed';
import { reportsQuery } from '../../services/matchStats';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { clubId, matchLink, format, fixturesQuery, hasScore } from '../../services/fixtures';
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
    <Link className="mt-open" to={matchLink(m)}>
      <span className="mt-date">
        {scheduled ? format(m.kickOff,{ weekday:'short', day:'numeric', month:'short' }) : 'Date TBC'}
        <small>{m.tnm.fullName} · Matchday {m.matchDay} · {played ? "FT" : pending ? "Awaiting result" : "ICT"}</small>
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
  const lineups=useQuery({queryKey:['ft-lineups'],queryFn:readLineups,
    staleTime:60000,refetchInterval:60000,retry:1});
  const cup=params.get('cup');
  const choices=[...new Map([...all].reverse().map(m=>[m.cupId,m])).values()].sort((a,b)=>(b.season??"").localeCompare(a.season??""));
  const data = all.filter(m => (!cup||m.cupId===cup)&&m.team.some(t => t?._id === clubId))
    .map(m=>({...m,report:m.ambiguous?undefined:reports[m.matchId],reportsError,ftLineup:m.ambiguous?undefined:lineups.data?.[m.matchId],
      lineupLoading:lineups.isLoading,lineupFailed:lineups.isError}));
  const [venue,setVenue] = useState('All venues');
  const results = data.filter(hasScore).reverse();
  const fixtures = data.filter(m => !hasScore(m));
  function changeFilter(tab,competition){
    const next=new URLSearchParams();
    if(tab==='Results')next.set('tab','results');
    if(competition)next.set('cup',competition);
    setParams(next,{replace:true});
  }
  const current = params.get('tab') === 'results' ? 'Results' : 'Fixtures';
  if (import.meta.env.DEV && matchId === 'preview') return <CountdownPreview all={all}/>;
  if (matchId) {
    const found=data.filter(m=>String(m.matchId)===matchId);
    if(found.length>1)return <section className="mt fc-section"><h2>Select competition</h2>
      {found.map(m=><p key={m.cupId}><Link to={matchLink(m)}>{m.tnm.fullName} · {m.season}</Link></p>)}</section>;
    const match=found[0];
    if (match) return <MatchCentre key={matchLink(match)+hasScore(match)} match={match} all={all.filter(m=>m.cupId===match.cupId)} />;
    return <div className="mt fc-section"><Link to="/matches">← Matches</Link>
      <p role="status">{isLoading ? 'Loading match…' : isError ? 'Matches unavailable' : 'Match not found'}</p>
      {isError && <button onClick={() => refetch()}>Retry</button>}
    </div>;
  }
  const visible = (current === 'Results' ? results : fixtures).filter(m =>
    venue === 'All venues' || (m.team[0]?._id === clubId ? 'Home' : 'Away') === venue);
  const groups = Object.groupBy(visible, m => m.kickOff && Number.isFinite(Date.parse(m.kickOff))
    ? format(m.kickOff,{month:'long', year:'numeric'}) : 'Date to be confirmed');
  return <section className="mt">
    <header>
      <span className="fc-kicker">First team</span>
      <h1>Fixtures <i>&amp; Results</i></h1>
      <p>{cup&&data[0]&&data[0].tnm.fullName+' · '}Bangkok time (UTC+7)</p>
    </header>
    <div className="mt-content">
      <div className="mt-tabs">
        {['Fixtures','Results'].map(t => <button key={t} aria-pressed={current===t} onClick={() => changeFilter(t,cup)}>{t}</button>)}
        <select aria-label="Competition" value={cup||''} onChange={e=>changeFilter(current,e.target.value)}>
          <option value="">All competitions</option>
          <CompetitionOptions calendar={choices} cups={choices.map(m=>({id:m.cupId,title:m.tnm.fullName+' · '+m.season}))}/>
        </select>
        <select aria-label="Venue" value={venue} onChange={e => setVenue(e.target.value)}>
          <option>All venues</option><option>Home</option><option>Away</option>
        </select>
      </div>
      {isError && <p role="alert">Matches unavailable. <button onClick={() => refetch()}>Retry</button></p>}
      {isLoading ? <p role="status">Loading matches…</p> : !visible.length && !isError &&
        <p role="status">No {current.toLowerCase()} {venue === 'All venues' ? 'announced yet' : 'for this venue'}.</p>}
      {Object.entries(groups).map(([month, rows]) => <section key={month}>
        <h2>{month}</h2>
        {rows.map(m => <Match key={matchLink(m)} match={m} updated={updated} />)}
      </section>)}
    </div>
  </section>;
}
