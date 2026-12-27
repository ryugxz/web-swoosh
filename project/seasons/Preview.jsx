import Statistics from './Statistics';
import {useEffect,useState} from 'react';
import crest from '../../src/assets/images/logo-swoosh.png';
import ShirtBack from '../../src/components/ui/ShirtBack';
import './preview.css';

const player={name:'DemoMid',shirt_number:24,position:'CM',secondary_position:'CAM',id:'99f1dd91-4df2-4f36-ac8d-86432f462ba6',firebase_id:'demo',photo_url:'/firebase-swoosh-hub/demo/photo.jpg'};
const competitions=['Fusion League','TEL Cup'];
const seasons=['2026/27','2025/26'];
// Synthetic appearances. Missing ratings stay out of the average.
const games=[
 ['18 Dec','North Athletic',0,0,2,0,1,0,8.4,'FT'],
 ['14 Dec','Atlas FC',0,1,1,1,0,1,7.8,'EA'],
 ['08 Dec','East City',0,0,3,1,1,1,9.1,'FT'],
 ['03 Dec','Union FC',0,0,0,1,0,0,null,'FT'],
 ['26 Nov','South Rangers',0,1,2,1,0,2,8.6,'FT'],
 ['17 May','West United',1,0,1,0,0,1,7.5,'FT'],
 ['12 May','Atlas FC',1,0,3,0,2,0,9.2,'FT'],
 ['05 May','East City',1,1,0,2,0,0,6.3,'EA']
];
export default function Preview(){
 const [admin,setAdmin]=useState(location.hash==='#admin');
 useEffect(()=>{
   if(['#statistics','#form','#career'].includes(location.hash)) document.querySelector(location.hash)?.scrollIntoView();
   const navigate=()=>setAdmin(location.hash==='#admin');
   window.addEventListener('hashchange',navigate);
   return ()=>window.removeEventListener('hashchange',navigate);
 },[]);
 const [defaults,save]=useState([0,-1]);
 const [draft,edit]=useState(defaults);
 const [filter,choose]=useState(defaults);
 const [season,cup]=admin?draft:filter;
 const rows=games.filter(g=>g[2]===season&&(cup===-1||cup===g[3]));
 const rated=rows.filter(g=>g[8]!=null);
 const sum=i=>rows.reduce((n,g)=>n+g[i],0);
 const average=rated.length?(Math.round(rated.reduce((n,g)=>n+Math.round(g[8]*100),0)/rated.length)/100).toFixed(2):'—';
 function go(value){setAdmin(value);edit(defaults);history.replaceState(null,'',value?'#admin':'#player');window.scrollTo(0,0)}
 function picker(label,options,value,update){return <label>{label}<select value={value} onChange={e=>update(Number(e.target.value))}>{options.map(([v,title])=><option key={v} value={v}>{title}</option>)}</select></label>}
 const filters=<div className="filters">{picker('Season',seasons.map((s,i)=>[i,s]),season,v=>(admin?edit:choose)([v,cup]))}
 {picker('Competition',[[-1,'All competitions'],...competitions.map((c,i)=>[i,c])],cup,v=>(admin?edit:choose)([season,v]))}</div>;
 return <>
 <header><a href="/project/"><img src={crest} alt="Swoosh"/>← Office</a><small>02 · ข้อมูลจำลอง</small><nav>{['Player','Admin'].map((t,i)=><button key={t} aria-pressed={admin===!!i} onClick={()=>go(!!i)}>{t}</button>)}</nav></header>
 {admin?<main className="setup"><small>Club management / 02</small><h1>Seasons <i>&amp; competitions</i></h1>
 <p>เลือกค่าเริ่มต้นที่แฟนบอลจะเห็นเมื่อเปิดโปรไฟล์นักเตะ</p>
 {filters}<p>ตัวอย่างของ DemoMid · {rows.length} นัด · {sum(6)} ประตู · {sum(7)} แอสซิสต์</p>
 <button className="apply" onClick={()=>{save(draft);choose(draft);go(false)}}>ใช้ค่านี้และดูโปรไฟล์ →</button>
 <p>ทดลองในแท็บนี้เท่านั้น รีเฟรชเพื่อคืนค่าเริ่มต้น</p></main>:<>
 <section className="hero"><b aria-hidden="true">24</b><div><small>First team &nbsp; / &nbsp; Midfielder</small><h1>Demo<i>Mid</i></h1><p>24 &nbsp; · &nbsp; Central midfield &nbsp; · &nbsp; Right foot</p></div><div className="portrait"><ShirtBack player={player} eager/></div></section>
 <main id="statistics"><section className="title"><h2>Statistics</h2>{filters}</section>
 <Statistics games={games} seasons={seasons} season={season} cup={cup} onSeason={v=>choose([v,cup])} player={player} rows={rows} average={average} competitions={competitions} /> </main></>}
 </>
}





