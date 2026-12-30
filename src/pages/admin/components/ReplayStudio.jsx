import {useEffect,useRef,useState} from 'react';
import {studio} from '../../../repositories/news';
import StudioPlayer from '../../public/StudioPlayer';

function clock(seconds){
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
}

export function ReplaySource({source,onSource,privateId,hashFor,onResults,disabled,onBusy}){
  const [state,setState]=useState({});
  const current=useRef(null);
  const [review,setReview]=useState(false);
  useEffect(()=>()=>{current.current?.abort();},[]);
  const scanning=['lookup','scan','draft'].includes(state.phase);
  async function analyse(){
    const controller=new AbortController();
    current.current=controller;
    setState({phase:'lookup'});
    setReview(false);
    onBusy(true);
    try{
      const hash=(await hashFor(privateId)).split(':').at(-1);
      const initial=await studio({op:'start',hash});
      if(initial.id){
        const cancel=()=>studio({op:'cancel',id:initial.id}).catch(()=>{});
        if(controller.signal.aborted){cancel();return;}
        controller.signal.addEventListener('abort',cancel,{once:true});
      }
      let next=initial;
      while(!controller.signal.aborted){
        setState(next);
        if(next.phase==='done'){
          if(next.results.length)onResults(next.results);
          break;
        }
        if(!['scan','draft'].includes(next.phase))break;
        await new Promise(resolve=>setTimeout(resolve,900));
        if(!controller.signal.aborted)next=await studio({op:'status',id:initial.id});
      }
    }catch{if(!controller.signal.aborted)setState({phase:'error'});}
    finally{if(current.current===controller){current.current=null;onBusy(false);}}
  }
  const message={
    lookup:'กำลังตรวจคลังทีม…',scan:'กำลังอ่านสกอร์และแยกนัดจากภาพ',draft:'กำลังเทียบ FT ตัดคลิป และร่างข่าวในเครื่อง',
    waiting:'รอภาพ · ยังไม่มีต้นฉบับของลิงก์นี้ในคลังทีม กดวิเคราะห์อีกครั้งเมื่อมีภาพแล้ว',
    error:'วิเคราะห์ไม่สำเร็จ โปรดตรวจไฟล์และเครื่องมือในเครื่องแล้วลองใหม่',
    busy:'เครื่องกำลังวิเคราะห์อีกคลิป โปรดลองใหม่ภายหลัง',
    done:'ยังอ่านคู่แข่งจากภาพไม่ได้ ตรวจกรอบสกอร์หรือเลือกร่างจากผล FT ด้านล่าง'
  }[state.phase];
  return <section className="news-private studio-input">
    <div className="news-meta">Team replay · Private</div>
    <div className="studio-link">
      <label>ลิงก์เต็มเกม YouTube<input type="url" autoComplete="off" spellCheck={false} placeholder="https://www.youtube.com/live/…"
        disabled={scanning} value={source} onChange={e=>{setReview(false);setState({});onSource(e.target.value);}}/></label>
      {scanning?<button type="button" onClick={()=>{current.current?.abort();setState({});}}>หยุดวิเคราะห์</button>:
        <button type="button" className="news-primary" disabled={!privateId||disabled} onClick={analyse}>วิเคราะห์เกม</button>}
    </div>
    <small>ใช้ภาพจากคลังทีมในเครื่องเท่านั้น · แยกนัดตาม FT และเตรียมร่างให้ตรวจ ไม่เผยแพร่อัตโนมัติ</small>
    {!source&&!disabled&&<button type="button" onClick={()=>onSource('https://youtu.be/DemoDesk001')}>ใส่ลิงก์ตัวอย่าง · 2 นัดจำลอง</button>}
    {disabled&&<small>เริ่มร่างใหม่เพื่อวิเคราะห์คลิปอื่นโดยไม่ทับงานที่กำลังแก้</small>}
    {source&&!privateId&&<p role="alert">กรุณาใช้ลิงก์ YouTube แบบ HTTPS</p>}
    {message&&<p role="status">{message}{scanning&&state.progress!=null?' · '+state.progress+'%':''}</p>}
    {scanning&&<progress aria-label="ความคืบหน้า" value={state.progress} max={100}/>}
    {privateId&&privateId!=='DemoDesk001'&&!scanning&&<button type="button" onClick={()=>setReview(!review)}>{review?'ปิดเกมเต็ม':'เปิดดูในแอดมิน'}</button>}
    {review&&privateId&&<iframe title="เกมเต็มส่วนตัว" referrerPolicy="strict-origin-when-cross-origin"
      src={'https://www.youtube-nocookie.com/embed/'+privateId+'?playsinline=1'} allowFullScreen/>}
  </section>;
}

