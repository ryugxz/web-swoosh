import CompetitionOptions from '../../components/CompetitionOptions';
import { readLineups } from '../../repositories/clubFeed';
import { reportsQuery } from '../../services/matchStats';
import { useQuery } from '@tanstack/react-query';
import { clubId, matchLink, format, fixturesQuery, hasScore } from '../../services/fixtures';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Team, Stats } from '../../components/MatchParts';
import MatchCentre, { Countdown, CountdownPreview } from './MatchCentre';
import '../../styles/matches.css';
import '../../styles/schedule.css';

function Match({ match: m, updated, featured }) {
  const played = hasScore(m);
  const scheduled = m.kickOff && Number.isFinite(Date.parse(m.kickOff));
  const clock = scheduled ? format(m.kickOff, {hour:'2-digit', minute:'2-digit'}) : 'TBC';
  const pending = !played && scheduled && Date.parse(m.kickOff) <= updated;
  const venue = m.team[0]?._id===clubId?'Home':'Away';
  return <article className="mt-row" data-featured={!!featured}>
    <Link className="mt-open" to={matchLink(m)}>
      <span className="mt-date">
        <span className="mt-venue">{venue}</span>
        {scheduled ? format(m.kickOff,{ weekday:'short', day:'numeric', month:'short', year:'numeric',hour:'2-digit',minute:'2-digit' }) : 'Date TBC'}
        <small>{m.tnm.fullName} · Matchday {m.matchDay}</small>
      </span>
      <span className="mt-pair">
        <Team team={m.team[0]} />
        <strong>{played ? <>{m.fullTime.map((n,i)=><b key={i}>{n}</b>)}<small>Full time</small></> : pending ? 'Pending' : clock}</strong>
        <Team team={m.team[1]} />
      </span>
      {featured && <Countdown start={Date.parse(m.kickOff)}/>}
      <span className="mt-label">Match Centre</span>
    </Link>
    {played && <Stats match={m} compact />}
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
  const venue=params.get('venue') || 'All venues';
  const season=params.get('season') || '';
  const current=params.get('tab') || 'all';
  function filter(key,value){
    const next=new URLSearchParams(params);
    if(key!=='month')next.delete('month');
    if(key==='season')next.delete('cup');
    if(value)next.set(key,value);
    else next.delete(key);
    setParams(next,{replace:true});
  }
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
  const visible=data.filter(m=>(!season || m.season===season) &&
    (venue==='All venues' || (m.team[0]?._id===clubId?'Home':'Away')===venue));
  const games=current==='results'?[]:visible.filter(m=>!hasScore(m));
  const featured=games.filter(m=>Date.parse(m.kickOff)>updated).slice(0,2);
  const results=current==='fixtures'?[]:visible.filter(hasScore).reverse();
  const rows=[...games,...results];
  const monthOf=m=>Number.isFinite(Date.parse(m.kickOff))
    ? format(m.kickOff,{month:'long',year:'numeric'}) : 'Date TBC';
  const months=[...new Set([...rows].sort((a,b)=>Date.parse(b.kickOff)-Date.parse(a.kickOff)).map(monthOf))];
  const month=months.includes(params.get('month'))?params.get('month'):'';
  const inMonth=m=>!month || monthOf(m)===month;
  const list=[
    ...games.filter(m=>month ? inMonth(m) : !featured.includes(m)),
    ...results.filter(inMonth).slice(0,5),
  ];
  const options=choices.filter(m=>!season || m.season===season);
  return <section className="mt mt-schedule">
    <div className="mt-content">
      <h1>Fixtures <i>&amp; Results</i></h1>
      <div className="mt-tabs">
        {['All','Fixtures','Results'].map(t=><button key={t} aria-pressed={current===t.toLowerCase()}
          onClick={()=>filter('tab',t==='All'?'':t.toLowerCase())}>{t}</button>)}
        <select aria-label="Competition" value={cup||''} onChange={e=>filter('cup',e.target.value)}>
          <option value="">All competitions</option>
          <CompetitionOptions calendar={options} cups={options.map(m=>({id:m.cupId,title:m.tnm.fullName+' · '+m.season}))}/>
        </select>
        <select aria-label="Season" value={season} onChange={e=>filter('season',e.target.value)}>
          <option value="">All seasons</option>
          {[...new Set(choices.map(m=>m.season).filter(Boolean))].map(s=><option key={s}>{s}</option>)}
        </select>
        <select aria-label="Venue" value={venue} onChange={e=>filter('venue',e.target.value)}>
          <option>All venues</option><option>Home</option><option>Away</option>
        </select>
      </div>
      {isError && <p role="alert">Matches unavailable. <button onClick={() => refetch()}>Retry</button></p>}
      {isLoading ? <p role="status">Loading matches…</p> : !rows.length && !isError &&
        <p role="status">No matches for this selection.</p>}
      {!month && !!featured.length && <>
        <h2>Next games</h2>
        <div className="mt-next">{featured.map(m=><Match key={matchLink(m)} match={m} updated={updated} featured/>)}</div>
      </>}
      {!!rows.length && <div className="mt-months">
        {['',...months].map(s=><button key={s} aria-pressed={month===s} onClick={()=>filter('month',s)}>{s||'All'}</button>)}
      </div>}
      <p className="mt-timezone">Bangkok time (UTC+7)</p>
      {list.map(m=><Match key={matchLink(m)} match={m} updated={updated}/>)}
    </div>
  </section>;
}
