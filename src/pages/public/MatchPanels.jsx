import ArrowUpRight from '../../components/ArrowUpRight.jsx'
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { matchTable } from '../../services/standings';
import PlayerPortrait from '../../components/ui/PlayerPortrait';
import { useSquad } from '../../hooks/queries/usePlayerQueries';
import { Team } from '../../components/MatchParts';
import { clubId, format, hasScore } from '../../services/fixtures';
import { matchStats, ordered } from '../../services/matchStats';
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

function Performance({match,previous}) {
  const totals = match.team.map(t=>record(t,previous));
  return <section>
    <h2>Team <i>performance</i></h2>
    <p>This competition · Before kick-off</p>
    <div className="mp-performance">
      {match.team.map((t,i)=><div key={i}>
        <Team team={t}/>
        <div className="mp-form">{totals[i].form.map((r,j)=><span key={j} data-result={r}>{r}</span>)}</div>
        <small>{totals[i].played?'Last five · Latest right':'No results yet'}</small>
      </div>)}
      {totals.every(t=>t.played>0)&&<Metrics totals={totals} fields={{wins:'Won',draws:'Drawn',losses:'Lost',scored:'Goals scored',against:'Goals conceded'}}/>}
    </div>
  </section>;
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

function Standings({match,table}) {
  if (!table) return null;
  const params=new URLSearchParams({tab:'standings',cup:match.cupId,season:match.season});
  return <section className="mp-league">
    <h2>{match.tnm.fullName} <i>{match.season}</i></h2>
    <p>{table.final?'Final':'Latest'} standings · {table.start+1}–{table.start+table.rows.length}</p>
    <table className="mp-standings" aria-label="League standings">
      <thead><tr><th>Pos</th><th>Team</th><th>P</th><th>GD</th><th>Pts</th></tr></thead>
      <tbody>{table.rows.map((row,i)=><tr key={row.club._id} className={row.club._id===clubId?'mp-highlight':''}>
        <td>{table.start+i+1}</td><th scope="row">{row.club.name || row.club.abb || 'TBC'}</th>
        <td>{row.played}</td><td>{row.gd>0?'+':''}{row.gd}</td><td>{row.points}</td>
      </tr>)}</tbody>
    </table>
    <Link className="fc-textlink" to={'/matches?'+params}>Full standings <ArrowUpRight/></Link>
  </section>;
}

function Fixture({match,previous,round}) {
  const opponent = match.team.find(t=>t?._id!==clubId);
  const meetings = previous.filter(g=>match.team.every(t=>t?._id && g.team.some(other=>other?._id===t._id)));
  const history = record({_id:clubId}, meetings);
  return <div className="mp-columns mp-fixture">
    <div>
      <section>
        <h2>Head <i>to head</i></h2>
        <p>{match.team.find(t=>t?._id===clubId)?.name || 'SWOOSH'} vs {opponent?.name || 'TBC'} · This competition</p>
        <div className="mp-history">{Object.entries({played:'Played',wins:'Won',losses:'Lost',draws:'Drawn'}).map(([key,label])=>
          <div key={key}><b>{history[key]}</b>{label}</div>)}</div>
        {meetings.length ? <Scores round={meetings}/> : <p>No previous meetings recorded in this competition.</p>}
      </section>
      <Performance match={match} previous={previous}/>
      <section className="mp-round"><h2>Matchday <i>{match.matchDay}</i></h2><p>Other fixtures · Bangkok time</p><div tabIndex={0} aria-label="Other fixtures" className="mp-scroll"><Scores round={round}/></div></section>
    </div>

  </div>;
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

function portraitFor(p,team,squad) {
  const name = p.playername.toLowerCase();
  const matches = team._id === clubId ? squad.filter(member=>member.name.toLowerCase()===name) : [];
  const member = matches.length === 1 ? matches[0] : null;
  return member?.photo_url ? member : {name:p.playername, photo_url:p.photo};
}

function LineupPlayer({p,team,squad,selected,onSelect}) {
  const portrait=portraitFor(p,team,squad);
  return <button className="mp-player" aria-pressed={selected} onClick={onSelect}>
    <PlayerPortrait player={portrait}/>
    <div><small>{p.pos}</small><strong>
      {p.number != null && <span className="mp-number">{p.number}.</span>}{p.playername}
    </strong></div>
    <small>{+p.goals>0 && p.goals+' G '}{+p.assists>0 && p.assists+' A'}</small>
    <b>{p.rating!=null && String(p.rating).trim() && Number.isFinite(+p.rating) ? Number(p.rating).toFixed(2) : '—'}</b>
  </button>;
}

function ranks(lineup) {
  if (!lineup?.formation || lineup.starters.length!==11) return [];
  const parts=lineup.formation.split('(')[0].trim().split(/[- ]+/).map(Number);
  if (parts.some(n=>n<1 || n>6) || parts.reduce((a,b)=>a+b,0)!==10) return [];
  const keeper=lineup.starters.find(p=>p.pos==='GK');
  if (!keeper) return [];
  const outfield=lineup.starters.filter(p=>p!==keeper);
  return [[keeper],...parts.map(n=>outfield.splice(0,n))];
}

function Formation({team,lineup,squad,active,choose,played,reverse}) {
  const rows=ranks(lineup);
  return <div className="board" data-club={team?._id===clubId}>
    <svg viewBox="0 0 1000 340" preserveAspectRatio="none" aria-hidden="true">
      <path fill="#102b21" d="M0 320H1000V340H0Z"/>
      <path fill="#24543b" d="M150 2H850L1000 320H0Z"/>
      <g fill="none" stroke="#ecffe1" strokeWidth="3" opacity=".85">
        <path d="M500 2V320M119 68H257L196 218H48M881 68H743L804 218H952M98 112H154L129 171H70M902 112H846L871 171H930"/>
        <ellipse cx="500" cy="142" rx="61" ry="43"/>
      </g>
    </svg>
    {!rows.length&&<strong>{played?'Formation unavailable':'รอประกาศรายชื่อผู้เล่น'}</strong>}
    {rows.map((row,i)=>row.map((p,j)=>{
      const y=(j+.5)/row.length;
      const x=(i/Math.max(1,rows.length-1)-.5)*(.68+.14*y);
      return <button key={i+'-'+j} data-shirt={p.number} style={{left:(50+(reverse?-x:x)*100)+'%',top:(y*94)+'%'}}
        title={p.playername} aria-label={p.playername+' '+(p.number??p.pos)} aria-pressed={active===p} onClick={()=>choose(p)}>
        {(p.photo||team?._id===clubId)&&<PlayerPortrait player={portraitFor(p,team,squad)}/>}
        <b>{p.number??p.pos}</b>
        {+p.goals>0&&<em>⚽{p.goals>1?p.goals:''}</em>}
      </button>;
    }))}
  </div>;
}

function Lineups({match,stats,lineups,played}){
  const {data:squad=[]}=useSquad();
  const [side,setSide]=useState(Math.max(0,match.team.findIndex(t=>t?._id===clubId)));
  const [picked,setPicked]=useState(null);
  const rosters=match.team.map((_,i)=>lineups[i]?.starters??ordered(stats?.squads?.[i]??[]));
  const active=[...rosters[side],...(lineups[side]?.subs||[])].find(p=>p.playername===picked)??rosters[side][0];
  function choose(i,p){setSide(i);setPicked(p?.playername);}
  return <>
    <div className="mp-switch mp-clubs">{match.team.map((t,i)=>
      <button key={i} aria-pressed={side===i} onClick={()=>choose(i)} aria-label={t?.name||'TBC'}><Team team={t} badgeOnly/><span>{t?.name||'TBC'}<small>{lineups[i]?.formation}</small></span></button>)}</div>
    <Formation team={match.team[side]} lineup={lineups[side]} squad={squad} active={active} choose={p=>choose(side,p)} played={played} reverse={side===1}/>
    {active&&<div className="mp-focus" aria-live="polite">{active.number!=null&&'#'+active.number} {active.playername} · {active.pos}
      {active.rating!=null&&<strong>Rating {active.rating}</strong>}</div>}
    <div className="match-grid">{match.team.map((team,i)=>{
      const renderPlayer=(p,j)=><LineupPlayer key={j} p={p} selected={active===p} onSelect={()=>choose(i,p)} team={team} squad={squad}/>;
      return <section key={i}><h3><Team team={team}/></h3>
        <div className="mp-unit">{lineups[i]?'Starting XI':'Players'} <span>{lineups[i]?.formation}</span></div>
        {rosters[i].length?rosters[i].map(renderPlayer):<p>{match.lineupLoading?'Loading lineups…':match.lineupFailed?'Lineup temporarily unavailable.':played?'Lineup unavailable for this match.':'รอประกาศรายชื่อ'}</p>}
        {!!lineups[i]?.subs.length&&<><div className="mp-unit">Substitutes</div>{lineups[i].subs.map(renderPlayer)}</>}
      </section>;
    })}</div>
  </>;
}

function Statistics({match,stats}){
  const totals=stats&&recordedTotals(stats);
  const paired=k=>totals?.every(t=>Number.isFinite(t[k]));
  const fields={Defending:{saves:'Saves',tackleattempts:'Tackles attempted',tacklesmade:'Tackles won'},Attacking:{shots:'Total shots',assists:'Assists',passattempts:'Pass attempts',passesmade:'Completed passes'}};
  return <>
    <h2>Match <i>statistics</i></h2>
    <div className="mp-teams"><Team team={match.team[0]}/><i>vs</i><Team team={match.team[1]}/></div>
    {stats?.eaScore?.some((g,i)=>g!==match.fullTime[i])&&<p className="mp-warning">Recorded score {stats.eaScore.join(' – ')} · Official result {match.fullTime.join(' – ')}</p>}
    <div className="match-grid">
      <section><h2>Shooting</h2>
        <div className="shot-map"><svg viewBox="0 0 500 220" aria-hidden="true">
          <path fill="#31563a" d="M0 170H500V220H0Z"/>
          <path fill="none" stroke="white" strokeWidth="3" d="M90 170V60H410V170Z M90 170L0 220M410 170L500 220M175 170L150 200H350L325 170"/>
        </svg><strong>{match.fullTime[0]}</strong><span>Goals</span><strong>{match.fullTime[1]}</strong></div>
        {paired('shots')?<Metrics totals={totals} fields={{shots:'Total shots'}}/>:<p>Shot totals unavailable</p>}
      </section>
      {Object.entries(fields).map(([title,keys])=>(Object.keys(keys).some(paired)||(title==='Defending'&&paired('redcards')))&&<section key={title}>{Object.keys(keys).some(paired)&&<h2>{title}</h2>}<Metrics totals={totals} fields={keys}/>
        {title==='Defending'&&paired('redcards')&&<><h2>Discipline</h2><Metrics totals={totals} fields={{redcards:'Red cards'}}/></>}</section>)}
      {paired('passesmade')&&totals.some(t=>t.passesmade>0)&&<section><Pitch totals={totals}/></section>}
    </div>
    {!totals&&<p>Match statistics unavailable</p>}
  </>;
}

export function Matchday({match,previous,round}){
  const played=hasScore(match);
  const {stats,lineups}=played?matchStats(match):{lineups:[]};
  const [tab,setTab]=useState('Lineups');
  const table=matchTable(match);
  return <div className="mp-panel match-tabs">
    <div className="mp-switch">{['Lineups','Stats','Table','Scores'].map(label=>
      <button key={label} aria-pressed={tab===label} onClick={()=>setTab(label)}>{label}</button>)}</div>
    {tab==='Lineups'&&<Lineups match={match} stats={stats} lineups={lineups} played={played}/>}
    {tab==='Stats'&&(played?<Statistics match={match} stats={stats}/>:<p role="status">ยังไม่มีสถิติของนัดนี้ สถิติจะแสดงเมื่อได้รับข้อมูลการแข่งขัน</p>)}
    {tab==='Table'&&(table?<Standings match={match} table={table}/>:<p>ยังไม่มีตารางคะแนนสำหรับรายการนี้</p>)}
    {tab==='Scores'&&<Fixture match={match} previous={previous} round={round}/>}
  </div>;
}
