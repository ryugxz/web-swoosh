import {useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {manageSeasons} from '../../../src/repositories/seasonsRepository';

export default function HistoryReview({players,connected=false,staging=false}){
  const client=useQueryClient();
  const [choices,choose]=useState({});
  const [preview,show]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const {data:report,isError,refetch}=useQuery({
    queryKey:['history',connected,choices],retry:false,gcTime:0,refetchOnWindowFocus:false,
    queryFn:()=>manageSeasons({action:'history',choices}),
  });
  async function apply(operation){
    setBusy(true);
    try{
      const result=await manageSeasons({action:'history',operation,choices,version:report.version});
      setMessage(operation==='undo'?'ย้อนกลับแล้ว '+result.removed+' แถว':
        'นำเข้าแล้ว '+result.added+' แถว · รวม '+result.total+' แถวในรายการนี้');
      await refetch();
      choose({});
      if(connected) {
        void client.invalidateQueries({queryKey:['admin']});
        void client.invalidateQueries({queryKey:['football-profile']});
      }
    }catch{
      setMessage('ไม่ได้บันทึก กรุณาตรวจการจับคู่และยอดล่าสุดอีกครั้ง');
      await refetch();
    }finally{setBusy(false);show(false);}
  }
  if(isError)return <p role="alert">เปิดประวัติไม่ได้ <button onClick={()=>refetch()}>ลองใหม่</button></p>;
  if(!report)return <p role="status">กำลังตรวจประวัติ…</p>;
  const conflict=report.rows.some(r=>r.conflict);
  const canSave=!busy&&!conflict&&(report.appearances>0||report.newMatches>0);
  return <section className="sc-panel history-review">
    <small>{staging?'02.11 · Staging / ข้อมูลจำลอง':connected?'SWOOSH FC · FT':'02.9 · Dev / ข้อมูลจำลอง'}</small>
    <h1>Historical <i>import</i></h1>
    {connected?<p>เลือกผู้เล่นตามรหัส FT แล้วตรวจยอดก่อนยืนยัน {staging?'การบันทึกมีผลเฉพาะ Staging':'เมื่อยืนยันแล้ว สถิติที่เผยแพร่จะแสดงบนโปรไฟล์'}</p>:<p>จับคู่จากรายชื่อ FT จำลอง บันทึกเฉพาะฐานทดลองในเครื่อง</p>}
    <section><h2>{connected?'FT · รอยืนยัน '+report.rows.length+' รหัส':'Demo League · 2024/25'}</h2>
      {report.held?.length>0&&<p role="status">พักสถิติรายคนที่ยอดประตูไม่ตรงกับ FT · {report.held.join(', ')}</p>}
      {!connected&&<p>ยอดไม่ขัดแย้งและมีรายชื่อ {report.eligible} นัด · ข้ามนัดซ้ำ {report.duplicates} · ไม่มีรายชื่อ {report.missing} นัด · ขาดรหัสผู้เล่น {report.unidentified} แถว</p>}
      <p>ใช้รหัส FT ที่ยืนยันไว้ก่อน ชื่อที่เหมือนกันใช้เสนอคู่เท่านั้น</p></section>
    <h2>Player mapping</h2>
    {connected&&!report.rows.length&&<p>ไม่มีรหัส FT ที่รอจับคู่</p>}
    {report.rows.map(row=><div className="sc-entry" key={row.id}>
      <div><small>FT · {row.id} · {row.matches} นัด</small>
        <h3>{row.names.join(' / ')}</h3>
        {row.suggestions.length>0&&!row.saved&&<p>ชื่อใกล้เคียง · {row.suggestions.map(p=>p.name).join(', ')}</p>}
      </div>
      <label>ผู้เล่นของสโมสร<select disabled={busy||!!row.saved} value={row.selected||''} onChange={e=>{
        setMessage('');choose({...choices,[row.id]:e.target.value});show(false);
      }}>
        <option value="">พักไว้ก่อน</option>
        {(report.players||players||[]).map(p=><option key={p.id} value={p.id}>#{p.shirt_number} · {p.name}</option>)}
      </select></label>
      <strong className={row.conflict?'conflict':''}>{row.conflict?'ผู้เล่นซ้ำในนัดเดียวกัน':row.saved?'ยืนยันไว้แล้ว':row.player?'เลือกชั่วคราว':'รอตรวจ'}</strong>
    </div>)}
    <section>
      <button className="sc-save" disabled={busy} onClick={()=>show(true)}>ดูผลก่อนนำเข้า →</button>{' '}
      <button disabled={busy} onClick={()=>{choose({});show(false);setMessage('')}}>เริ่มใหม่</button>
      {report.canUndo&&<button disabled={busy} onClick={()=>show('undo')}>ย้อนกลับรอบล่าสุด</button>}
      {message&&<p role="status">{message}</p>}
      {preview==='undo'?<div><p>ย้อนเฉพาะข้อมูลที่เพิ่มในรอบล่าสุด หากมีการแก้ไขภายหลังระบบจะหยุด</p>
        <button disabled={busy} onClick={()=>apply('undo')}>ยืนยันย้อนกลับ</button>
        <button disabled={busy} onClick={()=>show(false)}>ยกเลิก</button></div>:
        preview&&<div role="status"><h2>{connected?'ตรวจการจับคู่ FT':'ผลการแข่งขันใหม่ '+report.newMatches+' นัด'}</h2>
          <p>ประวัติลงเล่น {report.before} → {report.before+report.appearances} แถว · เพิ่ม {report.appearances} แถว</p>
          <p>ข้ามผู้เล่นที่ยังไม่ยืนยัน</p>
          {conflict&&<p className="conflict">โปรดแก้รายการซ้ำก่อนบันทึก</p>}
          <button className="sc-save" disabled={!canSave} onClick={()=>apply('save')}>{busy?'กำลังบันทึก…':staging?'ยืนยันนำเข้าใน Staging':connected?'ยืนยันนำเข้า':'ยืนยันนำเข้าใน Dev'}</button>
        </div>}
    </section>
  </section>;
}
