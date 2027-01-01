import LeagueTable from './LeagueTable';
import ArrowUpRight from '../../components/ArrowUpRight.jsx'
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { matchTable } from '../../services/standings';
import MatchLineups from './MatchLineups';
import { Team } from '../../components/MatchParts';
import { format, hasScore } from '../../services/fixtures';
import { matchStats } from '../../services/matchStats';
import { recordedTotals } from '../../services/lineups.mjs';

function record(team, games) {
  const total = {played:0,wins:0,draws:0,losses:0,scored:0,against:0,form:[]};
  for (const game of games) {
    const i = game.team.findIndex(t => team?._id && t?._id === team._id);
    if (i < 0) continue;
    const goals = game.fullTime[i], conceded = game.fullTime[1-i];
    total.played++;
    total.scored += goals;
    total.against += conceded;
    const outcome = goals > conceded ? 'wins' : goals === conceded ? 'draws' : 'losses';
    total[outcome]++;
    if (total.form.length < 5) total.form.unshift(outcome[0].toUpperCase());
  }
  return total;
}

function Metrics({totals, fields}) {
  return <div className="mp-metrics">
    {Object.entries(fields).map(([key,label]) => {
      const [a,b] = totals.map(t=>t[key]);
      if (![a,b].every(Number.isFinite)) return null;
      return <div key={key} style={a+b>0?{'--share':(100*a/(a+b))+'%'}:undefined}><b data-lead={a>b}>{a}</b><span>{label}</span><b data-lead={b>a}>{b}</b></div>;
    })}
  </div>;
}

function CrestPair({match}) {
  return <div className="mp-crests">{match.team.map((team,i)=>
    <span key={i} role="img" aria-label={team?.name || 'TBC'}><Team team={team} badgeOnly large/></span>)}</div>;
}

function Comparison({match,previous}) {
  const totals = match.team.map(team=>record(team,previous));
  const meetings = previous.filter(game=>match.team.every(team=>team?._id && game.team.some(other=>other?._id===team._id))).slice(0,5);
  return <>
    <section><h2>Head to head</h2>
      {meetings.length ? <>
        <p>Last {meetings.length} {meetings.length===1?'meeting':'meetings'} · This competition</p>
        <CrestPair match={match}/>
        <Metrics totals={match.team.map(team=>record(team,meetings))} fields={{wins:'Wins',draws:'Draws',scored:'Goals'}}/>
        <Scores round={meetings}/>
      </> : <p>No previous meetings recorded in this competition.</p>}
    </section>
    <section>
      <h2>Team performance</h2>
      <p>This competition · Before kick-off</p>
      <CrestPair match={match}/>
      <div className="mp-forms">
        {totals.map((t,i)=><div key={i}>
          <div className="mp-form">{t.form.map((r,j)=><span key={j} data-result={r}>{r}</span>)}</div>
          <small>{t.played?'Latest result on right':'No results yet'}</small>
        </div>)}
      </div>
      {totals.every(t=>t.played>0)&&<Metrics totals={totals} fields={{wins:'Wins',draws:'Draws',losses:'Losses',scored:'Goals scored',against:'Goals conceded'}}/>}
    </section>
  </>;
}

