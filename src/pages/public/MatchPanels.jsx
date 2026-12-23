import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import PlayerPortrait from '../../components/ui/PlayerPortrait';
import { useSquad } from '../../hooks/queries/usePlayerQueries';
import { Team, Stats } from '../../components/MatchParts';
import { clubId, format, getStandings, hasScore } from '../../services/fixtures';
import { matchStats, ordered } from '../../services/matchStats';
import { readLineup } from '../../repositories/clubFeed';
import { matchLineups, recordedTotals } from '../../services/lineups.mjs';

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

function Standings({match}) {
  const {data=[],isLoading,isError,refetch} = useQuery({
    queryKey:['ft','standings'],queryFn:getStandings,staleTime:60000,refetchInterval:60000,retry:1,
  });
  return <section>
    <span className="fc-kicker">FT Leagues</span>
    <h2>League <i>table</i></h2>
    <p>{match.tnm.fullName} · Latest standings</p>
    {isError && <button onClick={()=>refetch()}>Standings unavailable · Retry</button>}
    {data.length ? <table className="mp-standings">
      <thead><tr><th>#</th><th>Team</th><th>P</th><th>GD</th><th>PTS</th></tr></thead>
      <tbody>{data.map((row,i)=><tr key={row.club._id} className={match.team.some(t=>t?._id===row.club._id)?'mp-highlight':''}>
        <td>{i+1}</td><th>{row.club.name}</th><td>{row.played}</td><td>{row.gd>0?'+':''}{row.gd}</td><td>{row.points}</td>
      </tr>)}</tbody>
    </table> : !isError && <p>{isLoading?'Loading…':'No standings yet.'}</p>}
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
    <Standings match={match}/>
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

function LineupPlayer({p,team,squad}) {
  const name = p.playername.toLowerCase();
  const matches = team._id === clubId ? squad.filter(member=>member.name.toLowerCase()===name) : [];
  const member = matches.length === 1 ? matches[0] : null;
  const portrait = member?.photo_url ? {...member,shirt_number:p.number ?? member.shirt_number} : {name:p.playername, photo_url:p.photo};
  return <div className="mp-player">
    <PlayerPortrait player={portrait}/>
    <div><small>{p.pos}</small><strong>
      {p.number != null && <span className="mp-number">{p.number}.</span>}{p.playername}
    </strong></div>
    <small>{+p.goals>0 && p.goals+' G '}{+p.assists>0 && p.assists+' A'}</small>
    <b>{p.rating!=null && String(p.rating).trim() && Number.isFinite(+p.rating) ? Number(p.rating).toFixed(2) : '—'}</b>
  </div>;
}

function Sidebar({match,stats,round,lineups,loading,failed}) {
  const {data:squad=[]} = useSquad();
  const [scores,setScores] = useState(false);
  const [side,setSide] = useState(match.team.findIndex(t=>t?._id===clubId));
  const players = ordered(stats?.squads?.[side] ?? []);
  const lineup=lineups[side];
  const renderPlayer=(p,i)=><LineupPlayer key={i} p={p} team={match.team[side]} squad={squad}/>;
  return <section>
    <div className="mp-switch">
      <button aria-pressed={!scores} onClick={()=>setScores(false)}>Lineups</button>
      <button aria-pressed={scores} onClick={()=>setScores(true)}>Scores</button>
    </div>
    {scores ? <><h2>Matchday <i>{match.matchDay}</i></h2><p>Other fixtures · Bangkok time</p><Scores round={round}/></> : <>
      <div className="mp-switch mp-clubs">{match.team.map((t,i)=>
        <button key={i} aria-pressed={side===i} onClick={()=>setSide(i)} aria-label={t?.name || "TBC"}><Team team={t} badgeOnly/>{t?.abb || "TBC"}</button>)}</div>
      <h2>{match.team[side]?.name}</h2>
      {lineup ? <>
        <p>FT Leagues · Lineup{players.length ? ' / EA Clubs · Rating' : ''}</p>
        <div className="mp-unit"><h3>Starting XI</h3>
          {lineup.formation && <span>Formation {lineup.formation}</span>}
        </div>
        {lineup.starters.map(renderPlayer)}
        {lineup.subs.length>0 && <>
          <div className="mp-unit"><h3>Substitutes</h3><span>{lineup.subs.length}</span></div>
          {lineup.subs.map(renderPlayer)}
        </>}
      </> : loading ? <p role="status">Loading lineups…</p> : players.length ? <>
        <p>EA Clubs · {players.length} recorded players · Rating</p>
        {players.some(p=>p.number!=null) && <p>Shirt numbers · FT tournament squad</p>}
        {players.map(renderPlayer)}
      </> : <p>{failed?'Lineup temporarily unavailable.':'Lineup unavailable for this match.'}</p>}
    </>}
  </section>;
}

export function Matchday({match,previous,round}) {
  const stats = matchStats(match);
  const query=useQuery({
    queryKey:['ft-lineup',match.matchId],
    queryFn:({signal})=>readLineup(match.matchId,signal),
    staleTime:60000,refetchInterval:60000,retry:1,
    enabled:!Object.hasOwn(match,'demoLineup'),
  });
  const lineups=matchLineups(match,Object.hasOwn(match,'demoLineup') ? match.demoLineup : query.data,stats);
  const club=lineups[match.team.findIndex(t=>t?._id===clubId)];
  const totals=stats && recordedTotals(stats);
  return <>
    <div className="mp-columns">
      <div>
        <section>
          <div className="mp-teams"><Team team={match.team[0]}/><i>vs</i><Team team={match.team[1]}/></div>
          {totals ? <>
            {stats.eaScore?.some((g,i)=>g!==match.fullTime[i]) &&
              <p className="mp-warning">EA game {stats.eaScore.join(' – ')} · Official result {match.fullTime.join(' – ')} (FT Leagues)</p>}
            <Pitch totals={totals}/>
            <p>EA Clubs · Recorded player totals</p>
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
            <p>{match.reportsError ? 'Player stats temporarily unavailable' : 'FT Leagues · No verified EA stats for this match.'}</p>
          </>}
        </section>
        {!stats && <Performance match={match} previous={previous}/>}
      </div>
      <Sidebar match={match} stats={stats} round={round} lineups={lineups} loading={query.isLoading} failed={query.isError}/>
    </div>
    <Stats match={match} lineup={club && [...club.starters,...club.subs]}/>
  </>;
}
