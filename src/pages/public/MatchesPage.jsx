import { useEffect, useRef, useState } from 'react';
import LeagueTable from './LeagueTable';
import { selectLeague } from '../../services/standings';
import CompetitionOptions from '../../components/CompetitionOptions';
import { readLineups } from '../../repositories/clubFeed';
import { reportsQuery } from '../../services/matchStats';
import { useQuery } from '@tanstack/react-query';
import { clubId, matchLink, format, featuredMatch, fixturesQuery, hasScore } from '../../services/fixtures';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { Team } from '../../components/MatchParts';
import ArrowUpRight from '../../components/ArrowUpRight';
import MatchBanner from './MatchBanner';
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
  const Open=broadcast?'button':Link;
  return <article className={broadcast?'mt-row on-air':'mt-row'} data-featured={!!featured}>
    <Open className="mt-open" {...(broadcast?{type:'button',onClick:()=>watch(true)}:{
      to:matchLink(m),state:{schedule:search},onClick:event=>remember(event,m,limit)})}>
      <span className="mt-date">
        {m.tnm.fullName} / {m.season}
        <small>{scheduled ? format(m.kickOff,{ day:'numeric', month:'short',year:'numeric' }) : 'Date TBC'} · {played?'FT':'ICT'}</small>
      </span>
      <span className="mt-pair">
        <Team team={m.team[0]} large={featured} />
        <strong>{broadcast ? <span className="air-badge">Live</span> : played ? m.fullTime.join(' – ') : pending ? 'Pending' : clock}</strong>
        <Team team={m.team[1]} large={featured} />
      </span>
      {broadcast?<span className="mt-label watch">Watch Live</span>:<span className="mt-label">Match Centre</span>}
    </Open>
    {watching && broadcast && <LivePlayer broadcast={broadcast} onClose={()=>watch(false)}/>}
  </article>;
}

const pageSize = 5;

function ResultsList({ matches, updated, remember, initialLimit }) {
  const [limit,setLimit] = useState(initialLimit ?? pageSize);
  const shown = matches.slice(0,limit);
  return <>
    {shown.map((m,i)=><Match remember={remember} limit={limit} featured={i===0} key={matchLink(m)} match={m} updated={updated}/>)}
    {matches.length > pageSize && <div className="mt-more">
      {shown.length < matches.length && <button onClick={()=>setLimit(n=>n+pageSize)}>Load more <span aria-hidden="true">↓</span></button>}
      <small role="status">{shown.length} of {matches.length} matches</small>
    </div>}
  </>;
}

