import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Matchday, Fixture } from './MatchPanels';
import { Team } from '../../components/MatchParts';
import { clubId, format, hasScore } from '../../services/fixtures';
import '../../styles/centre.css';

function Countdown({ start }) {
  const [now, setNow] = useState(Date.now);
  const remaining = Math.ceil((start - now) / 1000);
  const active = remaining > 0;
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  if (!active) return <p className="fc-kicker">{Number.isFinite(start) ? 'Awaiting result' : 'Kick-off to be confirmed'}</p>;
  const units = [Math.floor(remaining/86400), Math.floor(remaining/3600)%24, Math.floor(remaining/60)%60, remaining%60];
  return <div className="mc-clock" role="timer" aria-label="Time to kick-off">
    {['Days','Hours','Mins','Secs'].map((label,i) => <span key={label}>
      {String(units[i]).padStart(2,'0')}<small>{label}</small>
    </span>)}
  </div>;
}

export function CountdownPreview({all}) {
  const [kickOff] = useState(() => new Date(Date.now() + 186300000).toISOString());
  const source = all.find(g => g.matchId === 13234) ?? {
    matchId:13234, matchDay:14, tnm:{fullName:'Pre season EAFC27 Road to FTL 7'},
    team:[{name:'Prakan Gang',abb:'PKG'}, {name:'SWOOSH U18',_id:clubId}]
  };
  return <MatchCentre match={{...source,kickOff,fullTime:[]}} all={all.filter(g=>g.matchId !== source.matchId)} demo/>;
}

export default function MatchCentre({match, all, demo}) {
  const played = hasScore(match);
  const start = Date.parse(match.kickOff);
  const scheduled = Number.isFinite(start);
  const previous = all.filter(g => hasScore(g) && Date.parse(g.kickOff) < start).reverse();
  const round = all.filter(g => Number.isInteger(match.matchDay) && g.matchDay === match.matchDay && g.matchId !== match.matchId);
  return <div className="mt mc">
    <div className="mc-hero">
      <div className="mc-top">
        <Link className="fc-textlink" to={{pathname:'/matches',search:new URLSearchParams({
          ...(played?{tab:'results'}:{}),...(match.cupId?{cup:match.cupId}:{})
        }).toString()}}>← {played ? 'Results' : 'Fixtures'}</Link>
        <h1 className="fc-kicker">{demo ? 'Countdown demo · Simulated kick-off' : 'Match Centre'}</h1>
      </div>
      <div className="mc-board">
        <div>{match.team.map((team,i) => <div className="mc-side" key={i}>
          <Team team={team}/>
          {played && <strong>{match.fullTime[i]}</strong>}
        </div>)}</div>
        <div className="mc-meta">
          {played ? <b className="mc-ft">Full time</b> : <Countdown key={start} start={start}/>}
          <b>{match.tnm.fullName}</b>
          <span>Matchday {match.matchDay} · {scheduled ? format(start,{day:'numeric',month:'long',year:'numeric'}) : 'Date TBC'}</span>
          {scheduled && <span>KO {format(start,{hour:'2-digit',minute:'2-digit'})} ICT</span>}
          {demo && <Link to="/matches/13234">Exit demo →</Link>}
        </div>
      </div>
    </div>
    <div className="mc-content">
      {played ? <Matchday match={match} previous={previous} round={round}/> :
        <Fixture match={match} previous={previous} round={round}/>}
    </div>
  </div>;
}
