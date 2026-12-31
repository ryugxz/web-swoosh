import {useState} from 'react';
import {Link} from 'react-router-dom';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {tvCommand} from '../../../repositories/tv';
import {categories} from '../../../services/tv';
import {fixturesQuery,clubId,hasScore} from '../../../services/fixtures';
import TimedVideo from '../../../components/TimedVideo';
import {youtubeId,replayKey,posterFile} from '../../../services/newsMedia';
import {useAuth} from '../../../hooks/useAuth';
import '../../../styles/news.css';

const blank={picture:null,segments:[],title:'',category:'Highlights',url:'',fixture:'',approved:false};
const identity=(cup,game)=>JSON.stringify([cup,game]);
function highlightTitle(category,game){
  if(category!=='Highlights'||!game)return '';
  const [home,away]=game.team.map(team=>team?.name?.trim());
  return home&&away?`Highlights: ${home} - ${away}`:'';
}
export default function TvDesk({demo=false}){
  const {user}=useAuth();
  const client=useQueryClient();
  const [form,setForm]=useState(null);
  const [preview,setPreview]=useState(false);
  const [opened,open]=useState(null);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const desk=useQuery({queryKey:['tv-desk',demo?'demo':user?.id],queryFn:()=>tvCommand({action:'editor'}),gcTime:0,retry:false});
  const calendar=useQuery({...fixturesQuery,enabled:!!form});
  const games=(calendar.data||[]).filter(g=>hasScore(g)&&g.team.some(t=>t?._id===clubId)).reverse();
  const findGame=fixture=>games.find(g=>identity(g.cupId,g.matchId)===fixture);
  const game=findGame(form?.fixture);
  const video=form&&youtubeId(form.url);
  const timed=form?.category==='Highlights'&&!!game;
  const valid=!busy&&video&&form.approved&&form.title.trim()&&form.title.length<=100&&!/youtu|https?:|www\./i.test(form.title)&&(!form.fixture||game);
  const save=useMutation({mutationFn:tvCommand,onSuccess:async(_,cmd)=>{
    await Promise.all(['tv-desk','club-tv'].map(key=>client.invalidateQueries({queryKey:[key]})));
    setForm(null);setPreview(false);
    setMessage({publish:'เผยแพร่วิดีโอแล้ว',draft:'บันทึกร่างแล้ว',withdraw:'ถอนวิดีโอแล้ว'}[cmd.action]);
  }});
  function edit(item){
    open(null);setMessage('');setPreview(false);save.reset();
    setForm(item?{...item,url:'https://youtu.be/'+item.video,fixture:item.game?identity(item.cup,item.game):'',approved:false}:blank);
  }
  function update(change){
    const next={...form,...change};
    if('fixture' in change||'category' in change){
      const title=form.title.trim();
      if(!title||/^Highlights\s*:$/i.test(title)||title===highlightTitle(form.category,game)){
        next.title=highlightTitle(next.category,findGame(next.fixture));
      }
    }
    setForm(next);setMessage('');save.reset();
  }
  async function review(mark=false){
    setBusy(true);
    try{
      if(localStorage.getItem(await replayKey(video)))return setMessage('ห้ามใช้วิดีโอเต็มเกมของทีม');
      if(mark)open(video);else setPreview(true);
    }catch{setMessage('ตรวจลิงก์ส่วนตัวไม่ได้ โปรดลองใหม่');}finally{setBusy(false);}
  }
  function submit(action){
    save.mutate({action,id:form.id,revision:form.revision,title:form.title.trim(),category:form.category,
      picture:form.picture,segments:timed?form.segments:[],video,approved:form.approved,cup:game?.cupId??null,game:game?.matchId??null});
  }
  return <section className={'news-desk'+(demo?' news-wrap':'')} lang="th">
    {demo&&<p className="news-demo">Dev · ฐานจำลองเท่านั้น</p>}
    <div className="news-top"><h2>SWOOSH <em>TV</em></h2><Link to="/tv">เปิดหน้าวิดีโอ →</Link></div>
    {message&&<p role="status">{message}</p>}
    {desk.isLoading&&<p>กำลังโหลด…</p>}
    {desk.isError&&<button onClick={()=>desk.refetch()}>โหลดไม่ได้ · ลองใหม่</button>}
    {!form&&desk.data&&<>
      <button className="news-primary" onClick={()=>edit(null)}>+ เพิ่มวิดีโอ</button>
      {!desk.data.length&&<p className="draft-guide">ยังไม่มีวิดีโอ · เลือกคลิปสาธารณะที่อนุญาตให้เผยแพร่แล้ว</p>}
      {desk.data.map(v=><button className="news-entry" key={v.id} onClick={()=>edit(v)}>
        <span>{v.title}</span><small>{v.category} · {!v.published?'ร่าง':v.game&&!v.result?'ตรวจนัด':'เผยแพร่แล้ว'} · แก้ไข</small>
      </button>)}
    </>}
    {form&&<fieldset disabled={save.isPending||busy}>
      {preview?<div className="news-private">
        <div className="news-meta">{form.category}</div><h3>{form.title}</h3>
        {form.picture&&<img className="timed-cover" src={form.picture} alt="ภาพปก"/>}
        {timed&&form.segments.length?<TimedVideo video={video} segments={form.segments}/>:<iframe title="ตัวอย่างวิดีโอ" src={'https://www.youtube-nocookie.com/embed/'+video+'?playsinline=1'}
          referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>}
        <small>ตรวจการเล่นและสิทธิ์เผยแพร่ก่อนยืนยัน</small>
      </div>:<>
        <label>ชื่อวิดีโอ<input maxLength={100} placeholder={form.category==='Highlights'?'Highlights: ทีมเหย้า - ทีมเยือน':''} value={form.title} onChange={e=>update({title:e.target.value})}/></label>
        {form.title.length>100&&<small role="alert">กรุณาย่อชื่อวิดีโอให้ไม่เกิน 100 ตัวอักษร</small>}
        <label>หมวดหมู่<select value={form.category} onChange={e=>{if(!form.segments.length||window.confirm('เปลี่ยนหมวดและล้างจังหวะ?'))update({category:e.target.value,segments:[]});}}>
          {categories.map(c=><option key={c}>{c}</option>)}</select></label>
        <label>ผูกกับนัดที่จบแล้ว<select value={form.fixture} onChange={e=>{if(!form.segments.length||window.confirm('เปลี่ยนนัดและล้างจังหวะ?'))update({fixture:e.target.value,segments:[]});}}>
          <option value="">ไม่ผูกกับนัด</option>
          {form.fixture&&!game&&<option value={form.fixture} disabled>โปรดตรวจนัด</option>}
          {games.map(g=><option key={identity(g.cupId,g.matchId)} value={identity(g.cupId,g.matchId)}>
            {g.team[0].name} {g.fullTime.join('–')} {g.team[1].name} · {g.tnm.fullName} · {g.season} · MD {g.matchDay}
          </option>)}</select></label>
        {calendar.isError&&<button onClick={()=>calendar.refetch()}>โหลดนัดอีกครั้ง</button>}
        <label>ภาพปกวิดีโอ (ถ้ามี)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{
          const file=e.target.files[0];if(!file)return;
          setBusy(true);
          try{update({picture:await posterFile(file)});}catch{setMessage('อ่านภาพไม่ได้ โปรดลองภาพอื่น');}
          finally{setBusy(false);}
        }}/></label>
        {form.picture&&<><img className="timed-cover" src={form.picture} alt="ภาพปก"/><button onClick={()=>update({picture:null})}>ลบภาพปก</button></>}
        <div className="news-private">
          <label>ลิงก์ YouTube สาธารณะ<input type="url" autoComplete="off" value={form.url}
            onChange={e=>{if(!form.segments.length||window.confirm('เปลี่ยนวิดีโอและล้างจังหวะ?')){
              open(null);update({url:e.target.value,approved:false,segments:[]});
            }}}/></label>
          {form.url&&!video&&<p role="alert">ตรวจลิงก์ YouTube แบบ HTTPS</p>}
          <small>ผู้ชมเข้าถึงได้ทั้งคลิป รวมเสียงและภาพหน้าจอ ห้ามใช้ไลฟ์ภายในหรือคลิป Unlisted ของทีม</small>
          <label className="news-check"><input type="checkbox" checked={form.approved}
            onChange={e=>update({approved:e.target.checked})}/>ยืนยันว่าเป็นคลิปสาธารณะที่อนุญาตให้ฝังและเผยแพร่</label>
        </div>
        {form.category==='Highlights'&&<div className="news-private">
          <div className="news-meta">Moments · {form.segments.length}</div>
          <small>เลือกนัดและยืนยันสิทธิ์เพื่อกำหนดช่วงเวลา เมื่อเผยแพร่จะเชื่อมกับข่าวและ Match Centre ของนัดนี้</small>
          {timed&&video&&form.approved&&opened===video?
            <TimedVideo key={video} video={video} segments={form.segments} update={segments=>update({segments})}/>:
            <button disabled={!timed||!video||!form.approved} onClick={()=>review(true)}>เปิดวิดีโอเพื่อเลือกจังหวะ</button>}
        </div>}
      </>}
      {save.isError&&<p role="alert">{{'23505':'มีคลิปนี้ในคลังแล้ว','40001':'มีการแก้ไขจากที่อื่น โปรดโหลดใหม่'}[save.error.code]||'บันทึกไม่ได้ โปรดตรวจข้อมูลอีกครั้ง'}</p>}
      <div className="news-actions">
        {!preview?<button disabled={!valid} className="news-primary" onClick={()=>review()}>ดูตัวอย่าง</button>:<>
          <button onClick={()=>setPreview(false)}>แก้ไขต่อ</button>
          {!form.published&&<button disabled={!valid} onClick={()=>submit('draft')}>บันทึกร่าง</button>}
          <button className="news-primary" disabled={!valid} onClick={()=>submit('publish')}>{form.published?'อัปเดตวิดีโอ':'เผยแพร่'}</button>
        </>}
        {form.published&&<button onClick={()=>{if(window.confirm('ถอนวิดีโอนี้จากคลังสาธารณะ?'))submit('withdraw');}}>ถอนวิดีโอ</button>}
        <button onClick={()=>{setForm(null);setMessage('');}}>ยกเลิก</button>
      </div>
    </fieldset>}
  </section>;
}
