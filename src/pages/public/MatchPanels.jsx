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
      return <div key={key}><b data-lead={a>b}>{a}</b><span>{label}</span><b data-lead={b>a}>{b}</b></div>;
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
        <small>Last five · Latest right</small>
      </div>)}
      <Metrics totals={totals} fields={{wins:'Won',draws:'Drawn',losses:'Lost',scored:'Goals scored',against:'Goals conceded'}}/>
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

export function Fixture({match,previous,round}) {
  const opponent = match.team.find(t=>t?._id!==clubId);
  const meetings = previous.filter(g=>match.team.every(t=>t?._id && g.team.some(other=>other?._id===t._id)));
  const history = record({_id:clubId}, meetings);
  return <div className="mp-columns mp-fixture">
    <div>
      <section>
        <h2>Head <i>to head</i></h2>
        <p>SWOOSH U18 vs {opponent?.name || 'TBC'} · This competition</p>
        <div className="mp-history">{Object.entries({played:'Played',wins:'Won',losses:'Lost',draws:'Drawn'}).map(([key,label])=>
          <div key={key}><b>{history[key]}</b>{label}</div>)}</div>
        {meetings.length > 0 && <Scores round={meetings}/>}
      </section>
      <Performance match={match} previous={previous}/>
      <section className="mp-round"><h2>Matchday <i>{match.matchDay}</i></h2><p>Other fixtures · Bangkok time</p><div tabIndex={0} aria-label="Other fixtures" className="mp-scroll"><Scores round={round}/></div></section>
    </div>
    <Standings match={match} table={matchTable(match)}/>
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

function Formation({match,lineups,squad,active,choose}) {
  const halves=match.team.map((_,i)=>ranks(lineups[i]));
  if (!halves.some(rows=>rows.length)) return null;
  return <div className="mp-field">
    <svg viewBox="0 0 400 540" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
 <path d="M8 8H392V532H8Z M8 270H392M85 8V84H315V8M145 8V39H255V8M85 532V456H315V532M145 532V501H255V532 M165 84Q200 119 235 84M165 456Q200 421 235 456"/>
 <circle cx="200" cy="270" r="50"/><circle cx="200" cy="270" r="3"/></svg>
    {halves.map((rows,i)=><div className="mp-half" data-club={match.team[i]?._id===clubId} key={i}>
      {!rows.length && <small>Formation unavailable</small>}
      {rows.map((row,j)=><div key={j}>{row.map((p,k)=>
        <button key={k} title={p.playername} aria-label={p.playername+' '+(p.number??p.pos)}
          aria-pressed={active===p} onClick={()=>choose(i,p)}>
          {match.team[i]?._id===clubId && <PlayerPortrait player={portraitFor(p,match.team[i],squad)}/>}
          <b>{p.number??(p.pos||'—')}</b>
        </button>)}</div>)}
    </div>)}
  </div>;
}

function Sidebar({match,stats,round,lineups,loading,failed}) {
  const {data:squad=[]} = useSquad();
  const table=matchTable(match);
  const [tab,setTab]=useState('Lineups');
  const visibleTab=tab==='Table' && !table ? 'Lineups' : tab;
  const [side,setSide] = useState(match.team.findIndex(t=>t?._id===clubId));
  const players = ordered(stats?.squads?.[side] ?? []);
  const lineup=lineups[side];
  const [picked,setPicked]=useState(null);
  const roster=lineup ? [...lineup.starters,...lineup.subs] : players;
  const active=roster.find(p=>p.playername===picked) ?? roster[0];
  function choose(i,p) {
    setSide(i);
    setPicked(p?.playername);
  }
  const renderPlayer=(p,i)=><LineupPlayer key={i} p={p} selected={active===p} onSelect={()=>choose(side,p)} team={match.team[side]} squad={squad}/>;
  return <section className="mp-panel">
    <div className="mp-switch">
      {['Lineups','Scores',...(table?['Table']:[])].map(label=>
        <button key={label} aria-pressed={visibleTab===label} onClick={()=>setTab(label)}>{label}</button>)}
    </div>
    {visibleTab==='Table' ? <Standings match={match} table={table}/> : visibleTab==='Scores' ? <><h2>Matchday <i>{match.matchDay}</i></h2><p>Other fixtures · Bangkok time</p><Scores round={round}/></> : <>
      <div className="mp-switch mp-clubs">{match.team.map((t,i)=>
        <button key={i} aria-pressed={side===i} onClick={()=>choose(i)} aria-label={t?.name || "TBC"}><Team team={t} badgeOnly/><span>{t?.name || "TBC"}<small>{lineups[i]?.formation}</small></span></button>)}</div>
      <Formation match={match} lineups={lineups} squad={squad} active={active} choose={choose}/>
      {active && <div className="mp-focus">
        <b>{active.number!=null && '#'+active.number}</b> {active.playername} · {active.pos}
        {active.rating!=null && <strong>Rating {active.rating}</strong>}
      </div>}
      {lineup ? <>
        <div className="mp-unit"><h3>Starting XI</h3>
          {lineup.formation && <span>Formation {lineup.formation}</span>}
        </div>
        {lineup.starters.map(renderPlayer)}
        {lineup.subs.length>0 && <>
          <div className="mp-unit"><h3>Substitutes</h3><span>{lineup.subs.length}</span></div>
          {lineup.subs.map(renderPlayer)}
        </>}
      </> : loading ? <p role="status">Loading lineups…</p> : players.length ? <>
        {players.map(renderPlayer)}
      </> : <p>{failed?'Lineup temporarily unavailable.':'Lineup unavailable for this match.'}</p>}
    </>}
  </section>;
}

export function Matchday({match,previous,round}) {
  const {stats,lineups}=matchStats(match);
  const recorded=stats && recordedTotals(stats);
  const totals=recorded && Object.keys(recorded[0]).some(k=>Number.isFinite(recorded[1][k])) ? recorded : null;
  return <>
    <div className="mp-columns">
      <div>
        <h2>Match <i>statistics</i></h2>
        <section>
          <div className="mp-teams"><Team team={match.team[0]}/><i>vs</i><Team team={match.team[1]}/></div>
          {totals ? <>
            {stats.eaScore?.some((g,i)=>g!==match.fullTime[i]) &&
              <p className="mp-warning">Recorded score {stats.eaScore.join(' – ')} · Official result {match.fullTime.join(' – ')}</p>}
            <Pitch totals={totals}/>
            {Object.entries({
              Attack:{shots:'Total shots',assists:'Assists'},
              Passing:{passattempts:'Attempted',passesmade:'Completed'},
              Defence:{tackleattempts:'Tackles attempted',tacklesmade:'Tackles won',saves:'Saves',redcards:'Red cards'}
            }).map(([title,fields])=>Object.keys(fields).some(k=>totals.every(t=>Number.isFinite(t[k]))) && <details open key={title}>
              <summary>{title}</summary><Metrics fields={fields} totals={totals}/>
            </details>)}
          </> : <>
            <h2>Full <i>time</i></h2>
            <Metrics totals={match.fullTime.map(goals=>({goals}))} fields={{goals:'Goals'}}/>
            <p>{stats ? 'Team comparison unavailable' : 'Match statistics unavailable'}</p>
          </>}
        </section>
        {!stats && <Performance match={match} previous={previous}/>}
      </div>
      <Sidebar match={match} stats={stats} round={round} lineups={lineups} loading={match.lineupLoading} failed={match.lineupFailed}/>
    </div>
  </>;
}
