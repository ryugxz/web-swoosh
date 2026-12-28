import HistoryReview from '../../../../project/seasons/admin/HistoryReview';
import { useState,useEffect } from 'react';
import {manageSeasons} from '../../../repositories/seasonsRepository';
import {MatchArchive} from './MatchArchive';
import '../../../styles/seasons.css';

const status={scheduled:'มีนัดถัดไป',all_reported:'มีผลครบ',awaiting:'รอผลหรือเวลาแข่ง',unknown:'ยังไม่มีนัด'};
const options=seasons=>seasons.map(s=><option key={s}>{s}</option>);
function Competition({item,seasons,apply,current}) {
  const [season,setSeason]=useState(item.override || '');
  const [hidden,setHidden]=useState(item.hidden);
  const manual=item.id.startsWith('manual:');
  const changed=season!==(item.override || '') || hidden!==item.hidden;
  return <div className="sc-entry">
    <div><small>{manual?'MANUAL':'FT · '+(item.game || 'รอระบุภาคเกม')} {item.ft_status}</small>
      <h3>{item.title}</h3>
      <p>{item.season || 'รอจัดฤดูกาล'} · {item.hidden?'ซ่อนอยู่':item.season?'แสดง':'ยังไม่เผยแพร่'} · {status[item.club_status]} {item.finished}/{item.games}</p>
      {item.next_kickoff && <p>นัดถัดไป {new Date(item.next_kickoff).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'})} ICT</p>}
      {!manual && <small>FT ID · {item.id.slice(3)}</small>}
    </div>
    <label>ฤดูกาลของ {item.title}
      <select value={season} onChange={e=>setSeason(e.target.value)}>
        {!manual && <option value="">อัตโนมัติ · {item.suggested || 'รอตรวจ'}</option>}{options(seasons)}
      </select>
    </label>
    <label className="sc-check"><input type="checkbox" checked={hidden} onChange={e=>setHidden(e.target.checked)}/> ซ่อน</label>
    <button type="button" disabled={!changed} onClick={()=>apply({action:'edit',tournament:item.id,season:season||null,hidden,previousSeason:item.override,previousHidden:item.hidden})}>บันทึก</button>
    {current && changed && <p className="sc-warning">{hidden?'เมื่อซ่อน จะเปลี่ยนค่าเริ่มต้นเป็นทุกรายการในฤดูกาล':'ค่าเริ่มต้นจะย้ายตามฤดูกาลของรายการนี้'}</p>}
  </div>;
}

export default function Seasons({data,submit,busy}) {
  const {seasons,competitions,defaults,summary}=data;
  const [draft,edit]=useState(null);
  const [archive,setArchive]=useState(null);
  useEffect(()=>{
    let active=true;
    const refresh=()=>manageSeasons({action:'progress'}).then(report=>{
      if(active)setArchive(report);
    }).catch(()=>{if(active)setArchive({error:true});});
    refresh();
    const timer=setInterval(refresh,60000);
    return ()=>{active=false;clearInterval(timer);};
  },[]);
  const groups=Object.groupBy(competitions,c=>archive?.groups?.[c.id]?.id||c.id);
  const games=Object.groupBy(archive?.games||[],g=>g.cup);
  const [year,setYear]=useState('');
  const [name,setName]=useState('');
  const [manual,setManual]=useState('');
  const [message,notify]=useState(null);
  const selection=draft || defaults || {season:seasons[0]||'',tournament:null};
  const {season,tournament}=selection;
  const visible=competitions.filter(c=>c.season===season&&!c.hidden);
  const matches=visible.filter(c=>!tournament||c.id===tournament);
  const sum=matches.reduce((n,c)=>n+Number(c.finished),0);
  const apps=summary.filter(s=>matches.some(c=>c.id===s.tournament)).reduce((n,s)=>n+Number(s.appearances),0);
  async function apply(command) {
    notify(null);
    try {
      await submit(command);
      if (command.action==='season') setYear('');
      if (command.action==='manual') setName('');
      if (command.action==='defaults' || command.action==='edit') edit(null);
      notify({text:'บันทึกแล้ว'});
    } catch(error) {notify({error:true,text:error.message});}
  }
  const active=competitions.find(c=>c.id===defaults?.tournament);
  return <div className="sc-panel">
    {message && <div className="sc-notice" role={message.error?'alert':'status'}>{message.text}</div>}
    <fieldset disabled={busy}>
      <section>
        <small>Player profile</small>
        <h2>ค่าเริ่มต้นของโปรไฟล์</h2>
        <p>ค่าที่บันทึกไว้ · {defaults ? defaults.season+' / '+(active?.title || 'All competitions') : 'ยังไม่ได้ตั้งค่า'}</p>
        <div className="sc-fields">
          <label>Season<select value={season} onChange={e=>edit({season:e.target.value,tournament:null})}>{options(seasons)}</select></label>
          <label>Competition<select value={tournament||''} onChange={e=>edit({season,tournament:e.target.value||null})}>
            <option value="">All competitions</option>
            {visible.map(c=><option key={c.id} value={c.id}>{c.title}{visible.some(v=>v.title===c.title&&v.id!==c.id)?' · '+c.id.slice(-6):''}</option>)}
          </select></label>
          <button className="sc-save" disabled={!season||!!tournament&&!matches.length} onClick={()=>apply({action:'defaults',season,tournament})}>บันทึกค่าเริ่มต้น →</button>
        </div>
        <p aria-live="polite">ตัวอย่างทีม · {matches.length} รายการ · มีผล {sum} นัด · ยืนยันการลงเล่นรวม {apps} ครั้ง</p>
      </section>
      <section><h2>Seasons &amp; competitions</h2>
        <form className="sc-fields" onSubmit={e=>{e.preventDefault();apply({action:'season',season:year})}}>
          <label>ฤดูกาลใหม่<input required placeholder="2027/28" maxLength={7} pattern="20[0-9]{2}/[0-9]{2}" value={year} onChange={e=>setYear(e.target.value)}/></label>
          <button>เพิ่มฤดูกาล</button>
        </form>
        <form className="sc-fields" onSubmit={e=>{e.preventDefault();apply({action:'manual',title:name,season:manual||season})}}>
          <label>ชื่อรายการนอก FT<input required maxLength={100} placeholder="TEL Cup" value={name} onChange={e=>setName(e.target.value)}/></label>
          <label>ฤดูกาลของรายการใหม่<select required value={manual||season} onChange={e=>setManual(e.target.value)}>{options(seasons)}</select></label>
          <button disabled={!name.trim()||!seasons.length}>เพิ่มรายการ</button>
        </form>
      </section>
      <section><h2>รายการทั้งหมด · {competitions.length}</h2><p>FT จัดฤดูกาลตามภาคเกม เมื่อเลือกเอง ระบบจะเก็บค่านั้นไว้จนกว่าจะเลือกอัตโนมัติอีกครั้ง</p>
        {archive?.error&&<p role="status">โหลดความคืบหน้าไม่ได้ จะตรวจอีกครั้งในหนึ่งนาที</p>}
        {archive?.waiting?.map(name=><p className="sc-waiting" key={name}><b>{name}</b> · FT เปิดรายการแล้ว ยังไม่พบโปรแกรมของ Swoosh</p>)}
        <p>ตรวจรายชื่ออัตโนมัติสูงสุด 4 นัดต่อรอบรวมทุกรายการ · ให้ผลใหม่ก่อน · รายการที่ซ่อนหรือรอจัดฤดูกาลจะพักไว้</p>
        {Object.entries(groups).map(([key,items])=><div className="sc-group" key={key}>
          {archive?.groups?.[items[0].id]&&<h3>{archive.groups[items[0].id].name}</h3>}
          {items.map(item=><div key={item.id}>
            <Competition key={JSON.stringify([item.id,item.hidden,item.override])} item={item} seasons={seasons} current={defaults?.tournament===item.id} apply={apply}/>
            <MatchArchive games={games[item.id]||[]}/>
          </div>)}
        </div>)}
      </section>
    </fieldset>
    {(import.meta.env.DEV ? import.meta.env.VITE_DEV_ONLY_BACKEND==='staging' : import.meta.env.VITE_FOOTBALL_PROFILES==='true') &&
      <HistoryReview connected staging={import.meta.env.DEV || import.meta.env.MODE==='staging'}/>}
  </div>;
}