export function ReplayBatch({rows,entries,open,close}){
  return <section className="studio-batch">
    <div className="news-top"><h3>ผลวิเคราะห์ · {rows.length} ช่วง</h3><button onClick={close}>ปิดผลวิเคราะห์</button></div>
    {rows.map(({teams,score,start,end,reason,draft,ai})=>{
      const existing=draft&&entries.find(s=>s.game===draft.game&&s.cup===draft.cup);
      return <div className="studio-row" key={start}>
        {draft&&<img src={draft.picture} alt=""/>}
        <div><div className="news-meta">{clock(start)} – {clock(end)} · {draft?draft.moments.length+' จังหวะ':'ตรวจสอบ'}</div>
          <strong>{teams[0]} {score.join('–')} {teams[1]}</strong>
          <small>{reason|| (existing?'มีข่าวของนัดนี้แล้ว · เก็บฉบับเดิมไว้':ai?'ร่างจาก AI ในเครื่องและ FT':'AI ไม่พร้อม · ใช้ร่างจาก FT')}</small>
        </div>
        {draft&&<div className="news-actions">
          <button onClick={()=>open(existing||draft)}>{existing?'เปิดฉบับเดิม':'ตรวจร่าง'}</button>
          {existing&&<button onClick={()=>open({...existing,...draft,highlight:null})}>ตรวจร่างใหม่</button>}
        </div>}
      </div>;
    })}
  </section>;
}

export function MomentEditor({draft,change}){
  const [index,setIndex]=useState(0);
  const [error,setError]=useState('');
  const moment=draft.moments[index];
  const player=useRef(null);
  async function cover(){
    try{
      const video=player.current;
      if(video?.readyState>=2&&video.currentTime>0){
        video.pause();
        const canvas=document.createElement('canvas');
        canvas.width=video.videoWidth;
        canvas.height=video.videoHeight;
        canvas.getContext('2d').drawImage(video,0,0);
        for(const quality of [.83,.65,.45,.32]){
          const picture=canvas.toDataURL('image/jpeg',quality);
          if(picture.length<=150000){change({picture});return;}
        }
        throw Error();
      }
      change({picture:moment.poster||(await studio({op:'media',id:moment.id,editor:true})).poster});
    }catch{setError('โหลดภาพไม่ได้ โปรดลองใหม่');}
  }
  return <section className="news-private">
    <div className="news-meta">Moments · {draft.moments.length}</div>
    <StudioPlayer story={draft} editor index={index} onIndex={setIndex} videoRef={player}/>
    <small>หยุดคลิปตรงภาพที่ชอบ แล้วกดใช้ภาพนี้เป็นปก</small>
    <label>ชื่อจังหวะ<input maxLength={80} value={moment.label} onChange={e=>change({
      moments:draft.moments.map((m,i)=>i===index?{...m,label:e.target.value}:m)
    })}/></label>
    {moment.start!=null&&<small>ช่วงคลิป {clock(moment.start)} – {clock(moment.end)}</small>}
    <div className="news-actions">
      <button type="button" onClick={cover}>ใช้ภาพนี้เป็นปก</button>
      <button type="button" onClick={()=>{
        change({moments:draft.moments.filter((_,i)=>i!==index)});
        setIndex(0);
      }}>นำจังหวะนี้ออก</button>
    </div>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