function Scores({round}) {
  return <div className="mp-scores">
    {round.length ? round.map(g => <div key={g.matchId}>
      <span>{g.team[0]?.name || 'TBC'}</span>
      <b>{hasScore(g) ? g.fullTime.join(' – ') : Number.isFinite(Date.parse(g.kickOff)) ?
        format(g.kickOff,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : 'TBC'}</b>
      <span>{g.team[1]?.name || 'TBC'}</span>
    </div>) : <p>No other fixtures listed.</p>}
  </div>;
}

function Standings({match,table,calendar}) {
  if (!table) return null;
  const params=new URLSearchParams({tab:'standings',cup:match.cupId,season:match.season});
  return <section className="mp-league">
    <LeagueTable calendar={calendar} league={match} subset={table}/>
    <Link className="fc-textlink" to={'/matches?'+params}>Full standings <ArrowUpRight/></Link>
  </section>;
}

function Pitch({totals}) {
  const [a,b] = totals.map(t=>t.passesmade);
  if (![a,b].every(Number.isFinite) || ! (a+b)) return null;
  const share = Math.round(a/(a+b)*1000)/10;
  return <>
    <h2>Completed <i>pass share</i></h2>
    <svg viewBox="0 0 500 260" role="img" aria-label={'Completed passes '+a+' to '+b}>
      <rect width="500" height="260" fill="#534438"/>
      <rect width={share*5} height="260" fill="#b68c43"/>
      <g fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.6">
        <path d="M250 0V260 M0 45H80V215H0 M0 92H29V168H0 M500 45H420V215H500 M500 92H471V168H500 M80 96Q112 130 80 164 M420 96Q388 130 420 164"/>
        <circle cx="250" cy="130" r="44"/><circle cx="250" cy="130" r="2"/>
      </g>
    </svg>
    <div className="mp-share"><b data-lead={a>b}>{share.toFixed(1)}%</b><span>Completed passes</span><b data-lead={b>a}>{(100-share).toFixed(1)}%</b></div>
  </>;
}

function Statistics({match,stats,previous}){
  const totals=stats&&recordedTotals(stats);
  const paired=k=>totals?.every(t=>Number.isFinite(t[k]));
  const fields={Defending:{saves:'Saves',tackleattempts:'Tackles attempted',tacklesmade:'Tackles won'},Attacking:{shots:'Total shots',assists:'Assists',passattempts:'Pass attempts',passesmade:'Completed passes'}};
  return <>
    {stats?.eaScore?.some((g,i)=>g!==match.fullTime[i])&&<p className="mp-warning">Recorded score {stats.eaScore.join(' – ')} · Official result {match.fullTime.join(' – ')}</p>}
    <div className="mp-stats">
      <section><h2>Shooting</h2>
        <div className="shot-map"><svg viewBox="0 0 500 220" aria-hidden="true">
          <path fill="#31563a" d="M0 170H500V220H0Z"/>
          <path fill="none" stroke="white" strokeWidth="3" d="M90 170V60H410V170Z M90 170L0 220M410 170L500 220M175 170L150 200H350L325 170"/>
        </svg><strong>{match.fullTime[0]}</strong><span>Goals</span><strong>{match.fullTime[1]}</strong></div>
        <div className="mp-shot-count">
          <Team team={match.team[0]}/>
          {paired('shots')?<div>Total shots<strong>{totals[0].shots}&emsp;{totals[1].shots}</strong></div>:<span>Shot totals unavailable</span>}
          <Team team={match.team[1]}/>
        </div>
      </section>
      {Object.entries(fields).map(([title,keys])=>{
        const available=Object.keys(keys).some(paired);
        const discipline=title==='Defending' && paired('redcards');
        if (!available && !discipline) return null;
        return <section key={title}>
          {available && <><h2>{title}</h2><CrestPair match={match}/><Metrics totals={totals} fields={keys}/></>}
          {discipline && <><h2>Discipline</h2>{!available&&<CrestPair match={match}/>}<Metrics totals={totals} fields={{redcards:'Red cards'}}/></>}
        </section>;
      })}
      {paired('passesmade')&&totals.some(t=>t.passesmade>0)&&<section><Pitch totals={totals}/></section>}
      <Comparison match={match} previous={previous}/>
    </div>
  </>;
}

export function Matchday({match,previous,round,calendar,children}){
  const played=hasScore(match);
  const {stats,lineups}=played?matchStats(match):{lineups:[]};
  const [tab,setTab]=useState('Lineups');
  const table=matchTable(match);
  return <div className="match-tabs">
    <div className="mp-switch">{['Lineups','Stats','Table','Other scores'].map(label=>
      <button key={label} aria-pressed={tab===label} onClick={()=>setTab(label)}>{label}</button>)}</div>
    <div className="mc-content">
      <div className="mp-reports">{children}</div>
      {tab==='Lineups'&&<MatchLineups match={match} stats={stats} lineups={lineups}/>}
      {tab==='Stats'&&(played?<Statistics match={match} stats={stats} previous={previous}/>:<>
        <p role="status">ยังไม่มีสถิติของนัดนี้ สถิติจะแสดงเมื่อได้รับข้อมูลการแข่งขัน</p>
        <div className="mp-stats"><Comparison match={match} previous={previous}/></div>
      </>)}
      {tab==='Table'&&(table?<Standings calendar={calendar} match={match} table={table}/>:<p>ยังไม่มีตารางคะแนนสำหรับรายการนี้</p>)}
      {tab==='Other scores'&&<section className="mp-round">
        <h2>Other scores</h2>
        <p>{match.tnm.fullName} · Matchday {match.matchDay} · Bangkok time</p>
        <Scores round={round}/>
      </section>}
    </div>
  </div>;
}
