import { useState } from 'react';
import crest from '../../src/assets/images/logo-swoosh.png';
import { MatchSyncView } from '../../src/pages/admin/components/MatchSync';
import { archiveInput, prepareReviews } from '../../supabase/functions/sync-matches/sync.mjs';
import { base, extra, fixtures, detail, observed, offline } from './sample.mjs';

const scenarios = ['ปกติ', 'ข้อมูลสำรองเก่า', 'EA ไม่ตอบสนอง', 'เสี่ยงเกมตกหล่น','ซิงก์ FT ล้มเหลว'];
const now = Date.parse(observed)+60000;
const seed = archiveInput({games:base},false).games;
const initialRows=await review(seed,[],{});

async function review(games,old,edit){
  const rows=await prepareReviews({fixtures,games,old,edit,detail});
  return rows.map(row=>({...row,ft_id:row.id}));
}

function Sandbox({mode}){
  const checked=mode===1?offline:observed;
  const [ea,setEa]=useState({checked_at:checked,last_attempt_at:checked,new_at:checked,new_source:'windows',
    source:'windows',added:4,archived:4,duplicates:0,rejected:0,gap:mode===3,failed:mode===2});
  const [games,setGames]=useState(seed);
  const [rows,setRows]=useState(initialRows);
  const [state,setState]=useState({status:mode===4?'failed':'done',ft_success_at:observed});
  const [message,setMessage]=useState('');
  async function run(edit){
    try {
      let next=games;
      let note='';
      if(edit.ackGap){setEa({...ea,gap:false});setMessage('รับทราบคำเตือนแล้ว');return}
      if(edit.games){
        const input=archiveInput(edit,false);
        if(!input.games.length){setMessage('ไม่พบ friendlyMatch ของ Swoosh');return}
        const unique=new Map(games.map(g=>[g.id,g]));
        for(const game of input.games) if(!unique.has(game.id)) unique.set(game.id,game);
        next=[...unique.values()];
        const added=next.length-games.length;
        const duplicates=input.games.length-added;
        setGames(next);
        setEa({...ea,source:'json',added,duplicates,rejected:input.rejected_count,
          archived:next.length,imported_at:observed,...(added?{new_source:'json',new_at:observed}:{})});
        note='ใหม่ '+added+' · ซ้ำ '+duplicates+' · ';
      }
      if(mode===4){setMessage(note+'ซิงก์ FT ไม่สำเร็จ · เก็บคลังเดิมไว้');return}
      setRows(await review(next,rows,edit));
      setState({status:'done',ft_success_at:new Date(now).toISOString()});
      setMessage(note+'ตรวจสอบผล FT แล้ว');
    } catch {setMessage('ตรวจสอบข้อมูลและตัวเลือกอีกครั้ง')}
  }
  return <>
    <button className="sample" onClick={()=>run({games:[extra]})}>ลองนำเข้าเกมตัวอย่าง #104</button>
    <MatchSyncView data={{state,rows,ea}} run={run} busy={false} message={message} now={now}/>
  </>;
}

export default function SyncPreview(){
  const [mode,setMode]=useState(1);
  const [round,setRound]=useState(0);
  return <>
    <header><div className="wrap bar"><img src={crest} alt=""/><b>SWOOSH<small>CLUB MANAGEMENT</small></b>
      <a style={{marginLeft:'auto'}} href="/project/">← Project Office</a></div></header>
    <main className="wrap sync">
      <div className="scenario"><b>ทดสอบหน้า Admin · ข้อมูลสมมติเท่านั้น</b>
        <select aria-label="สถานการณ์" value={mode} onChange={e=>setMode(Number(e.target.value))}>
          {scenarios.map((s,i)=><option key={s} value={i}>{s}</option>)}
        </select><button onClick={()=>setRound(round+1)}>เริ่มใหม่ ↺</button></div>
      <Sandbox key={mode+'-'+round} mode={mode}/>
      <footer>การเปลี่ยนแปลงอยู่ในหน่วยความจำของหน้านี้เท่านั้น · รีเฟรชเพื่อล้างการทดลอง</footer>
    </main>
  </>;
}
