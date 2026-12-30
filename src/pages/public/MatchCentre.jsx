import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { readReport } from '../../repositories/news';
import {matches,fixtureFor} from '../../services/tv';
import {tvQuery} from '../../repositories/tv';
import Countdown from '../../components/Countdown';
import { Link, useLocation } from 'react-router-dom';
import { Matchday, Fixture } from './MatchPanels';
import { matchStats } from '../../services/matchStats';
import { Team } from '../../components/MatchParts';
import { clubId, format, hasScore } from '../../services/fixtures';
import '../../styles/centre.css';

function ReportLink({match,all}) {
  const {cupId,matchId}=match;
  const {data:report}=useQuery({queryKey:['club-news',cupId,matchId],
    queryFn:()=>readReport(cupId,matchId),enabled:Boolean(cupId&&matchId),retry:false,gcTime:0});
  const {data:videos=[]}=useQuery(tvQuery);
  const legacy=matches.find(m=>{
    const fixture=fixtureFor(m,all);
    return fixture&&fixture.cupId===cupId&&fixture.matchId===matchId;
  });
  return <>
    {legacy&&<Link className="fc-textlink" to={'/tv?clip='+legacy.slug}>SWOOSH TV · Highlights →</Link>}
    {report&&<Link className="fc-textlink" to={'/news/'+report.id}>Match report · {report.title} →</Link>}
    {videos.filter(v=>v.cup===cupId&&v.game===matchId).map(v=>
      <Link className="fc-textlink" key={v.id} to={'/tv?video='+v.id}>SWOOSH TV · {v.title} →</Link>)}
  </>;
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
  const {state}=useLocation();
  const played = hasScore(match);
  const backSearch=state?.schedule ?? new URLSearchParams({
    ...(played?{tab:'results'}:{}),...(match.cupId?{cup:match.cupId}:{})
  }).toString();
  const start = Date.parse(match.kickOff);
  const scheduled = Number.isFinite(start);
  const previous = all.filter(g => hasScore(g) && Date.parse(g.kickOff) < start).reverse();
  const round = all.filter(g => Number.isInteger(match.matchDay) && g.matchDay === match.matchDay && g.matchId !== match.matchId);
  const {lineups} = played ? matchStats(match) : {lineups:[]};
  return <div className="mt mc">

      <div className="mc-top">
        <Link className="fc-textlink" to={{pathname:'/matches',search:backSearch}}>← {played ? 'Results' : 'Fixtures'}</Link>
        <h1 className="fc-kicker">{demo ? 'Countdown demo · Simulated kick-off' : 'Match Centre'}</h1>
      </div>
    <div className="mc-banner">
      <div className="mc-info">
        <b>{match.team[0]?._id===clubId?'Home':'Away'}</b>
        <strong>{match.tnm.fullName}</strong>
        {match.matchDay!=null && <>Matchday {match.matchDay} · </>}
        {scheduled ? format(start,{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+' ICT' : 'Date TBC'}
        {demo && <Link to="/matches/13234">Exit demo →</Link>}
      </div>
      {match.team.map((team,i)=>{
        const lineup=lineups[i];
        const goals=lineup ? [...lineup.starters,...lineup.subs].filter(p=>p.goals>0) : [];
        return <div className="mc-club" key={i}>
          <Team team={team} badgeOnly/>
          <h2>{team?.name || 'TBC'}</h2>
          {played && goals.reduce((sum,p)=>sum+Number(p.goals),0)===match.fullTime[i] &&
            <span>{goals.map(p=>p.playername+(p.goals>1?' ×'+p.goals:'')).join(' · ')}</span>}
        </div>;
      })}
      <div className="mc-score">{played ? <>
        <div><b>{match.fullTime[0]}</b>–<b>{match.fullTime[1]}</b></div>Full time
      </> : <Countdown key={start} start={start}/>}</div>
    </div>
    <div className="mc-content">
      {played && !demo && <ReportLink match={match} all={all}/>}
      {played ? <Matchday match={match} previous={previous} round={round}/> :
        <Fixture match={match} previous={previous} round={round}/>}
    </div>
  </div>;
}
