import ArrowUpRight from '../components/ArrowUpRight.jsx'
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ClubBadge } from '../components/MatchParts';
import Countdown from '../components/Countdown';
import LivePlayer from '../components/LivePlayer';
import {useBroadcast} from '../services/useBroadcast';
import { clubId, fixturesQuery, format, hasScore, homeMatches, matchLink } from '../services/fixtures';
import '../styles/home-matches.css';

function Ticket({game, label, current, now, broadcast}) {
  const [watching,watch]=useState(false);
  const played = hasScore(game);
  const time = Date.parse(game.kickOff);
  const scheduled = Number.isFinite(time);
  const status = played ? 'Full time' : time <= now ? 'Awaiting result' : 'Upcoming';
  const Open=broadcast?'button':Link;
  return <><Open className={label ? 'ticket featured' : 'ticket'} data-current={current}
    {...(broadcast?{type:'button',onClick:()=>watch(true)}:{to:matchLink(game)})}>
    <div className="stamp">
      <b className={broadcast?'air-badge':undefined}>{label || status}</b>
      {scheduled ? <time dateTime={game.kickOff}>{format(time,{weekday:'short',day:'numeric',month:'short'})}</time> : 'Date TBC'}
      <span>{game.team[0]?._id===clubId?'Home':'Away'}</span>
    </div>
    <div className="pair" data-played={played}>
      {game.team.map((team,i)=><div key={i}>
        <ClubBadge key={team?.logo} team={team}/><strong>{team?.name || 'TBC'}</strong>

      </div>)}
      {played && <div className="kick">{game.fullTime.join(" – ")}</div>}
      {!played && !broadcast && <div className="kick">{scheduled ? <>{format(time,{hour:'2-digit',minute:'2-digit'})}<small>ICT</small></> : 'TBC'}</div>}
    </div>
    <div className="ticket-end"><span>{game.tnm.fullName} · MD {game.matchDay}</span>{broadcast?<b className="watch">Watch Live</b>:<b>Match Centre <ArrowUpRight/></b>}</div>
  </Open>
  {watching && broadcast && <LivePlayer broadcast={broadcast} onClose={()=>watch(false)}/>}
  </>;
}

export default function HomeMatches() {
  const { data=[], dataUpdatedAt:now, isLoading, isError } = useQuery(fixturesQuery);
  const broadcast=useBroadcast(data,now);
  const {games,focus,label} = homeMatches(data,now,broadcast?.game);
  const [selected,select] = useState(null);
  const touch = useRef(null);
  const start = Date.parse(games[focus]?.kickOff);
  const picked = selected?.focus===broadcast?.id ? games.findIndex(game=>matchLink(game)===selected?.link) : -1;
  const index = picked<0 ? focus : picked;
  const pick = game=>select({focus:broadcast?.id,link:matchLink(game)});
  const move = delta=>pick(games[(index+delta+games.length)%games.length]);
  const latest=games.findLastIndex(g=>hasScore(g)&&Date.parse(g.kickOff)<=now);
  const neighbour=index>0?index-1:index+1;
  const visible=games.length<2?games.map((_,i)=>i):
    [index,picked<0&&latest>=0&&index!==latest?latest:neighbour].sort((a,b)=>a-b);
  return <section className="rail" aria-label="Matches">
    <div className="rail-top">
      {!games.length && <span role="status">{isLoading?'Loading…':isError?'Schedule unavailable':'No fixtures announced'}</span>}
      {label==='Next match' && start>now && <div className="timer">
        <span>Next match</span><Countdown key={start} start={start}/>
      </div>}
      <Link className="fc-textlink" to="/matches">All matches <ArrowUpRight/></Link>
    </div>
    {!!games.length && <div className="track"
      onTouchStart={e=>{touch.current=e.touches[0]}}
      onTouchEnd={e=>{
        if (!touch.current) return;
        const dx=e.changedTouches[0].clientX-touch.current.clientX;
        const dy=e.changedTouches[0].clientY-touch.current.clientY;
        if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)) move(dx<0?1:-1);
        touch.current=null;
      }}>
      {visible.map(i=>{
        const live=games[i]===broadcast?.game?broadcast:null;
        return <Ticket key={matchLink(games[i])+(live?.id||'')} game={games[i]} current={i===index}
          label={i===focus?label:i===latest?'Latest result':null} now={now} broadcast={live}/>;
      })}
    </div>}
    {games.length>2 && <div className="paging">
      <button aria-label="Previous match" onClick={()=>move(-1)}>←</button>
      {games.map((game,i)=><button key={matchLink(game)} aria-pressed={index===i}
        aria-label={game.team.map(t=>t?.name || 'TBC').join(' vs ')+' · Matchday '+game.matchDay}
        onClick={()=>pick(game)}/>)}
      <button aria-label="Next match" onClick={()=>move(1)}>→</button>
    </div>}
  </section>;
}
