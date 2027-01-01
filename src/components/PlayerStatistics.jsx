import {ScoreSummary,Groups} from './ProfileNumbers';
import ArrowUpRight from './ArrowUpRight.jsx'
import { positionSummary } from '../services/positionSummary.mjs';
import CompetitionOptions from './CompetitionOptions';
import { useQuery } from '@tanstack/react-query';
import { clubId, fixturesQuery, currentSeason } from '../services/fixtures.js';
import crest from '../assets/images/logo-swoosh.png';
import { useState } from 'react';
import { initialSelection, metric, playerGames, rate } from '../services/playerSeasonStats.mjs';
import '../styles/season-profile.css';

const outcomes={All:'All results',W:'Wins',D:'Draws',L:'Losses'};
const metrics={goals:'Goals',assists:'Assists',shots:'Total shots',completed:'Passes made',won:'Tackles won',contributions:'Goal contributions'};
const missing='—';
const coverage=(n,total)=>n<total?' · '+n+'/'+total+' matches':'';
const percent=n=>n==null?missing:n+'%';

function Rate({label,data,apps}){
  return <div className="rate">
    <div style={{'--sweep':(data.percent??0)+'%'}}><b>{percent(data.percent)}</b></div>
    {label}<em>{data.made??missing} / {data.total??missing}{coverage(data.count,apps)}</em>
  </div>;
}

function Summary({rows}){
  const [per,setPer]=useState(false);
  const goals=metric(rows,'goals'),rating=metric(rows,'rating'),conversion=rate(rows,'goals','shots');
  return <section className="statistics">
    <div className="apps"><h3>Swoosh · Appearances</h3>
      <div>Matches played<b>{rows.length}</b></div>
      {['W','D','L'].map(key=><div key={key}>{outcomes[key]}<b>{rows.filter(r=>r.result===key).length}</b></div>)}
    </div>
    <div className="output"><div className="performance-head"><h3>Performance</h3>
      <div>{['Total','Per match'].map((text,i)=><button key={text} aria-pressed={per===!!i} onClick={()=>setPer(!!i)}>{text}</button>)}</div>
    </div><div>{Object.entries(metrics).map(([key,label])=>{
      const m=metric(rows,key);
      return <div key={key}><b>{(per?m.average:m.total)??missing}</b>{label}{m.count<rows.length && <em>{m.count}/{rows.length} matches</em>}</div>;
    })}</div></div>
    <div className="finishing"><div><h3>Attack</h3>
      <div>Goals per match{coverage(goals.count,rows.length)}<b>{goals.average??missing}</b></div>
      <div>Shot conversion{coverage(conversion.count,rows.length)}<b>{percent(conversion.percent)}</b></div>
      <div>Avg. rating{coverage(rating.count,rows.length)}<b>{rating.average??missing}</b></div>
    </div></div>
    <div className="accuracy"><h3>Passing &amp; tackling</h3><div>
      <Rate label="Pass accuracy" data={rate(rows,'completed','passes')} apps={rows.length}/>
      <Rate label="Tackle success" data={rate(rows,'won','tackles')} apps={rows.length}/>
    </div></div>
  </section>;
}

function TeamBadge({id,name,logo}){
  const [failed,setFailed]=useState(false);
  if(id===clubId) return <img className="team-icon swoosh-icon" src={crest} alt={name} title={name}/>;
  const initials=name.split(/\s+/).map(s=>s[0]).join('').slice(0,2).toUpperCase();
  if(logo&&!failed)
    return <img alt={name} title={name} className="team-icon" src={'https://api.ftleagues.com/api/images/clubs/50x50_'+encodeURIComponent(logo)} onError={()=>setFailed(true)}/>;
  const colors={HF:'#007985',AF:'#174fa0',WC:'#00614b',SR:'#87364d',NU:'#862321',EC:'#493ea0'};
  return <svg className="team-icon" viewBox="0 0 32 36" role="img" aria-label={name}>
    <title>{name}</title>
    <path d="M2 4L16 1L30 4V18Q29 29 16 35Q3 29 2 18Z" fill={colors[initials]||'#463e31'} stroke="#e6ca85" strokeWidth="1.5"/>
    <path d="M5 10H27M9 25H23" stroke="#ffdc8d" strokeWidth="2"/>
    <text x="16" y="21" fontSize="12" fontWeight="bold" textAnchor="middle" fill="#fff">{initials}</text>
  </svg>;
}

