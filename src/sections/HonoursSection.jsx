import {Link,useLocation} from 'react-router-dom';
import {useEffect} from 'react';
import { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { initialHonours, listHonours } from '../repositories/honoursRepository';
import '../styles/honours.css';

function Trophy({ type }) {
  const id = useId();
  const gold = 'url(#' + id + ')';
  const league = type === 'league';
  return (
    <svg className="honours-trophy" viewBox="0 0 220 220" aria-hidden="true">
      <defs>
        <linearGradient id={id}>
          {['#573311','#e1ad54','#fff6c4','#b58334','#674015','#efc572','#fff7d0','#c69745','#6b441b','#ffe09b'].map((color,i) =>
            <stop key={color} offset={i/9} stopColor={color}/>)}
        </linearGradient>
      </defs>
      <ellipse cx="110" cy="204" rx="97" ry="6" fill="#000" opacity=".7"/>
      <g fill={gold} stroke="#ecc67b" strokeWidth=".8" strokeLinejoin="round">
        <path d="M101 132Q110 161 85 169L79 176H141L135 169Q110 161 119 132Z"/>
        <rect x="96" y="144" width="28" height="5" rx="2"/>
        {league ? <>
          <path d="M50 34L65 15L82 33L98 12L110 32L122 12L138 33L155 15L170 34L163 49H57Z"/>
          <path d="M55 49L73 127L98 142H122L147 127L165 49Z"/>
          {[0,1,2,3,4,5,6].map(i=><path key={i} d={`M${55+16*i} 50l${18-6*i} 77h9L${68+16*i} 50Z`} fill="#201c16" strokeWidth="1.4"/>)}
          <path d="M52 42H168V53H52ZM72 123H148L146 130H74Z"/>
          <circle cx="110" cy="86" r="28" fill="#211c13" stroke={gold} strokeWidth="5"/>
          <circle cx="110" cy="86" r="22" fill="none"/>
        </> : <>
          {[false,true].map(reverse=><g key={String(reverse)} transform={reverse ? 'translate(220 0) scale(-1 1)' : undefined}>
            <path d="M58 56C7 21 10 100 59 108Q77 112 74 124" fill="none" stroke={gold} strokeWidth="8"/>
            <path d="M58 56C7 21 10 100 59 108Q77 112 74 124" fill="none" stroke="#fff2ba" strokeWidth="1.25"/>
            <path d="M41 48Q24 74 12 139L23 132L29 143Q35 79 47 50Z" fill="#211e18"/>
          </g>)}
          <path d="M52 39Q54 116 94 135L100 142H120L126 135Q166 116 168 39Z"/>
          <rect x="48" y="33" width="124" height="10" rx="3"/>
          <path d="M54 50H166M56 58H164M70 113Q110 122 150 113M76 121Q110 130 144 121" fill="none" stroke="#634011" strokeWidth="2"/>
          <path d="M65 61Q70 102 92 114Q77 90 80 61Z" fill="#fff7cf" opacity=".52" stroke="none"/>
          <path d="M90 68L110 63L130 68V88Q129 100 110 110Q91 100 90 88Z" fill="#231c12" strokeWidth="2"/>
        </>}
        <path d="M113 72L100 88H109L105 100L121 82H112L117 72Z" fill="#f5d68b" stroke="none"/>
        <path d="M78 176H142L150 200H70Z" fill="#191813"/>
        <path d="M68 198H152V204H68ZM75 174H145V179H75Z"/>
        <rect x="91" y="183" width="38" height="11" rx="1"/>
        <path d="M97 187H123M102 190H118" stroke="#6a4822"/>
      </g>
    </svg>
  );
}

export function HonourCard({ title }) {
  return <>
    <Trophy type={title.type}/>
    <span className="fc-kicker">Champions</span>
    <h3>{title.name}</h3>
    <p>{title.edition}</p>
  </>;
}

function useTitles() {
  const { data: titles, error } = useQuery({ queryKey: ['honours'], queryFn: listHonours,
    staleTime: 0, refetchOnWindowFocus: true });
  const records = titles ?? (['PGRST205', '42P01'].includes(error?.code) ? initialHonours : []);
  return {records,error,loading:titles===undefined&&!error};
}

export function TrophyRoom(){
  const {records,loading}=useTitles();
  const {hash}=useLocation();
  useEffect(()=>{
    if(hash&&records.length)document.getElementById(hash.slice(1))?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  },[hash,records]);
  return <div className="trophy-room">
    <section className="roomIntro"><small>SWOOSH FC  /  Club honours</small><h1>Trophy Room</h1>
      <div>{records.map(t=><a key={t.id} href={'#cup-'+t.id}>{t.name} · {t.edition}</a>)}</div>
    </section>
    {!records.length&&<p role="status">{loading?'กำลังโหลด…':'ยังไม่มีข้อมูลถ้วยรางวัล'}</p>}
    {records.map(t=><section key={t.id} id={'cup-'+t.id} className="exhibit"><HonourCard title={t}/></section>)}
    <Link className="backroom" to="/#honours-section">← Club honours</Link>
  </div>;
}

export default function HonoursSection(){
  const {records}=useTitles();
  const {hash}=useLocation();
  useEffect(()=>{
    if(hash==='#honours-section'&&records.length)document.getElementById('honours-section')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  },[hash,records.length]);
  if(!records.length)return null;
  return (
    <section className="fc-section club-honours" id="honours-section">
      <div className="fc-title"><h2>Club honours</h2><Link className="fc-textlink" to="/honours">Trophy room ↗</Link></div>
      <div className="shelf">{records.map(t=><Link key={t.id} to={'/honours#cup-'+t.id}><HonourCard title={t}/></Link>)}</div>
    </section>
  );
}
