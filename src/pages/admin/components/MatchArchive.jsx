import {useState} from 'react';

const states={pending:'รอตรวจ',rated:'มีสถิติ',roster:'รายชื่อเท่านั้น',empty:'ไม่พบรายชื่อ',held:'รอตรวจสกอร์',retry:'ลองใหม่'};
const date=iso=>iso?new Date(iso).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'2-digit',timeZone:'Asia/Bangkok'}):'—';

export function MatchArchive({games}){
  const [filter,select]=useState('');
  const [limit,show]=useState(10);
  if(!games.length)return null;
  const grouped=Object.groupBy(games,g=>g.state);
  const checked=games.length-(grouped.pending?.length||0)-(grouped.retry?.length||0);
  const rows=filter?grouped[filter]||[]:games;
  return <details className="sc-archive">
    <summary>Match archive · ตรวจได้ {checked} / {games.length} นัด</summary>
    <div className="sc-bar" aria-hidden="true">{Object.keys(states).map(key=>
      <span key={key} data-kind={key} style={{flex:grouped[key]?.length||0}}/>)}</div>
    <div className="sc-keys">{Object.entries(states).map(([key,label])=>
      <span key={key}><i data-kind={key}/>{label} {grouped[key]?.length||0}</span>)}</div>
    <label>ผลการตรวจ<select value={filter} onChange={e=>{select(e.target.value);show(10);}}>
      <option value="">ทุกนัด</option>
      {Object.entries(states).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label>
    {rows.slice(0,limit).map(g=><div className="sc-game" key={g.id}>
      <strong>{date(g.kickoff)} · {g.opponent||'FT #'+g.id}</strong>
      <span><i data-kind={g.state}/>{states[g.state]}</span>
      <span>{g.state==='rated'?'Rating · '+g.ratings+' คน':g.state==='held'?'พักสถิติ · ประตูไม่ตรงผล FT':
        g.state==='retry'?'ลองใหม่หลัง '+new Date(g.retry).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}):
        g.state==='roster'?'ไม่มี Rating':g.state==='empty'?'FT ไม่ส่งรายชื่อทีม':'—'}</span>
    </div>)}
    {!rows.length&&<p>ไม่มีนัดในสถานะนี้</p>}
    {rows.length>limit&&<button type="button" onClick={()=>show(limit+10)}>ดูอีก {Math.min(10,rows.length-limit)} นัด</button>}
  </details>;
}