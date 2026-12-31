import {useRef,useState,useEffect} from 'react';
import '../../src/styles/index.css';
import '../../src/styles/club.css';
import HomeMatches from '../../src/sections/HomeMatches';
import SquadSection from '../../src/sections/SquadSection';
import Honours from '../../src/sections/HonoursSection';
import Leagues from '../../src/sections/LeagueSection';
import Connect from '../../src/sections/ConnectSection';
import Arrow from '../../src/components/ArrowUpRight';
import './home.css';

const groups={
  Matches:[['Fixtures & Results','/matches'],['Statistics','/statistics'],['Competitions','#league-section']],
  Squad:[['Current squad','/squad'],['Former Players','/squad/former']],
  Club:[['Club Kit','#kit'],['Honours','#honours'],['Connect','#connect-section']]
};
function Brand(){
  return <a className="fc-brand" href="#top" aria-label="Home"><span><img alt="" src="/src/assets/images/logo-swoosh.png"/></span><strong>SWOOSH<small>Football Club</small></strong></a>;
}
function Menu(){
  const [mobile,toggle]=useState(false),[group,select]=useState('');
  const bar=useRef(null);
  function close(){select('');toggle(false);}
  useEffect(()=>{
    const outside=e=>{if(!bar.current.contains(e.target))close();};
    const dock=bar.current;
    const update=()=>dock.classList.toggle('pinned',window.scrollY>0&&dock.getBoundingClientRect().top<=0);
    update();
    window.addEventListener('scroll',update,{passive:true});
    window.addEventListener('resize',update);
    document.addEventListener('pointerdown',outside);
    return ()=>{
      window.removeEventListener('scroll',update);
      window.removeEventListener('resize',update);
      document.removeEventListener('pointerdown',outside);
    };
  },[]);
  return <>
    <div className="mast"><Brand/><a href="#connect-section">Connect</a><a href="/login">Admin login</a></div>
    <div ref={bar} className="dock" onKeyDown={e=>{if(e.key==='Escape')close();}} onClick={e=>{if(e.target.closest('a'))close();}}>
      <Brand/><button aria-expanded={mobile} className="mobileMenu" onClick={()=>toggle(!mobile)}>Menu {mobile?'−':'+'}</button>
      <nav data-open={mobile}>
        <a href="/news">News</a><a href="/tv">SWOOSH TV</a>
        {Object.entries(groups).map(([name,links])=><div key={name}>
          <button aria-expanded={group===name} onClick={()=>select(group===name?'':name)}>{name}</button>
          {group===name&&<div className="drop">{links.map(([title,url])=><a key={title} href={url}>{title}</a>)}</div>}
        </div>)}
        <a className="mobileMenu" href="/login">Admin login</a>
      </nav>
      <a className="fc-textlink" href="#kit">Club Kit <Arrow/></a>
    </div>
  </>;
}
const reports=[
  ['Match reports','สวูชเก็บสามแต้มในบ้าน เฉือนนอร์ท ยูไนเต็ด 1–0','captains'],
  ['Club news','เบื้องหลังการเตรียมทีมก่อนลงสนาม','team-1',1],
  ['Club news','เปิดตัวชุดเหย้า Onyx & Gold ฤดูกาล 2026/27','hero'],
  ['Club news','จากสนามซ้อมสู่โอกาสในทีมชุดใหญ่','team-0',2],
  ['Match reports','สวูชแบ่งแต้มกับริเวอร์ ซิตี้','team-2',3],
  ['Club news','จับตาแนวรับก่อนโปรแกรมนัดถัดไป','team-4',0]
];
const clips=[
  ['Highlights','Swoosh v North United','team-2',2],['Behind the scenes','Inside the dressing room','hero'],
  ['Interview','The captain’s view','team-2',3],['Training','Goalkeeper sessions','team-0',0],
  ['Club','Meet the squad','captains']
];
function Media({video=false}){
  const [filter,set]=useState('All'),rail=useRef(null),[item,open]=useState(null);
  const data=video?clips:reports.filter(([type])=>filter==='All'||filter===type);
  return <section className={'media '+(video?'movie':'press')} id={video?'videos':'news'}>
    <h2>Latest <i>{video?'videos':'news'}</i></h2>
    {video?<div className="controls">{[-1,1].map(n=><button key={n} aria-label={n>0?'Next videos':'Previous videos'} onClick={()=>rail.current.scrollBy({left:n*(rail.current.firstChild.offsetWidth+16),behavior:'smooth'})}>{n>0?'→':'←'}</button>)}</div>:
      <div className="choices">{['All','Club news','Match reports'].map(t=><button key={t} aria-pressed={filter===t} onClick={()=>set(t)}>{t}</button>)}</div>}
    <div className="stories" ref={rail}>{data.map(([type,title,pic,cell])=>
      <button key={title} onClick={()=>open({title,video})}>
        <span className="artwork" style={{backgroundImage:'url(/src/assets/images/roster/'+pic+'.webp)',backgroundSize:cell==null?'cover':'200% auto',backgroundPosition:cell==null?'70% 20%':(cell%2*100)+'% '+(cell>1?68:6)+'%'}}>{video&&<b/>}</span>
        <span className="copy"><small>{type}</small><strong>{title}</strong></span>
      </button>)}</div>
    <a className="fc-textlink" href={video?'/tv':'/news'}>{video?'SWOOSH TV':'All news'} <Arrow/></a>
    {item&&<Preview item={item} close={()=>open(null)}/>}
  </section>;
}
function Preview({item,close}){
  const modal=useRef(null);
  useEffect(()=>{modal.current.showModal();},[]);
  return <dialog ref={modal} onClose={close}><button onClick={close}>ปิด ×</button><p>{item.title}</p>ตัวอย่างการจัดวาง · ยังไม่ได้เชื่อม{item.video?'วิดีโอ':'ข่าว'}จริง</dialog>;
}
export default function Home(){
  return <div id="top" className="App">
    <Menu/>
    <section className="fc-hero"><div><h1><i>The</i><br/>SWOOSH</h1><p>Elegance · Power · Glory</p></div></section>
    <HomeMatches/><Media/><Media video/>
    <section id="kit"><div className="kit-photo" role="img" aria-label="ผู้เล่นหมายเลข 6, 9 และ 14 ในชุดเหย้า SWOOSH สีดำทอง"/>
      <div className="kit-copy">
        <img src="/src/assets/images/logo-swoosh.png" alt=""/>
        <h2>SWOOSH <span>Home Kit</span></h2>
        <p>2026/2027</p>
      </div>
      <a className="fc-action" target="_blank" rel="noreferrer" href="https://www.facebook.com/profile.php?id=61557700601275">Kit enquiries <Arrow/></a>
    </section>
    <SquadSection/><div id="honours"><Honours/></div><Leagues/><Connect/>
    <footer>SWOOSH FC · Dev · ข้อมูลจำลอง</footer>
  </div>;
}
