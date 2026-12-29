import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSquad } from '../../../hooks/queries/usePlayerQueries';
import { reviewEaPlayers } from '../../../repositories/seasonsRepository';
import '../../../styles/match-sync.css';

const key=['admin-ea-players'];
const date=new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Bangkok'});

function Entry({row,players,save,busy}) {
  const [selected,setSelected]=useState('');
  const linked=players.find(p=>p.id===row.player);
  const action=row.player?'remove':'confirm';
  const blocked=row.blocked??[];
  return <div className="ea-entry">
    <div><small>{date.format(new Date(row.kickoff))} · {row.opponent}</small>
      <h4>{row.name}</h4>
      <span>ประตู {row.goals??'—'} · แอสซิสต์ {row.assists??'—'}</span>
    </div>
    <div>
      {row.player ? <strong>{linked?.name??'ผู้เล่นที่ปิดใช้งาน'}</strong> :
        <select aria-label={'เลือกผู้เล่นสำหรับ '+row.name} value={selected} disabled={busy||row.conflict}
          onChange={e=>setSelected(e.target.value)}>
          <option value="">เลือกผู้เล่น Swoosh</option>
          {players.map(p=><option key={p.id} value={p.id} disabled={blocked.includes(p.id)}>
            {p.shirt_number!=null?'#'+p.shirt_number+' · ':''}{p.name}{blocked.includes(p.id)?' · ยังยืนยันไม่ได้':''}
          </option>)}
        </select>}
      <p>{row.conflict?'ข้อมูลซ้ำ · ระงับสถิติ':
        blocked.includes(row.player)?'ยังไม่นับนัดนี้ · รอตรวจการลงเล่น':
        row.held?'พักการจับคู่อัตโนมัติ':
        row.automatic?'จับคู่อัตโนมัติ':
        row.player?'ยืนยันโดยผู้ดูแล':row.needsReview?'รอตรวจข้อมูลที่ขัดกัน':'รอตรวจ'} · {row.reusable?'ทุกนัดที่ใช้รหัสนี้':'เฉพาะนัดนี้'}</p>
    </div>
    <button type="button" disabled={busy||(!row.player&&(!selected||row.conflict))}
      onClick={()=>save({action,player:row.player||selected,game:row.game,slot:row.slot,name:row.name,cup:row.cup,match:row.match})}>
      {row.player?'ถอนการยืนยัน':'ยืนยัน'}
    </button>
  </div>;
}

export default function EaPlayers(){
  const client=useQueryClient();
  const squad=useSquad();
  const query=useQuery({queryKey:key,queryFn:()=>reviewEaPlayers(),retry:false,gcTime:0});
  const edit=useMutation({mutationFn:reviewEaPlayers,onSuccess:async rows=>{
    client.setQueryData(key,rows);
    await client.invalidateQueries({queryKey:['football-profile']});
  }});
  return <section className="ea-review" lang="th">
    <h3>ยืนยันผู้เล่น EA</h3>
    <p>ตรวจเฉพาะรายการที่ระบบจับคู่ไม่ได้ เมื่อถอนการยืนยัน ระบบจะพักการจับคู่รหัสนั้นจนกว่าจะยืนยันใหม่</p>
    {edit.isError&&<p role="alert">บันทึกไม่ได้ โปรดตรวจว่าผู้เล่นซ้ำหรืออยู่ระหว่างรอยืนยัน แล้วโหลดใหม่</p>}
    {query.isError||squad.isError||edit.isError ?
      <button onClick={()=>{edit.reset();query.refetch();squad.refetch();}}>โหลดใหม่</button> :
      query.isPending||squad.isPending ? <p>กำลังโหลด…</p> :
      !query.data.length ? <p>ไม่มีรายงานที่เข้าเกณฑ์</p> :
      query.data.map(row=><Entry key={[row.game,row.slot,row.player].join('/')} row={row}
        players={squad.data} save={edit.mutate} busy={edit.isPending||query.isFetching}/>)}
  </section>;
}