function ratio(made,total){
  return made==null&&total==null?missing:(made??missing)+' / '+(total??missing);
}

function MatchStats({rows}){
  const [filter,setFilter]=useState('All');
  const filtered=rows.filter(r=>filter==='All'||r.result===filter);
  return <section className="panel match-history">
    <div className="results-filter">{Object.entries(outcomes).map(([key,label])=>
      <button key={key} aria-pressed={filter===key} onClick={()=>{setFilter(key)}}>{label}</button>)}</div>
    <div className="stats-scroll" tabIndex={0} role="region" aria-label="Match stats">
      <table><thead><tr>{['Date','Opponent','Result','Pos','Goals','Assists','Shots','Passes','Tackles','Rating'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{filtered.map(r=><tr key={r.key}>
          <td title={r.title}>{r.date}</td><td><span className="fixture-club" title={r.title}><TeamBadge key={r.opponentLogo} id={r.opponentId} name={r.opponent} logo={r.opponentLogo}/><strong>{r.opponent}</strong></span></td>
          <td><span className="fixture-result"><b className={'outcome '+r.result}>{r.result}</b>{r.scored} – {r.conceded}<Club game={r}/></span></td>
          <td>{r.position||missing}{r.role==='sub_on'&&<em>Sub</em>}</td>
          <td>{r.goals??missing}</td><td>{r.assists??missing}</td><td>{r.shots??missing}</td>
          <td>{ratio(r.completed,r.passes)}</td><td>{ratio(r.won,r.tackles)}</td>
          <td><b className={'grade '+(r.rating==null?'pending':r.rating>=9?'blue':r.rating>=7?'green':'amber')}>{r.rating?.toFixed(1)??missing}</b></td>
        </tr>)}</tbody>
      </table>
    </div>
    {!filtered.length&&<p>ไม่มีนัดที่ตรงกับตัวกรอง</p>}
  </section>;
}

function Club({game}){
  return <TeamBadge key={game.teamLogo} id={game.team} name={game.teamName} logo={game.teamLogo}/>;
}

function clubs(games){
  const groups=new Map();
  for(const game of games){
    if(!groups.has(game.team)) groups.set(game.team,[]);
    groups.get(game.team).push(game);
  }
  return [...groups.values()];
}

function careerCells(rows){
  return <><td>{rows.length}</td>{['goals','assists'].map(key=>{
    const m=metric(rows,key);
    return <td key={key}>{m.total??missing}{m.count<rows.length&&<em>{m.count}/{rows.length}</em>}</td>;
  })}</>;
}

export default function PlayerStatistics({player,data}){
  const {data:calendar=[]}=useQuery(fixturesQuery);
  const active=currentSeason(calendar);
  const games=playerGames(data.games);
  const {seasons,competitions}=data;
  const [choice,setChoice]=useState(null);
  const [byClub,setByClub]=useState(false);
  const {season,tournament}=choice&&seasons.includes(choice.season)&&(!choice.tournament||
    competitions.some(c=>c.id===choice.tournament&&c.season===choice.season))?choice:initialSelection(data,games,active);
  const cups=competitions.filter(c=>c.season===season);
  const rows=games.filter(g=>g.season===season&&(!tournament||g.tournament===tournament));
  const clubRows=rows.filter(g=>g.team===clubId);
  const choose=s=>setChoice({season:s,tournament:''});
  return <>
    <div className="pc" id="statistics">
    <section className="pc-band">
      <div className="pc-tools">
        <label>Season<select value={season} disabled={!seasons.length} onChange={e=>choose(e.target.value)}>
          {seasons.map(s=><option key={s}>{s}</option>)}
        </select></label>
        <label>Competition<select value={tournament} onChange={e=>setChoice({season,tournament:e.target.value})}>
          <option value="">All competitions</option>
          <CompetitionOptions cups={cups} calendar={calendar}/>
        </select></label>
      </div>
    {clubRows.length>0&&<><ScoreSummary label={season} rows={clubRows}/><Groups rows={clubRows}/></>}
    </section>
    <section className="pc-band pc-career"><ScoreSummary label="Career" rows={games}/>
    <h3>Season by season</h3><div className="pc-scroll" tabIndex={0}><table><thead><tr><th>Club</th><th>Season</th><th>Games</th><th>Goals</th><th>Assists</th></tr></thead><tbody>
    {seasons.flatMap(s=>clubs(games.filter(g=>g.season===s)).map(list=><tr key={s+list[0].team}><td>{list[0].teamName}</td><td><button onClick={()=>{choose(s);document.getElementById("statistics").scrollIntoView()}}>{s} ↗</button></td>{careerCells(list)}</tr>))}
    </tbody></table></div></section></div>
    <section className="season-profile">
    {rows.length ? <>
      {clubRows.length ? <details>
        <summary>Performance · {season}</summary>
        <Summary rows={clubRows}/>
      </details> : <p>ยังไม่มีนัดของ Swoosh ในรายการนี้</p>}
      <details>
        <summary>Match stats · {season} ({rows.length})</summary>
        <MatchStats key={season+'/'+tournament} rows={rows}/>
      </details>
    </> : <p role="status">ยังไม่มีนัดที่ยืนยันการลงเล่นในรายการนี้</p>}
    <section className="career-grid">
      <PositionMap player={player} rows={rows}/>
      <article className="panel career">
        <div className="panel-head"><h3>Career</h3><span>All competitions</span></div>
        <div className="career-tabs"><button aria-pressed={byClub} onClick={()=>setByClub(true)}>Club</button>
          <button aria-pressed={!byClub} onClick={()=>setByClub(false)}>Season</button></div>
        {games.length?<table><thead><tr><th>{byClub?"Club":"Season"}</th><th>Apps</th><th>Goals</th><th>Assists</th></tr></thead>
          <tbody>{byClub?clubs(games).map(list=>{
            const count=new Set(list.map(g=>g.season)).size;
            return <tr key={list[0].team}><td><span className="fixture-club"><Club game={list.find(g=>g.teamLogo)||list[0]}/>
              <strong>{list[0].teamName}<em>{count} season{count===1?'':'s'}</em></strong></span></td>{careerCells(list)}</tr>;
          }):seasons.map(s=>{
            const list=games.filter(g=>g.season===s);
            return list.length>0&&<tr key={s}><td><button aria-pressed={season===s&&!tournament} onClick={()=>{choose(s);document.getElementById('statistics').scrollIntoView()}}>{clubs(list).map(group=><Club key={group[0].team} game={group.find(g=>g.teamLogo)||group[0]}/>)} {s} <ArrowUpRight/></button></td>{careerCells(list)}</tr>;
          })}</tbody>
          {!byClub&&<tfoot><tr><th>Total</th>{careerCells(games)}</tr></tfoot>}
        </table>:<p>ยังไม่มีประวัติการลงเล่นที่ยืนยันแล้ว</p>}
      </article>
    </section>
  </section></>;
}

const coords={LF:[25,29],RF:[75,29],LWB:[12,60],RWB:[88,60],CF:[50,21],GK:[50,91],CB:[50,76],LB:[16,73],RB:[84,73],CDM:[50,64],CM:[50,50],CAM:[50,32],LM:[15,50],RM:[85,50],LW:[16,20],RW:[84,20],ST:[50,11]};
function PositionMap({player,rows}) {
  const positions=positionSummary(player,rows);
  return <article className="panel map">
    <div><h3>Position map</h3>
      {positions.map(({pos,kind},i)=><div key={pos} className={kind}>
        {positions[i-1]?.kind!==kind&&<em>{{primary:'Primary',secondary:'Secondary',other:'Also played'}[kind]}</em>}
        <b>{pos}</b>
      </div>)}
    </div>
    <div className="pitch" aria-hidden="true">
      <svg viewBox="0 0 140 200" fill="none" stroke="currentColor">
        <path d="M0 100H140M29 0V30H111V0M49 0V12H91V0M29 200V170H111V200M49 200V188H91V200"/>
        <circle cx="70" cy="100" r="20"/><path d="M55 30Q70 46 85 30M55 170Q70 154 85 170"/>
      </svg>
      {positions.map(({pos,kind})=>coords[pos]&&<b key={pos} className={kind} style={{left:coords[pos][0]+'%',top:coords[pos][1]+'%'}}>{kind==='other' ? null : pos}</b>)}
    </div>
  </article>;
}
