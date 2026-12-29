import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import '../../src/styles/club.css'
import './review.css'

// Synthetic examples only. No backend or production routes.
const sample = [
  ['Home',3,1],['Away',2,0],['Away',1,1],['Home',0,1],
  ['Away',3,2],['Home',2,0],['Home',1,0],['Away',1,1]
]
const players = [
  ['09','Arden','ST','11111111',3,1],['11','Ellis','LW','11101111',2,1],
  ['08','Rowan','CM','11011110',1,2],['04','Morgan','CB','11001110',0,0]
]
function Record({title,rows}) {
  const wins=rows.filter(([,a,b])=>a>b).length
  const draws=rows.filter(([,a,b])=>a===b).length
  const gf=rows.reduce((n,r)=>n+r[1],0)
  const ga=rows.reduce((n,r)=>n+r[2],0)
  return <tr><th>{title}</th>{[rows.length,wins,draws,rows.length-wins-draws,gf,ga,gf-ga].map((n,i)=><td key={i}>{i===6&&n>0?'+':''}{n}</td>)}</tr>
}
export default function Review(){
 const [year,setYear]=useState('2026/27')
 const [cup,setCup]=useState('All competitions')
 const [sort,setSort]=useState(3)
 const old=year==='2025/26'
 const data=old?sample.slice(0,6):sample
 const rows=cup==='All competitions'?data:cup==='League'?data.slice(0,4):data.slice(4)
 const rated=old&&cup!=='Cup'
 const key=rated?sort:3
 const list=players.map(([no,name,pos,apps,g,a])=>[no,name,pos,rows.filter(row=>apps[sample.indexOf(row)]==='1').length,g,a])
   .filter(r=>r[3]>0).sort((a,b)=>b[key]-a[key])
 const sum=i=>rows.reduce((n,r)=>n+r[i],0)
 return <main className="App">
  <header><small>SWOOSH FC  /  FIRST TEAM</small><h1>Season <i>Statistics</i></h1></header>
  <section>
   <nav><strong>Team record</strong>
    <select aria-label="Competition" value={cup} onChange={e=>setCup(e.target.value)}>{['All competitions','League','Cup'].map(c=><option key={c}>{c}</option>)}</select>
    <select aria-label="Season" value={year} onChange={e=>setYear(e.target.value)}><option>2026/27</option><option>2025/26</option></select>
   </nav>
   <div className="headline">
   {Object.entries({'Matches':rows.length,'Win rate':Math.round(rows.filter(([,a,b])=>a>b).length/rows.length*100)+'%','Goals scored':sum(1),'Conceded':sum(2),'Clean sheets':rows.filter(r=>!r[2]).length}).map(([k,v])=><div key={k}>{k}<b>{v}</b></div>)}
   <div>Form · Latest on right<div className="form">{rows.slice(-5).map(([,a,b],i)=>{const r=a>b?'W':a===b?'D':'L';return <span key={i} className={r}>{r}</span>})}</div></div>
   </div>
   <div className="grid">
    <article><h2>Home <i>& Away</i></h2>
    <table><thead><tr>{['Venue','P','W','D','L','GF','GA','GD'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{['Home','Away','Total'].map(t=><Record key={t} title={t} rows={rows.filter(r=>t==='Total'||r[0]===t)}/>)}</tbody></table>
    <p>GF Goals for  ·  GA Goals against  ·  GD Goal difference</p></article>
    <article><h2>Player <i>leaders</i></h2>
     <div className="tabs">{['Appearances','Goals','Assists'].map((label,i)=><button key={label} disabled={!rated&&i>0} aria-pressed={key===i+3} onClick={()=>setSort(i+3)}>{label}</button>)}</div>
     {list.map(([no,name,pos,...values])=><div className="player" key={no}><span>{list.findIndex(r=>r[key]===values[key-3])+1}</span><em>#{no}</em><strong>{name}</strong>{pos}<b>{values[key-3]}</b></div>)}
     <p>{rated?'Player stats available for 4 of '+rows.length+' matches.':'Only appearances are available for this selection.'}</p>
    </article>
   </div>
   <footer>ตัวอย่างข้อมูลจำลอง · เลือก 2025/26 เพื่อดูอันดับประตูและแอสซิสต์</footer>
  </section>
 </main>
}
createRoot(document.getElementById('root')).render(<Review/>)
