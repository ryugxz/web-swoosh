import { useState, useRef, useEffect } from 'react';
import logo from '../src/assets/images/logo-swoosh.png';
import plan from './plan.json';
import './board.css';

const files = import.meta.glob('../docs/{roadmap,development-rules,project-status,testing-checklist,design-system,deployment-guide,api-integration,phase01-data,phase02-audit,phase02-architecture,phase0214-design,phase0214-development,phase0215-validation,phase0216-design,phase0217-validation,phase0218-review,phase02-admin,phase02-profile,phase025-history,ea-collector}.md', {query:'?raw', import:'default', eager:true});
const updated = new Date(plan.updated).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'});
const {teams, tasks, phases, phase} = plan;
const statuses = {active:'กำลังทำ', design:'รอตรวจดีไซน์', review:'รอตรวจระบบ', waiting:'รอขั้นก่อนหน้า', blocked:'ติดขัด', done:'เสร็จแล้ว'};
const number = n => String(n).padStart(2,'0');

function CollectorStatus(){
  return <section style={{marginTop:20}}>
    <small>EA CLUBS &emsp;/&emsp; CLOUD · บันทึกโครงการ</small>
    <strong>ยังไม่มีการเก็บเกม EA ใหม่อัตโนมัติ</strong>
    <p>ถอนงาน Windows แล้วเมื่อ 24 ธ.ค. 2026 คลังเดิมยังอยู่ในเครื่อง · GitHub Actions ทดลองหนึ่งครั้ง EA ตอบ HTTP 403</p>
    <p>งาน FT จับคู่กับเกมในคลังเดิมเท่านั้น หน้า Admin ทดสอบใช้สถานการณ์จำลอง</p>
  </section>;
}
export default function Board(){
  const [team,setTeam] = useState('');
  const [status,setStatus] = useState('');
  const [tab,setTab] = useState(0);
  const [file,setFile] = useState(() => new URLSearchParams(window.location.search).get('review') === '02.2' ? 'phase02-architecture.md' : '');
  const dialog = useRef();
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('review') === '02.2') {
      dialog.current.showModal();
    }
  }, []);
  const selected = id => !team || String(id) === team;
  const visible = tasks.filter(t=>selected(t.team) && (!status || t.status===status));
  const done = tasks.filter(t=>t.status==='done').length;
  const check = tasks.some(t=>t.status==='design') ? 'design' : 'review';
  const groups = ['งานในระยะนี้','แผนทุกระยะ','ทีมและหน้าที่'];
  return <>
    <header><div className="wrap bar"><img src={logo} alt="Swoosh"/><b>SWOOSH <small>PROJECT OFFICE</small></b>
      <span className="env">⑂ &nbsp;{import.meta.env.VITE_BRANCH}</span><a href="/">ดูเว็บไซต์ ↗</a></div></header>
    <main className="wrap">
      <section className="intro">
        <div><small>PHASE {number(phase)}&emsp; /&emsp; SWOOSH FC</small>
        <h1>Project <i>Office</i></h1>
        <p>{phases[phase][1]}</p></div>
        <div className="meter"><div>งานที่เสร็จในระยะนี้ <b>{done} / {tasks.length}</b></div>
        <progress value={done} max={tasks.length}/>
        <p>จากบันทึกทีม · {updated} น. ICT</p></div>
      </section>
      <section className="approval"><strong>Ryu</strong><div>{check==='design'?'ตรวจดีไซน์ก่อน แล้วตรวจระบบอีกครั้งเมื่อจบระยะ':'ตรวจความพร้อมของระบบ'} · Phase {number(phase)}</div>
        {phase===1 && <div><a href="/matches/demo-result">ทดสอบ Match Centre 01.2 ↗</a><br/><a href="/project/football/">ทดสอบ Admin Match Sync ↗</a><br/><a href="/project/matchday/">ดูต้นแบบที่อนุมัติ ↗</a></div>}
        {phase===2 && <div><a href="/project/competition-review/">02.16 · Competitions ↗</a><br/><a href="/project/competition-review/#history">02.17 · Match archive ↗</a><br/><a href="/matches">ปฏิทิน 02.14 ↗</a><br/><a href="/project/season-auto/">Season Automation 02.14 ↗</a><br/><a href="/docs/phase02-review.html">ตรวจผลฐานข้อมูล 02.2 ↗</a><br/><a href="?review=02.2">เอกสารฐานข้อมูล ↗</a><br/><a href="/squad">Player Statistics 02.4 · เลือก DemoMid ↗</a><br/><a href="/project/seasons/admin/">Admin Seasons 02.16–17 ↗</a></div>}
        <button onClick={()=>{setTab(0);setStatus(check);setTeam('')}}>ดูงานรอตรวจ ↓</button></section>
      {phase===1 && <CollectorStatus/>}
      <nav>{groups.map((g,i)=><button key={g} aria-pressed={tab===i} onClick={()=>{setTab(i);setStatus('');setTeam('')}}>{g}</button>)}</nav>
      {tab!==2 && <div className="filters">
        <select aria-label="เลือกทีม" value={team} onChange={e=>setTeam(e.target.value)}>
          <option value="">ทุกทีม</option>{teams.map((t,i)=><option key={t} value={i}>{number(i)} · {t}</option>)}
        </select>
        {!tab && <><select aria-label="เลือกสถานะ" value={status} onChange={e=>setStatus(e.target.value)}>
          <option value="">ทุกสถานะ</option>{Object.entries(statuses).map(([s,label])=><option value={s} key={s}>{label}</option>)}
        </select><span>{visible.length} งาน</span></>}
      </div>}
      {tab===0 && visible.map(t=><details key={t.title}>
        <summary><strong>{t.title}</strong><span className="owner">{teams[t.team]}<em>{t.by}</em></span>
        <span className={t.status}>●&emsp;{statuses[t.status]}</span></summary>
        <article><p>{t.note}</p><p><b>ขั้นถัดไป&emsp;</b>{t.next}</p>
        <button onClick={()=>{setFile(t.file);dialog.current.showModal()}}>ดูเอกสาร · {t.file} ↗</button></article>
      </details>)}
      {tab===0 && !visible.length && <p>ไม่มีงานที่ตรงกับตัวกรอง</p>}
      {tab===1 && phases.map(([name,desc,ids],i)=>ids.some(selected) && <section className="phase" key={name}>
        <strong>{number(i)}&emsp;{name}<em>{desc}</em></strong><span>{ids.map(id=>teams[id]).join(' · ')}</span><b>{i===phase?'ระยะปัจจุบัน':i<phase?'ผ่านแล้ว':'ตามแผน'}</b></section>)}
      {tab===2 && <div className="teams">{teams.map((name,i)=><button key={name} onClick={()=>{setTeam(String(i));setTab(0)}}>
        <small>{number(i)}&emsp;/&emsp;{name}</small><strong>{['วางแผนและรวมงาน','วางมาตรฐานหน้าตา','พัฒนาหน้าเว็บ','จัดการฐานข้อมูล','เชื่อม FT และ EA','ระบบจัดการสโมสร','ทดสอบและตรวจสิทธิ์','จัดการ Git และการปล่อยงาน'][i]}</strong>
        <span>{tasks.filter(t=>t.team===i).length} งานในระยะนี้ ↗</span></button>)}</div>}
      <footer>ชื่อผู้ทำงานเป็นผู้รับงานแต่ละรอบ สถานะอัปเดตเมื่อทีมแก้บันทึกงาน ไม่ได้ติดตาม Agent แบบสด</footer>
    </main>
    <dialog ref={dialog}><form method="dialog"><b>{file}</b><button>ปิด ×</button></form><pre>{files['../docs/'+file]}</pre></dialog>
  </>;
}
