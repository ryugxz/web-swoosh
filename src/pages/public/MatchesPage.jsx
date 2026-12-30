import { useEffect, useRef, useState } from 'react';
import LeagueTable from './LeagueTable';
import { selectLeague } from '../../services/standings';
import CompetitionOptions from '../../components/CompetitionOptions';
import { readLineups } from '../../repositories/clubFeed';
import { reportsQuery } from '../../services/matchStats';
import { useQuery } from '@tanstack/react-query';
import { clubId, matchLink, format, fixturesQuery, hasScore } from '../../services/fixtures';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Team, Stats } from '../../components/MatchParts';
import Countdown from '../../components/Countdown';
import MatchCentre, { CountdownPreview } from './MatchCentre';
import LivePlayer from '../../components/LivePlayer';
import {useBroadcast} from '../../services/useBroadcast';
import '../../styles/matches.css';
import '../../styles/schedule.css';

function Match({ match: m, updated, featured, remember, limit, broadcast }) {
  const [watching,watch]=useState(false);
  const {search}=useLocation();
  const played = hasScore(m);
  const scheduled = m.kickOff && Number.isFinite(Date.parse(m.kickOff));
  const clock = scheduled ? format(m.kickOff, {hour:'2-digit', minute:'2-digit'}) : 'TBC';
  const pending = !played && scheduled && Date.parse(m.kickOff) <= updated;
  const venue = m.team[0]?._id===clubId?'Home':'Away';
  const Open=broadcast?'button':Link;
  return <article className={broadcast?'mt-row on-air':'mt-row'} data-featured={!!featured}>
    <Open className="mt-open" {...(broadcast?{type:'button',onClick:()=>watch(true)}:{
      to:matchLink(m),state:{schedule:search},onClick:event=>remember(event,m,limit)})}>
      <span className="mt-date">
        <span className="mt-venue">{venue}</span>
        {scheduled ? format(m.kickOff,{ weekday:'short', day:'numeric', month:'short', year:'numeric',hour:'2-digit',minute:'2-digit' }) : 'Date TBC'}
        <small>{m.tnm.fullName} · Matchday {m.matchDay}</small>
      </span>
      <span className="mt-pair">
        <Team team={m.team[0]} />
        <strong>{broadcast ? <span className="air-badge">Live</span> : played ? <>{m.fullTime.map((n,i)=><b key={i}>{n}</b>)}<small>Full time</small></> : pending ? 'Pending' : clock}</strong>
        <Team team={m.team[1]} />
      </span>
      {featured && <Countdown start={Date.parse(m.kickOff)}/>}
      {broadcast?<span className="mt-label watch">Watch Live</span>:<span className="mt-label">Match Centre</span>}
    </Open>
    {watching && broadcast && <LivePlayer broadcast={broadcast} onClose={()=>watch(false)}/>}
    {played && <Stats match={m} compact />}
  </article>;
}

const pageSize = 5;

function ResultsList({ matches, updated, onViewAll, remember, initialLimit }) {
  const [limit,setLimit] = useState(initialLimit ?? pageSize);
  const shown = matches.slice(0,limit);
  return <>
    {shown.map(m=><Match remember={remember} limit={limit} key={matchLink(m)} match={m} updated={updated}/>)}
    {matches.length > pageSize && <div className="mt-more">
      {shown.length < matches.length && (onViewAll
        ? <button onClick={onViewAll}>View all results <span aria-hidden="true">→</span></button>
        : <button onClick={()=>setLimit(n=>n+pageSize)}>Load more <span aria-hidden="true">↓</span></button>)}
      {!onViewAll && <small role="status">{shown.length} of {matches.length} matches</small>}
    </div>}
  </>;
}

