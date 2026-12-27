import { useState } from 'react';


// Shots, completed passes, attempts, tackles won, attempts. Synthetic match data.
const details = {
  '18 Dec':[3,24,28,3,4], '14 Dec':[1,19,20,1,3],
  '08 Dec':[4,30,36,2,3], '03 Dec':[2,14,20,1,4],
  '26 Nov':[1,22,24,2,2], '17 May':[0,20,22,1,2],
  '12 May':[5,26,30,2,3], '05 May':[2,11,17,0,3]
};

function Rate({label, made, total}) {
  const value = total ? Math.round(100*made/total) : null;
  return <div className="rate">
    <div style={{'--sweep':(value ?? 0)+'%'}}><b>{value == null ? '—' : value+'%'}</b></div>
    <span>{label}<em>{made} / {total}</em></span>
  </div>;
}

export default function Statistics({player, rows, average, competitions, games, seasons, season, cup, onSeason}) {
  const [perGame, setPerGame] = useState(false);
  const [shots,passes,attempts,won,tackles]=[0,1,2,3,4].map(i=>rows.reduce((n,r)=>n+details[r[0]][i],0));
  const total=i=>rows.reduce((n,r)=>n+r[i],0);
  const goals=total(6), assists=total(7);
  const scoring = [['Goals',goals],['Assists',assists],['Total shots',shots],['Passes made',passes],['Tackles won',won],['Goal contributions',goals+assists]];
  return <><section className="statistics" aria-live="polite">
    <div className="apps"><h3>Appearances</h3>
      {[['Matches played',rows.length],['Wins',rows.filter(r=>r[4]>r[5]).length],['Draws',rows.filter(r=>r[4]===r[5]).length],['Losses',rows.filter(r=>r[4]<r[5]).length]].map(([label,n])=><div key={label}>{label}<b>{n}</b></div>)}
    </div>
    <div className="output"><div className="performance-head"><h3>Performance</h3>
      <div>{["Total","Per match"].map((label,i)=><button key={label} aria-pressed={perGame===!!i} onClick={()=>setPerGame(!!i)}>{label}</button>)}</div>
    </div><div>{scoring.map(([label,n])=><div key={label}><b>{perGame ? (rows.length ? (n/rows.length).toFixed(2) : "—") : n}</b>{label}</div>)}</div></div>
    <div className="finishing"><div><h3>Attack</h3>
      <div>Goals per match <b>{rows.length?(goals/rows.length).toFixed(2):'—'}</b></div>
      <div>Shot conversion <b>{shots?Math.round(100*goals/shots)+'%':'—'}</b></div>
      <div>Avg. rating <b>{average}</b></div>
    </div></div>
    <div className="accuracy"><h3>Passing &amp; tackling</h3>
      <div><Rate label="Pass accuracy" made={passes} total={attempts}/><Rate label="Tackle success" made={won} total={tackles}/></div>
    </div>
  </section>
  <MatchStats key={season+"-"+cup} rows={rows} competitions={competitions} average={average}/>
  <section id="career" className="career-grid">
    <PositionMap player={player}/>
    <Career games={games} seasons={seasons} season={season} onSeason={onSeason} cup={cup} competition={competitions[cup]}/>
  </section>
  </>;
}

function result(a,b) {
  return a===b ? 'D' : a>b ? 'W' : 'L';
}

function Rating({value}) {
  const tone = value == null ? 'pending' : value>=9 ? 'blue' : value>=7 ? 'green' : 'amber';
  return <b className={'grade '+tone}>{value?.toFixed(1) ?? '—'}</b>;
}


