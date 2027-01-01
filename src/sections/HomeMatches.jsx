import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ClubBadge } from '../components/MatchParts';
import LivePlayer from '../components/LivePlayer';
import { newsQuery } from '../repositories/news';
import { tvQuery } from '../repositories/tv';
import { library } from '../services/tv';
import { useBroadcast } from '../services/useBroadcast';
import { clubId, fixturesQuery, format, hasScore, featuredMatch, matchLink } from '../services/fixtures';
import { matchTable } from '../services/standings';
import '../styles/home-matches.css';

function Club({ team }) {
  return <span className="home-club">
    <ClubBadge key={team?.logo} team={team}/>
    {team?.name || 'TBC'}
  </span>;
}

function Score({ game, pending }) {
  if (hasScore(game)) {
    const [a,b]=game.fullTime;
    const difference=game.team[0]?._id===clubId ? a-b : b-a;
    return <div className="home-score">
      <strong>{a}</strong>
      <span>{difference===0?'Draw':difference>0?'Win':'Loss'}</span>
      <strong>{b}</strong>
    </div>;
  }
  if (pending) return <b>Pending</b>;
  const start=Date.parse(game.kickOff);
  return <div className="home-score">
    <strong>{Number.isFinite(start)?format(start,{hour:'2-digit',minute:'2-digit'}):'TBC'}</strong>
  </div>;
}

function Ticket({ game, last, broadcast, highlight, pending }) {
  const [watching,watch]=useState(false);
  const list=last?'/matches?tab=results':'/matches?tab=fixtures';
  const label=broadcast?'Live':pending?'Awaiting result':last?'Last match':'Next match';
  const start=Date.parse(game?.kickOff);
  return <article className="ticket">
    <div className="home-stamp">
      <b className={broadcast?'air-badge':undefined}>{label}</b>
      {game&&(Number.isFinite(start)
        ? <time dateTime={game.kickOff}>{format(start,{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</time>
        : 'Date TBC')}
    </div>
    {game ? <div className="home-duel">
      <Club team={game.team[0]}/>
      {broadcast?<b>Live</b>:<Score game={game} pending={pending}/>}
      <Club team={game.team[1]}/>
    </div> : <p lang="th">{last?'ยังไม่มีผลการแข่งขัน':'ยังไม่ประกาศนัดถัดไป'}</p>}
    <div className="home-links">
      {broadcast ? <button type="button" onClick={()=>watch(true)}>Watch live</button>
        : highlight ? <Link to={'/tv?video='+encodeURIComponent(highlight.id)}>Watch highlights</Link>
        : <Link to={list}>{last?'Results':'Fixtures'}</Link>}
      {game&&<Link to={matchLink(game)}>Match Centre</Link>}
    </div>
    {watching&&broadcast&&<LivePlayer broadcast={broadcast} onClose={()=>watch(false)}/>}
  </article>;
}

function MiniTable({ league }) {
  if (!league) return null;
  const {standings,cupId,season}=league;
  const own=standings.findIndex(row=>row.club._id===clubId);
  const start=Math.max(0,Math.min(own-1,standings.length-3));
  const search=new URLSearchParams({tab:'standings',cup:cupId,season});
  const name=league.tnm.fullName+' · '+season;
  return <Link className="home-table" to={'/matches?'+search} title={name} aria-label={'Full table · '+name}>
    <table aria-label={name}>
      <thead><tr>{['#','Team','PL','GD','Pts'].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead>
      <tbody>{standings.slice(start,start+3).map(({club,played,gd,points},i)=>
        <tr key={club._id} data-own={club._id===clubId}>
          <td>{start+i+1}</td><th scope="row"><Club team={club}/></th>
          <td>{played??'—'}</td><td>{gd>0?'+':''}{gd??'—'}</td><td>{points??'—'}</td>
        </tr>)}</tbody>
    </table>
  </Link>;
}

export default function HomeMatches() {
  const { data=[], dataUpdatedAt:now, isLoading, isError, refetch }=useQuery(fixturesQuery);
  const { data:news=[] }=useQuery(newsQuery);
  const { data:videos=[] }=useQuery(tvQuery);
  const broadcast=useBroadcast(data,now);
  const {match,label}=featuredMatch(data,now);
  const next=broadcast?.game??(label==='Latest result'?null:match);
  const last=data.findLast(game=>hasScore(game)&&Date.parse(game.kickOff)<=now&&game.team.some(t=>t?._id===clubId));
  const highlight=last&&library(videos,news).find(v=>
    v.category==='Highlights'&&v.cup===last.cupId&&v.game===last.matchId);
  // Use the published order for the nearest league, never rank a knockout group.
  const league=next&&matchTable(next)?next:last&&matchTable(last)?last:
    data.findLast(game=>Date.parse(game.kickOff)<=now&&game.team.some(t=>t?._id===clubId)&&matchTable(game));
  return <section className="rail" aria-label="Matches">
    {isLoading?<p role="status">Loading matches…</p>:isError&&!data.length?
      <p role="alert">Schedule unavailable. <button onClick={()=>refetch()}>Retry</button></p>:
      <>
        <Ticket last game={last} highlight={highlight}/>
        <Ticket key={broadcast?.id} game={next} broadcast={broadcast} pending={!broadcast&&label==='Awaiting result'}/>
        <MiniTable league={league}/>
      </>}
  </section>;
}
