import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {formerCommand} from '../../../repositories/former';
import {useAuth} from '../../../hooks/useAuth';
import '../../../styles/former.css';

const stats={apps:'นัด',goals:'ประตู',assists:'แอสซิสต์'};
const state=p=>p.published?'เผยแพร่แล้ว':p.revision?'ฉบับร่าง':'ยังไม่ยืนยัน';

function Editor({demo}){
  const {user}=useAuth();
  const client=useQueryClient();
  const [player,setPlayer]=useState(null);
  const [message,notify]=useState('');
  const desk=useQuery({queryKey:['former','editor',demo?'demo':user?.id],
    queryFn:()=>formerCommand({action:'editor'}),gcTime:0,retry:false});
  const save=useMutation({mutationFn:formerCommand,onSuccess:async(_,input)=>{
    setPlayer(null);
    notify({publish:'เผยแพร่แล้ว',draft:'บันทึกร่างแล้ว',withdraw:'ถอนการเผยแพร่แล้ว'}[input.action]);
    await client.invalidateQueries({queryKey:['former']});
  },onError:()=>notify('บันทึกไม่ได้ โปรดตรวจข้อมูลและโหลดรายชื่อใหม่หากมีการแก้ไขจากที่อื่น')});
  if(desk.isLoading)return <p>กำลังโหลดรายชื่อ…</p>;
  if(desk.isError)return <button onClick={()=>desk.refetch()}>โหลดรายชื่อใหม่</button>;
  const {rows,honours}=desk.data;
  const stale=player&&rows.find(p=>p.id===player.id)?.revision!==player.revision;
  function submit(event){
    event.preventDefault();
    const action=event.nativeEvent.submitter?.value;
    const fields=new FormData(event.currentTarget);
    const value=key=>fields.get(key).trim()||null;
    if(!value('name'))return notify('กรุณาระบุชื่อที่ใช้แสดง');
    if(action==='publish'&&!fields.has('confirmed'))return notify('กรุณายืนยันข้อมูลก่อนเผยแพร่');
    if(value('joined')&&value('left_on')&&value('joined')>value('left_on'))return notify('เดือนที่ออกต้องไม่อยู่ก่อนเดือนที่เข้าทีม');
    if(value('apps')==='0'&&(Number(value('goals'))||Number(value('assists'))))return notify('กรุณาตรวจจำนวนนัดที่ลงเล่น');
    notify('');
    save.mutate({action,id:player.id,revision:player.revision,name:value('name'),
      joined:value('joined'),left_on:value('left_on'),apps:value('apps'),goals:value('goals'),
      assists:value('assists'),honours:fields.getAll('honours'),confirmed:fields.has('confirmed')});
  }
  return <div className="former-editor">
    {demo&&<p>Dev · ข้อมูลจำลองเท่านั้น</p>}
    <Link to="/squad/former">ดูหน้า Former Players →</Link>
    <p>เลือกจากผู้เล่นที่ซ่อนใน Squad และไม่ได้บาดเจ็บหรือยืมตัว การซ่อนชื่ออย่างเดียวจะไม่เผยแพร่ประวัติ</p>
    <label>เลือกผู้เล่น
      <select disabled={save.isPending} value={player?.id??''} onChange={e=>{
        setPlayer(rows.find(p=>p.id===e.target.value)??null);notify('');
      }}>
        <option value="">{rows.length?'เลือกรายชื่อ':'ยังไม่มีผู้เล่นที่เข้าเกณฑ์'}</option>
        {rows.map(p=><option key={p.id} value={p.id}>{p.nickname||p.name||p.id.slice(0,8)} · {p.position} {p.number!=null?'#'+p.number:''} · {state(p)}</option>)}
      </select>
    </label>
    {player&&<form key={player.id} onSubmit={submit}>
      <fieldset disabled={save.isPending||stale}>
        <label>ชื่อที่ใช้แสดงสาธารณะ<input name="name" required maxLength={60} defaultValue={player.name??''}/></label>
        <div className="former-fields">
          <label>เดือนที่เข้าทีม<input name="joined" type="month" defaultValue={player.joined??''}/></label>
          <label>เดือนที่ออก<input name="left_on" type="month" defaultValue={player.left_on??''}/></label>
        </div>
        <p>กรอกเฉพาะยอดรวมที่ตรวจสอบแล้วกับ Swoosh เว้นว่างเมื่อไม่มีข้อมูล ใส่ 0 เมื่อยืนยันว่าเป็นศูนย์</p>
        <div className="former-fields">
          {Object.entries(stats).map(([key,label])=><label key={key}>{label}
            <input name={key} type="number" min="0" max="2147483647" placeholder="—" defaultValue={player[key]??''}/>
          </label>)}
        </div>
        <fieldset className="former-honours"><legend>แชมป์ที่ยืนยันว่าผู้เล่นได้ร่วมกับทีม</legend>
          {honours.length?honours.map(h=><label key={h.id}><input type="checkbox" name="honours" value={h.id}
            defaultChecked={player.honours.some(a=>a.id===h.id)}/>{h.name} · {h.edition}</label>):<p>ยังไม่มีรายการแชมป์</p>}
        </fieldset>
        <label><input type="checkbox" name="confirmed"/>ยืนยันว่าออกจากทีมแล้วและข้อมูลนี้เปิดเผยได้</label>
        <div className="former-actions">
          {!player.published&&<button type="submit" value="draft">บันทึกร่าง</button>}
          <button type="submit" value="publish">{player.published?'อัปเดตหน้าเว็บ':'เผยแพร่'}</button>
          {player.published&&<button type="button" onClick={()=>save.mutate({action:'withdraw',id:player.id,revision:player.revision})}>ถอนการเผยแพร่</button>}
        </div>
      </fieldset>
    </form>}
    {stale&&<p role="alert">รายชื่อเปลี่ยนแล้ว กรุณาเลือกผู้เล่นอีกครั้ง</p>}
    <p role="status">{save.isPending?'กำลังบันทึก…':message}</p>
    {save.isError&&<button onClick={()=>{setPlayer(null);save.reset();notify('');desk.refetch();}}>โหลดรายชื่อใหม่</button>}
  </div>;
}

export default function FormerDesk({demo=false}){
  const [open,setOpen]=useState(demo);
  return <section className={demo?'fc-section former-desk':'former-desk'}>
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)}>Former Players {open?'−':'+'}</button>
    {open&&<Editor demo={demo}/>}
  </section>;
}