// Recorded line-up position, independent of the player's preferred position.
const roles={'18 Dec':'CM','14 Dec':'CAM','08 Dec':'CM','03 Dec':'CM','26 Nov':'CAM','17 May':'CM','12 May':'CM','05 May':'CAM'};
function MatchStats({rows, competitions, average}) {
  const [filter,setFilter]=useState('All');
  const [page,setPage]=useState(0);
  const filtered=rows.filter(r=>filter==='All'||result(r[4],r[5])===filter);
  const size=10;
  const visible=filtered.slice(page*size,(page+1)*size);
  return <section id="form" className="panel">
    <div className="panel-head"><h3>Match stats</h3>
      <span>Season rating <b>{average}</b> · {rows.filter(r=>r[8]!=null).length}/{rows.length} rated</span>
    </div>
    <div className="results-filter">{[['All','All results'],['W','Wins'],['D','Draws'],['L','Losses']].map(([key,label])=>
      <button key={key} aria-pressed={filter===key} onClick={()=>{setFilter(key);setPage(0)}}>{label}</button>)}</div>
    <div className="stats-scroll" tabIndex={0} role="region" aria-label="Match stats">
      <table><thead><tr>{['Date','Opponent','Result','Pos','Goals','Assists','Shots','Passes','Tackles','Rating'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{visible.map(([date,team,,c,a,b,g,ast,r,source])=>{
          const [shots,passes,attempts,won,tackles]=details[date];
          const outcome=result(a,b);
          return <tr key={date}>
            <td>{date}</td><td><strong>{team}</strong><em>{competitions[c]}</em></td>
            <td><b className={'outcome '+outcome}>{outcome}</b> {a} – {b}</td>
            <td>{roles[date]}</td>
            <td>{g}</td><td>{ast}</td><td>{shots}</td><td>{passes}/{attempts}</td><td>{won}/{tackles}</td>
            <td><Rating value={r}/><em>{r==null?'รอคะแนน':source}</em></td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {!visible.length && <p>ไม่มีนัดที่ตรงกับตัวกรอง</p>}
    <div className="stats-foot"><span>{filtered.length} matches · สกอร์ฝั่ง Swoosh อยู่ซ้าย</span>
      {filtered.length>size && <div><button disabled={!page} onClick={()=>setPage(page-1)}>← Previous</button><button disabled={(page+1)*size>=filtered.length} onClick={()=>setPage(page+1)}>Next →</button></div>}
    </div>
  </section>;
}

const coords={GK:[50,91],CB:[50,76],LB:[16,73],RB:[84,73],CDM:[50,64],CM:[50,50],CAM:[50,32],LM:[15,50],RM:[85,50],LW:[16,20],RW:[84,20],ST:[50,11]};
function PositionMap({player}) {
  const positions=[player.position,player.secondary_position].filter((p,i,all)=>p&&all.indexOf(p)===i);
  return <article className="panel map">
    <div><h3>Position map</h3>
      {positions.map((pos,i)=><div key={pos}><em>{i?'Secondary':'Primary'}</em><b>{pos}</b></div>)}
    </div>
    <div className="pitch" aria-hidden="true">
      <svg viewBox="0 0 140 200" fill="none" stroke="currentColor">
        <path d="M0 100H140M29 0V30H111V0M49 0V12H91V0M29 200V170H111V200M49 200V188H91V200"/>
        <circle cx="70" cy="100" r="20"/><path d="M55 30Q70 46 85 30M55 170Q70 154 85 170"/>
      </svg>
      {positions.map((pos,i)=>coords[pos]&&<b key={pos} className={i?'secondary':''} style={{left:coords[pos][0]+'%',top:coords[pos][1]+'%'}}>{pos}</b>)}
    </div>
  </article>;
}

function Career({games,seasons,season,cup,competition,onSeason}) {
  const history=games.filter(r=>cup===-1||r[3]===cup);
  function cells(list) {
    const sum=i=>list.reduce((n,r)=>n+r[i],0);
    return <><td>{list.length}</td><td>{sum(6)}</td><td>{sum(7)}</td></>;
  }
  return <article className="panel career">
    <div className="panel-head"><h3>Career</h3><span>Swoosh · {competition || 'All competitions'}</span></div>
    <table><thead><tr><th>Season</th><th>Apps</th><th>Goals</th><th>Assists</th></tr></thead>
      <tbody>{seasons.map((label,i)=>{
        const list=history.filter(r=>r[2]===i);
        return list.length>0 && <tr key={label}><td><button aria-pressed={season===i} onClick={()=>{onSeason(i);document.getElementById('statistics').scrollIntoView()}}>{label} ↗</button></td>{cells(list)}</tr>;
      })}</tbody>
      <tfoot><tr><th>Total</th>{cells(history)}</tr></tfoot>
    </table>
  </article>;
}

