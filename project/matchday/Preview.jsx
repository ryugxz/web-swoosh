import {useState} from 'react';

import crest from '../../src/assets/images/logo-swoosh.png';
import fallback from '../../src/assets/images/player-portrait-stats.png';
import './style.css';
import './results.css';

const fixtures = [
  {name:'Northport FC', code:'NFC', day:19, score:'2 – 1', ea:'2 – 1', time:'22:47', state:'Matched'},
  {name:'Atlas United', code:'ATU', day:16, score:'3 – 0', ea:'1 – 1', time:'22:51', state:'Review'},
  {name:'Eastvale City', code:'EVC', day:12, score:'1 – 0', state:'Waiting'},
];
const players = [
  [1,'Kite','GK',7.3],[2,'Finch','RB',7.1],[5,'Reed','CB',7.2],[6,'Lake','CB',7.5],[3,'Sage','LB',6.9],
  [8,'Orbit','CM',7.8],[4,'Echo','DM',7.2],[10,'Sol','CM',8.2],
  [7,'Nova','RW',7.7],[9,'Blaze','ST',8.6],[11,'Moss','LW',7.4],[15,'Sky','CB'],[17,'Jet','ST']
];

const states = {Matched:'จับคู่อัตโนมัติ',Review:'สกอร์ไม่ตรงกัน',Waiting:'รอข้อมูล EA',Hold:'พักสถิติไว้',Manual:'เลือกโดยแอดมิน'};
function Badge({match}){
  return match ? <span className="badge" data-code={match.code}>{match.code}</span> : <img src={crest} alt="Swoosh"/>;
}
const sheets=import.meta.glob('../../src/assets/images/roster/team-*.webp',{eager:true,import:'default'});
const visitors='Vale Rush Stone Cedar Ash Blue Rowan Vega Rain Finn Storm River Frost'.split(' ');
const roles=['Goalkeeper',...Array(4).fill('Defender'),...Array(3).fill('Midfielder'),...Array(3).fill('Forward'),'Defender','Forward'];
function Portrait({i,away}){
  if(away || i>=11) return <img className="face" src={fallback} alt=""/>;
  const url=sheets['../../src/assets/images/roster/team-'+Math.floor(i/4)+'.webp'];
  return <span className="face" style={{backgroundImage:'url('+url+')',backgroundPosition:(i%2?'100%':'0')+' '+(i%4>=2?'78%':'0')}}/>;
}
function squad(away,review){
  return players.map(([number,name,pos,rating],i)=>{
    const goals=Number(i===9 || (!away && !review && i===8));
    const assists=Number(i===7 || (!away && !review && i===5));
    const made=(away?6:10)+(i*7)%12-(review?2:0);
    const won=i===0?0:i%3;
    return {i,number,name:away?visitors[i]:name,pos,role:roles[i],goals,assists,
      rating:rating && Number((rating-(away?0.4:0)-(review?0.2:0)).toFixed(2)),
      shots:goals*2+Number(i>=5 && i%2===0),made,passes:made+1+i%4,
      won,tackles:won+i%4,saves:i===0?(away&&!review?4:3):0,cards:0};
  });
}
function Comparison({teams,match}){
  const total=key=>teams.map(team=>team.slice(0,11).reduce((sum,p)=>sum+p[key],0));
  const [home,away]=total('made');
  const share=100*home/(home+away);
  const sections=[
    ['Attack',[['Total shots','shots'],['Assists','assists']]],
    ['Passing',[['Attempted','passes'],['Completed','made']]],
    ['Defence',[['Tackles attempted','tackles'],['Tackles won','won'],['Saves','saves'],['Red cards','cards']]]
  ];
  return <>
    <div className="clubs"><div><Badge/>SWOOSH U18</div><i>vs</i><div><Badge match={match}/>{match.name}</div></div>
    <h2>Completed <i>pass share</i></h2>
    <svg className="share" viewBox="0 0 400 210" aria-hidden="true">
      <rect width={4*share} height="210" fill="#b88e46"/>
      <g stroke="#fff9" fill="none" strokeWidth="1.4">
        <path d="M200 0V210 M0 45H65V165H0 M0 75H22V135H0 M400 45H335V165H400 M400 75H378V135H400 M65 83Q90 105 65 127 M335 83Q310 105 335 127"/>
        <circle cx="200" cy="105" r="35"/><circle cx="200" cy="105" r="2"/>
      </g>
    </svg>
    <div className="compare"><strong>{share.toFixed(1)}%</strong>Completed passes<strong>{(100-share).toFixed(1)}%</strong></div>
    <p>EA Clubs · Recorded player totals</p>
    {sections.map(([title,rows])=><details key={title} open><summary>{title}</summary>{rows.map(([label,key])=>{
      const [a,b]=total(key);
      return <div key={key} className="compare"><strong className={a>b?'lead':''}>{a}</strong>{label}<strong className={b>a?'lead':''}>{b}</strong></div>;
    })}</details>)}
  </>;
}
function Lineups({match,teams,visible}){
  const [scores,showScores]=useState(false);
  const [side,setSide]=useState(0);
  return <section className="lineups">
    <div className="options">{['Lineups','Scores'].map((label,i)=><button key={label} aria-pressed={scores===!!i} onClick={()=>showScores(!!i)}>{label}</button>)}</div>
    {scores ? <><h2>Matchday <i>results</i></h2>{[['SWOOSH U18',match.score,match.name],['Hill FC','1 – 0','Lake City'],['Coast FC','2 – 2','Union']].map(([a,s,b])=><div className="other" key={a}>{a}<b>{s}</b>{b}</div>)}</> :
    <>
      <div className="options sides">{['SWO',match.code].map((label,i)=><button key={label} aria-pressed={side===i} onClick={()=>setSide(i)}><Badge match={i?match:null}/>{label}</button>)}</div>
      <h2>{side?match.name:'SWOOSH U18'}</h2>
      <p>FT Leagues · Lineup {visible?' / EA Clubs · Rating':''}</p>
      <div className="unit"><h3>Starting XI</h3><span>Formation 4-3-3</span></div>
      {teams[side].map(p=><div key={p.number}>
        {p.i===11 && <div className="unit"><h3>Substitutes</h3><b>02</b></div>}
        <div className="person"><i>{p.number}</i><Portrait i={p.i} away={side}/>
          <div><small>{p.role}</small>{p.name}</div>
          {visible && p.rating && <><span>{p.goals?'1 G ':''}{p.assists?'1 A':''}</span><b>{p.rating.toFixed(2)}</b></>}
        </div>
      </div>)}
    </>}
  </section>;
}
const fields=['Player','Position','Rating','Goals','Assists','Shots','Passes','Tackles','Saves'];
function Stats({team}){
  const [sort,setSort]=useState('position');
  const rows=team.slice(0,11);
  if(sort!=='position') rows.sort((a,b)=>b[sort]-a[sort]);
  return <section className="stats">
    <header><div><small>SWOOSH U18 · EA CLUBS</small><h2>Player <i>stats</i></h2></div>
      <select value={sort} onChange={e=>setSort(e.target.value)} aria-label="เรียงสถิติ">
        <option value="position">By position</option><option value="rating">Highest rating</option>
        <option value="goals">Most goals</option><option value="assists">Most assists</option>
      </select>
    </header>
    <table><thead><tr>{fields.map(label=><th key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(p=><tr key={p.number}>
        <th scope="row"><div><Portrait i={p.i}/><i>{p.number}</i>{p.name}</div></th>
        {[p.role,p.rating.toFixed(2),p.goals,p.assists,p.shots,p.made+'/'+p.passes,p.won+'/'+p.tackles,p.saves].map((value,i)=>
          <td key={fields[i+1]} data-label={fields[i+1]}>{i===1?<b className={p.rating>=8?'high':''}>{value}</b>:value}</td>)}
      </tr>)}</tbody>
    </table>
  </section>;
}
function Centre({match,visible}){
  const review=match.state==='Review';
  const teams=[squad(false,review),squad(true,review)];
  return <div className="result">
    <div className="banner"><div className="glass">
      <div>{['SWOOSH U18',match.name].map((name,i)=><div className="team" key={name}><Badge match={i?match:null}/>{name}<i>{match.score.split(' – ')[i]}</i></div>)}</div>
      <div className="meta"><small>FULL TIME</small><strong>Swoosh Invitational</strong>Matchday {match.day===19?14:match.day===16?13:12} · {match.day} December 2026<br/>KO 22:30 ICT</div>
    </div></div>
    <div className="report">
      <section>
        {visible && review && <p className="notice">สถิติจากเกม EA ที่จบ 1 – 1 ผลทางการของ FT คือ 3 – 0</p>}
        {visible ? <Comparison match={match} teams={teams}/> : <div className="empty"><h3>รอการยืนยันสถิติ</h3>ดูผลการแข่งขันและรายชื่อตัวจริงจาก FT Leagues ได้แล้ว</div>}
      </section>
      <Lineups match={match} teams={teams} visible={visible}/>
    </div>
    {visible && <Stats team={teams[0]}/>}
  </div>;
}
export default function Preview(){
  const [admin,setAdmin]=useState(location.hash==='#admin');
  const [index,choose]=useState(0);
  const [changes,change]=useState({});
  const stateFor=i=>changes[i] || fixtures[i].state;
  const match=fixtures[index], status=stateFor(index);
  const visible=['Matched','Manual'].includes(status);
  const update=s=>change({...changes,[index]:s});
  return <main className={admin?"":"public"}>
    <nav><a href="/project/">← Office</a><small>01.2 · ข้อมูลจำลอง</small>
      <button aria-pressed={!admin} onClick={()=>setAdmin(false)}>Match Centre</button>
      <button aria-pressed={admin} onClick={()=>setAdmin(true)}>Admin</button>
    </nav>
    <header className="heading"><h1>Match <i>{admin?'Sync':'Centre'}</i></h1>
      <select aria-label="เลือกคู่แข่งขัน" value={index} onChange={e=>choose(Number(e.target.value))}>
        {fixtures.map((m,i)=><option key={m.code} value={i}>{m.day} Dec · {m.name}</option>)}
      </select>
    </header>
    {!admin ? <Centre key={index} match={match} visible={visible}/> :
      <div className="panels admin">
        <section><header><h2>Results</h2><b>FT Leagues · 3 นัด</b></header>
          {fixtures.map((m,i)=><button className="fixture" aria-pressed={i===index} key={m.code} onClick={()=>choose(i)}>
            <Badge match={m}/><span>{m.name}<small>{m.day} DEC · HOME</small></span>
            <strong>{m.score}</strong><span className={'status '+stateFor(i)}>{stateFor(i)}</span>
          </button>)}
          <p>เวลาไทย · SWOOSH U18 เป็นเจ้าบ้านทั้ง 3 นัด</p>
        </section>
        <section>
          <header><h2>{match.name}</h2><b aria-live="polite">{states[status]}</b></header>
          <div className="metric">FT · 22:30<strong>{match.score}</strong></div>
          <div className="metric">EA · {match.time || 'รอเกม'}<strong>{match.ea || '—'}</strong></div>
          <p>FT · ตัวจริง 11 คน และสำรอง 2 คน</p>
          <p>{match.ea ? 'EA · friendlyMatch ทั้งสองทีมตรงกัน เริ่มห่างจากกำหนด '+(Number(match.time.slice(-2))-30)+' นาที' : 'ยังไม่พบเกม EA ที่ตรงกับคู่นี้ ลองตรวจอีกครั้งหลังซิงก์รอบถัดไป'}</p>
          {match.state==='Review' && <p className="notice">สกอร์ต่างกัน หากเลือกเกมนี้จะใช้เฉพาะสถิติ EA และคงผล FT ที่ 3 – 0</p>}
          {match.ea && <div className="actions">
            <button aria-pressed={status===match.state} onClick={()=>update(match.state)}>Auto</button>
            <button aria-pressed={status==='Hold'} onClick={()=>update('Hold')}>พักสถิติ</button>
            <button aria-pressed={status==='Manual'} onClick={()=>update('Manual')}>ใช้สถิติ EA</button>
          </div>}
          <p aria-live="polite">{visible?'แสดงสถิติ EA พร้อมผล FT':'แสดงเฉพาะผลและรายชื่อจาก FT'}</p>
          <button className="view" onClick={()=>setAdmin(false)}>ดู Match Centre →</button>
          <p>การเลือกนี้มีผลในตัวอย่างจนกว่าจะรีเฟรช</p>
        </section>
      </div>}
  </main>;
}