const tabs={fixtures:'Fixtures',results:'Results',standings:'Table'};
function monthOf(m) {
  return Number.isFinite(Date.parse(m.kickOff)) ? format(m.kickOff,{month:'long',year:'numeric'}) : 'Date TBC';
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
  const current=Object.hasOwn(tabs,params.get('tab')) ? params.get('tab') : 'fixtures';
  const standings=!matchId && current==='standings';
  const {data: all = [], dataUpdatedAt: updated, isLoading, isError, refetch} = useQuery(fixturesQuery);
  const broadcast=useBroadcast(matchId || standings || isError ? [] : all,updated);
  const {data:reports={},isError:reportsError} = useQuery(reportsQuery);
  const lineups=useQuery({queryKey:['ft-lineups'],queryFn:readLineups,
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
  const clubGames = all.filter(m => m.team.some(t => t?._id === clubId))
    .map(m=>({...m,report:m.ambiguous?undefined:reports[m.matchId],reportsError,ftLineup:m.ambiguous?undefined:lineups.data?.[m.matchId],
      lineupLoading:lineups.isLoading,lineupFailed:lineups.isError}));
  const data=cup ? clubGames.filter(m=>m.cupId===cup) : clubGames;
  const season=params.get('season') || '';
  function filter(key,value){
    save(null);
    const next=new URLSearchParams(params);
    next.delete('venue');
    if(key!=='month')next.delete('month');
    if(key==='season')next.delete('cup');
    if(value)next.set(key,value);
    else next.delete(key);
    setParams(next,{replace:true,state:{keepScroll:true}});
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
  const latest=clubGames.findLast(m=>hasScore(m)&&Number.isFinite(Date.parse(m.kickOff))) ?? clubGames.findLast(hasScore);
  const upcoming=featuredMatch(clubGames,updated).match;
  const banner=(current==='fixtures' ? upcoming : latest) ?? latest ?? upcoming;
  const results=current==='results';
  const rows=data.filter(m=>(!season || m.season===season)&&hasScore(m)===results);
  if(results)rows.reverse();
  const months=[...new Set((results?rows:[...rows].reverse()).map(monthOf))];
  const month=months.includes(params.get('month'))?params.get('month'):'';
  // The hero is club-wide. With a filter applied, include every matching game in the list.
  const filtered=cup || season || month;
  const live=rows.find(m=>broadcast && matchLink(m)===matchLink(broadcast.game));
  const list=rows.filter(m=>m!==live && (!month || monthOf(m)===month) && (filtered || m!==banner));
  const selectedSeason=standings ? league?.season || season : season;
  const options=choices.filter(m=>!selectedSeason || m.season===selectedSeason);
  return <section ref={schedule} className="mt mt-schedule">
    <h1 className="mb-sr">{tabs[current]}</h1>
    {banner && <MatchBanner key={matchLink(banner)} match={banner} schedule>
      <Link className="mt-schedule-cta" to={matchLink(banner)} state={{schedule:search}}>
        {hasScore(banner)?'Last match':Date.parse(banner.kickOff)<=updated?'Awaiting result':'Next match'} / Match Centre <ArrowUpRight/>
      </Link>
    </MatchBanner>}
    <div className="mt-tabs">
      {Object.entries(tabs).map(([key,name])=><button key={key} aria-pressed={current===key}
        onClick={()=>filter('tab',key)}>{name}</button>)}
    </div>
    <div className="mt-filters">
      <select aria-label="Competition" value={league?.cupId || cup || ''} onChange={e=>filter('cup',e.target.value)}>
        {!standings && <option value="">All competitions</option>}
        <CompetitionOptions calendar={options} cups={options.map(m=>({id:m.cupId,title:m.tnm.fullName+' · '+m.season}))}/>
      </select>
      <select aria-label="Season" value={selectedSeason} onChange={e=>filter('season',e.target.value)}>
        {!standings && <option value="">All seasons</option>}
        {[...new Set(choices.map(m=>m.season).filter(Boolean))].map(s=><option key={s}>{s}</option>)}
      </select>
      {!standings && months.length>0 && <>
        <select aria-label="Month" value={month} onChange={e=>filter('month',e.target.value)}>
          <option value="">All months</option>
          {months.map(m=><option key={m}>{m}</option>)}
        </select>
        <small>Bangkok · UTC+7</small>
      </>}
    </div>
    {isError && <p className="mt-status" role="alert">Matches unavailable. <button onClick={() => refetch()}>Retry</button></p>}
    {isLoading ? <p className="mt-status" role="status">Loading {standings?'standings':'matches'}…</p> :
      standings ? !isError && <LeagueTable calendar={all} league={league} updated={updated}/> : <>
        {!rows.length && !isError && <p className="mt-status" role="status">
          {filtered?'No matches for this selection.':results?'No results yet.':'No upcoming fixtures.'}
        </p>}
        {live && (!month || monthOf(live)===month) && <Match key={matchLink(live)+broadcast.id} match={live} updated={updated} broadcast={broadcast}/>}
        {results ? <ResultsList remember={remember} initialLimit={restore?.limit} key={params.toString()} matches={list} updated={updated}/> :
          list.map((m,i)=><Match remember={remember} key={matchLink(m)} match={m} updated={updated} featured={i<3}/>)}
      </>}
  </section>;
}
