import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ClubBadge } from '../components/MatchParts';
import Countdown from '../components/Countdown';
import { clubId, fixturesQuery, format, hasScore, homeMatches, matchLink } from '../services/fixtures';
import '../styles/home-matches.css';

function Ticket({game, label, current, now}) {
  const played = hasScore(game);
  const time = Date.parse(game.kickOff);
  const scheduled = Number.isFinite(time);
  const status = played ? 'Full time' : time <= now ? 'Awaiting result' : 'Upcoming';
  return <Link className={label ? 'ticket featured' : 'ticket'} data-current={current} to={matchLink(game)}>
    <div className="stamp">
      <b>{label || status}</b>
      {scheduled ? <time dateTime={game.kickOff}>{format(time,{weekday:'short',day:'numeric',month:'short'})}</time> : 'Date TBC'}
      <span>{game.team[0]?._id===clubId?'Home':'Away'}</span>
    </div>
    <div className="pair" data-played={played}>
      {game.team.map((team,i)=><div key={i}>
        <ClubBadge key={team?.logo} team={team}/><strong>{team?.name || 'TBC'}</strong>
        {played && <b>{game.fullTime[i]}</b>}
      </div>)}
      {!played && <div className="kick">{scheduled ? <>{format(time,{hour:'2-digit',minute:'2-digit'})}<small>ICT</small></> : 'TBC'}</div>}
    </div>
    <div className="ticket-end"><span>{game.tnm.fullName} · MD {game.matchDay}</span><b>Match Centre ↗</b></div>
  </Link>;
}

export default function HomeMatches() {
  const { data=[], dataUpdatedAt:now, isLoading, isError } = useQuery(fixturesQuery);
  const {games,focus,label} = homeMatches(data,now);
  const [selected,select] = useState(null);
  const touch = useRef(null);
  const start = Date.parse(games[focus]?.kickOff);
  const picked = games.findIndex(game=>matchLink(game)===selected);
  const index = picked<0 ? focus : picked;
  const move = delta=>select(matchLink(games[(index+delta+games.length)%games.length]));
  const offsets = games.length>=3 ? [-1,0,1] : [0,1].slice(0,games.length);
  return <section className="rail" aria-label="Matches">
    <div className="rail-top">
      {!games.length && <span role="status">{isLoading?'Loading…':isError?'Schedule unavailable':'No fixtures announced'}</span>}
      {label==='Next match' && start>now && <div className="timer">
        <span>Next match</span><Countdown key={start} start={start}/>
      </div>}
      <Link className="fc-textlink" to="/matches">All matches ↗</Link>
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
      {offsets.map(d=>{
        const i=(index+d+games.length)%games.length;
        return <Ticket key={matchLink(games[i])} game={games[i]} current={i===index} label={i===focus?label:null} now={now}/>;
      })}
    </div>}
    {games.length>1 && <div className="paging">
      <button aria-label="Previous match" onClick={()=>move(-1)}>←</button>
      {games.map((game,i)=><button key={matchLink(game)} aria-pressed={index===i}
        aria-label={game.team.map(t=>t?.name || 'TBC').join(' vs ')+' · Matchday '+game.matchDay}
        onClick={()=>select(matchLink(game))}/>)}
      <button aria-label="Next match" onClick={()=>move(1)}>→</button>
    </div>}
  </section>;
}