export default function MatchesPage() {
  const {matchId} = useParams();
  // Both routes share this component. Keep scroll state local to this visit.
  const {search}=useLocation();
  const [saved,save]=useState(null);
  const schedule=useRef(null);
  function remember(event,m,limit) {
    if(event.button!==0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)return;
    save({search,limit,href:matchLink(m),top:event.currentTarget.getBoundingClientRect().top});
  }
  const [params,setParams] = useSearchParams();
  const standings=!matchId && params.get('tab')==='standings';
  const {data: all = [], dataUpdatedAt: updated, isLoading, isError, refetch} = useQuery(fixturesQuery);
  const broadcast=useBroadcast(matchId || standings || isError ? [] : all,updated);
  const {data:reports={},isError:reportsError} = useQuery({...reportsQuery,enabled:!standings});
  const lineups=useQuery({queryKey:['ft-lineups'],queryFn:readLineups,enabled:!standings,
    staleTime:60000,refetchInterval:60000,retry:1});
  const restore=!matchId && saved?.search===search ? saved : null;
  useEffect(()=>{
    if(!restore || isLoading)return;
    const link=Array.from(schedule.current.querySelectorAll('.mt-open')).find(a=>a.getAttribute('href')===restore.href);
    if(link){
      link.focus({preventScroll:true});
      window.scrollBy(0,link.getBoundingClientRect().top-restore.top);
    }
  },[restore,isLoading]);
  const cup=params.get('cup');
  const choices=[...new Map([...all].reverse().map(m=>[m.cupId,m])).values()].sort((a,b)=>(b.season??"").localeCompare(a.season??""));
  const data = all.filter(m => (!cup||m.cupId===cup)&&m.team.some(t => t?._id === clubId))
    .map(m=>({...m,report:m.ambiguous?undefined:reports[m.matchId],reportsError,ftLineup:m.ambiguous?undefined:lineups.data?.[m.matchId],
      lineupLoading:lineups.isLoading,lineupFailed:lineups.isError}));
  const venue=params.get('venue') || 'All venues';
  const season=params.get('season') || '';
  const current=params.get('tab') || 'all';
  function filter(key,value){
    save(null);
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
  const league=standings ? selectLeague(choices,season,cup) : null;
  const visible=data.filter(m=>(!season || m.season===season) &&
    (venue==='All venues' || (m.team[0]?._id===clubId?'Home':'Away')===venue));
  const games=current==='results'?[]:visible.filter(m=>!hasScore(m));
  const live=games.find(m=>broadcast && matchLink(m)===matchLink(broadcast.game));
  const featured=games.filter(m=>m!==live && Date.parse(m.kickOff)>updated).slice(0,2);
  const results=current==='fixtures'?[]:visible.filter(hasScore).reverse();
  const rows=[...games,...results];
  const monthOf=m=>Number.isFinite(Date.parse(m.kickOff))
    ? format(m.kickOff,{month:'long',year:'numeric'}) : 'Date TBC';
  const months=[...new Set([...rows].sort((a,b)=>Date.parse(b.kickOff)-Date.parse(a.kickOff)).map(monthOf))];
  const month=months.includes(params.get('month'))?params.get('month'):'';
  const inMonth=m=>!month || monthOf(m)===month;
  const list=games.filter(m=>m!==live && (month ? inMonth(m) : !featured.includes(m)));
  function viewAllResults(){
    save(null);
    const next=new URLSearchParams(params);
    next.set('tab','results');
    setParams(next);
    window.scrollTo(0,0);
  }
  const selectedSeason=standings ? league?.season || season : season;
  const options=choices.filter(m=>!selectedSeason || m.season===selectedSeason);
  return <section ref={schedule} className="mt mt-schedule">
    <div className="mt-content">
      <h1>{standings?'Standings':<>Fixtures <i>&amp; Results</i></>}</h1>
      <div className="mt-tabs">
        {['All','Fixtures','Results','Standings'].map(t=><button key={t} aria-pressed={current===t.toLowerCase()}
          onClick={()=>filter('tab',t==='All'?'':t.toLowerCase())}>{t}</button>)}
        <select aria-label="Competition" value={league?.cupId || cup || ''} onChange={e=>filter('cup',e.target.value)}>
          {!standings && <option value="">All competitions</option>}
          <CompetitionOptions calendar={options} cups={options.map(m=>({id:m.cupId,title:m.tnm.fullName+' · '+m.season}))}/>
        </select>
        <select aria-label="Season" value={selectedSeason} onChange={e=>filter('season',e.target.value)}>
          {!standings && <option value="">All seasons</option>}
          {[...new Set(choices.map(m=>m.season).filter(Boolean))].map(s=><option key={s}>{s}</option>)}
        </select>
        {!standings && <select aria-label="Venue" value={venue} onChange={e=>filter('venue',e.target.value)}>
          <option>All venues</option><option>Home</option><option>Away</option>
        </select>}
      </div>
      {isError && <p role="alert">Matches unavailable. <button onClick={() => refetch()}>Retry</button></p>}
      {standings ? (isLoading ? <p role="status">Loading standings…</p> :
        !isError && <LeagueTable calendar={all} league={league} updated={updated}/>) : <>
      {isLoading ? <p role="status">Loading matches…</p> : !rows.length && !isError &&
        <p role="status">No matches for this selection.</p>}
      {live && inMonth(live) && <Match key={matchLink(live)+broadcast.id} match={live} updated={updated} broadcast={broadcast}/>}
      {!month && !!featured.length && <>
        <h2>Next match</h2>
        <div className="mt-next">{featured.map(m=><Match remember={remember} key={matchLink(m)} match={m} updated={updated} featured/>)}</div>
      </>}
      {!!rows.length && <div className="mt-months">
        {['',...months].map(s=><button key={s} aria-pressed={month===s} onClick={()=>filter('month',s)}>{s||'All'}</button>)}
      </div>}
      <p className="mt-timezone">Bangkok time (UTC+7)</p>
      {list.map(m=><Match remember={remember} key={matchLink(m)} match={m} updated={updated}/>)}
      <ResultsList remember={remember} initialLimit={restore?.limit} key={params.toString()} matches={results.filter(inMonth)} updated={updated}
        onViewAll={current==='results'?undefined:viewAllResults}/>
      </>}
    </div>
  </section>;
}
