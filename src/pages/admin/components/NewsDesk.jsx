import {useState,useEffect} from 'react';
import {Link} from 'react-router-dom';
import {useQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {fixturesQuery,clubId,hasScore,format} from '../../../services/fixtures';
import {readDesk,saveStory,suggestStory} from '../../../repositories/news';
import {youtubeId,matchDraft,posterFile,replayKey} from '../../../services/newsMedia';
import {ReplaySource,ReplayBatch,MomentEditor} from './ReplayStudio';
import {Article} from '../../public/NewsPage';
import {useAuth} from '../../../hooks/useAuth';

const blank={title:'',body:'',cover:'captains',cup:null,game:null};
const keyOf=m=>JSON.stringify([m.cupId,m.matchId]);
const labels={celebration:'ภาพฉลอง',portrait:'ภาพผู้เล่น',team:'ภาพทีม',action:'จังหวะการแข่งขัน',unclear:'ยังจำแนกภาพไม่ได้'};
const blocked=new Set();

export default function NewsDesk({demo=false}){
  const {user}=useAuth();
  const client=useQueryClient();
  const [draft,setDraft]=useState(null);
  const [preview,setPreview]=useState(false);
  const [notice,setNotice]=useState('');
  const [source,setSource]=useState('');
  const [batch,setBatch]=useState(null);
  const [scanning,setScanning]=useState(false);
  const [linkFirst,setLinkFirst]=useState(false);
  const [reviewed,setReviewed]=useState(false);
  const cuts=demo&&Boolean(draft?.moments?.length);
  const [video,setVideo]=useState('');
  const [approved,setApproved]=useState(false);
  const [busy,setBusy]=useState(false);
  const [feedback,setFeedback]=useState('');
  const privateId=youtubeId(source);
  const highlight=youtubeId(video);
  const [checked,setChecked]=useState(null);
  useEffect(()=>{
    if(!highlight)return;
    let active=true;
    replayKey(highlight).then(key=>{
      if(localStorage.getItem(key))blocked.add(highlight);
      if(active)setChecked(highlight);
    }).catch(()=>{blocked.add(highlight);if(active)setChecked(highlight);});
    return ()=>{active=false;};
  },[highlight]);
  const conflict=highlight&&(highlight===privateId||blocked.has(highlight));
  const queryKey=['news-desk',demo?'demo':user?.id];
  const desk=useQuery({queryKey,queryFn:readDesk,gcTime:0,retry:false});
  const calendar=useQuery({...fixturesQuery,enabled:draft?.cup!=null});
  const games=(calendar.data??[]).filter(m=>hasScore(m)&&m.team.some(t=>t?._id===clubId)).reverse();
  const game=games.find(m=>m.cupId===draft?.cup && m.matchId===draft?.game);
  const saving=useMutation({mutationFn:saveStory,onSuccess:async(id,command)=>{
    await Promise.all([client.invalidateQueries({queryKey}),client.invalidateQueries({queryKey:['club-news']})]);
    setDraft(null);
    setSource('');
    setReviewed(false);
    setPreview(false);
    setNotice({draft:'บันทึกร่างแล้ว',publish:'เผยแพร่แล้ว',withdraw:'ถอนข่าวแล้ว เก็บไว้ในร่าง'}[command.action]);
  }});
  function edit(item){
    setLinkFirst(demo&&item?.cup==='');
    saving.reset();
    setSource('');
    setReviewed(false);
    setVideo(item?.highlight?'https://youtu.be/'+item.highlight:'');
    setApproved(Boolean(item?.highlight));
    setFeedback('');
    setDraft(item);
    setNotice('');
    setPreview(false);
  }
  function change(values){
    setReviewed(false);
    setDraft({...draft,...values});
    saving.reset();
  }
  function save(action){
    const {title,body,cover,id,revision,cup,game,picture}=draft;
    saving.mutate({action,title:title.trim(),body:body.trim(),cover,id,revision,cup,game,picture,highlight,approved,
      ...(demo?{moments:draft.moments?.map(({id,label})=>({id,label}))??[],reviewed}:{})});
  }
  async function generate(){
    if((draft.title||draft.body)&&!window.confirm('แทนที่พาดหัวและเนื้อหาด้วยร่างใหม่?'))return;
    if(!demo){
      change(matchDraft(game,clubId,{lead:'venue'}));
      setFeedback('สร้างร่างจากผลแข่งแล้ว ตรวจข้อความและกดดูตัวอย่างก่อนเผยแพร่');
      return;
    }
    setBusy(true);
    const [scored,conceded]=game.team[0]._id===clubId?game.fullTime:[...game.fullTime].reverse();
    let choice;
    try{
      choice=await suggestStory({scored,conceded,picture:draft.picture});
      setFeedback('AI ในเครื่องเลือกแนวข่าวจากผลแข่ง'+(draft.picture?' · '+labels[choice.photo]:'')+' · โปรดตรวจร่าง');
    }catch{
      setFeedback('AI ในเครื่องไม่พร้อม ใช้แบบร่างจากผลแข่งแทน');
    }finally{setBusy(false);}
    change(matchDraft(game,clubId,choice));
  }
  async function chooseFile(e){
    const file=e.target.files[0];
    if(!file)return;
    e.target.value='';
    setBusy(true);
    try{change({picture:await posterFile(file)});setFeedback('ใช้ภาพนี้เป็นปก โปรดตรวจข้อมูลบนภาพก่อนเผยแพร่');}
    catch{setFeedback('เปิดภาพไม่ได้ ลองใช้ JPEG, PNG หรือ WebP ขนาดไม่เกิน 8 MB');}
    finally{setBusy(false);}
  }
  const links=draft&&/(youtu\.be|youtube(-nocookie)?\.com|https?:\/\/)/i.test(draft.title+' '+draft.body);
  const valid=draft?.title.trim() && draft?.body.trim() && (draft.cup===null||game)&&!links&&
    (!cuts||draft.moments.every(m=>m.label.trim()&&!/https?:|youtu|www\.|[<>]/i.test(m.label)))&&
    (!video.trim()||(highlight&&checked===highlight&&!conflict&&approved));
  const result=game && {competition:game.tnm.fullName,season:game.season,home:game.team[0].name,away:game.team[1].name,score:game.fullTime};
  return <section className={'news-desk'+(demo?' news-wrap':'')} lang="th">
    {demo && <p className="news-demo">Dev · บันทึกในฐานจำลองเท่านั้น</p>}
    <div className="news-top">
      <h2>News <em>desk</em></h2>
      {demo&&<Link to="/demo/tv-desk">จัดการ SWOOSH TV →</Link>}
      <Link to="/news" target="_blank" rel="noopener">เปิดหน้าข่าว →</Link>
    </div>
    {notice && <p role="status">{notice}</p>}
    {desk.isLoading && <p>กำลังโหลด…</p>}
    {desk.isError && <button onClick={()=>desk.refetch()}>โหลดข่าวไม่ได้ · ลองใหม่</button>}
    {!draft && desk.data && <>
      <div className="news-actions">
        <button className="news-primary" onClick={()=>edit({...blank,cup:''})}>{demo?'Generate with AI':'สร้างร่างจากผลแข่ง'}</button>
        <button onClick={()=>edit(blank)}>+ เขียนข่าว</button>
      </div>
      {batch&&<ReplayBatch rows={batch} entries={desk.data} open={edit} close={()=>setBatch(null)}/>}
      {!desk.data.length&&<p className="draft-guide">ยังไม่มีข่าว · เขียนข่าวสโมสรหรือเลือกนัดที่จบแล้วเพื่อเริ่มร่างรายงานผลการแข่งขัน</p>}
      {desk.data.map(item=><button className="news-entry" key={item.id} onClick={()=>edit(item)}>
        <span>{item.title}</span>
        <small>{!item.published_at?'ร่าง':item.game&&!item.result?'ไม่แสดง · ตรวจนัด':'เผยแพร่แล้ว'} · แก้ไข</small>
      </button>)}
    </>}
    {demo&&draft&&draft.cup!==null&&!draft.id&&!preview&&!cuts&&<ReplaySource
      source={source} privateId={privateId} hashFor={replayKey} onBusy={setScanning}
      disabled={Boolean(draft.id||draft.title||draft.body||draft.picture||video||busy)}
      onResults={results=>{setBatch(results);edit(null);}}
      onSource={url=>{
        setSource(url);
        const id=youtubeId(url);
        if(id){
          blocked.add(id);
          replayKey(id).then(key=>localStorage.setItem(key,'1')).catch(()=>setFeedback('จำลิงก์ส่วนตัวได้เฉพาะรอบนี้'));
        }
      }}/>}
    {linkFirst&&draft&&<div className="news-actions studio-options">
      <button disabled={scanning} onClick={()=>setLinkFirst(false)}>เลือกร่างจากผล FT เอง</button>
      <button disabled={scanning} onClick={()=>edit(null)}>ยกเลิก</button>
    </div>}
    {!linkFirst&&draft && <fieldset disabled={saving.isPending||busy||scanning}>
      {preview ? <Article story={{...draft,result,highlight}} preview/> : <>
        <div className="news-fields"><div>
        <label>ประเภท<select disabled={cuts} value={draft.cup===null?'club':'report'}
          onChange={e=>change({cup:e.target.value==='club'?null:'',game:null})}>
          <option value="club">Club news</option><option value="report">Match report</option>
        </select></label>
        {draft.cup!==null && <>
          <label>นัดที่จบแล้ว<select disabled={cuts} value={game?keyOf(game):''} onChange={e=>{
            const chosen=games.find(m=>keyOf(m)===e.target.value);
            change({cup:chosen?.cupId??'',game:chosen?.matchId??null});
          }}>
            <option value="">{calendar.isLoading?'กำลังโหลด…':'เลือกนัด'}</option>
            {games.map(m=><option key={keyOf(m)} value={keyOf(m)}>
              {Number.isFinite(Date.parse(m.kickOff))?format(m.kickOff,{day:'numeric',month:'short',year:'numeric'}):'—'} · {m.team[0].name} {m.fullTime.join('–')} {m.team[1].name} · {m.tnm.fullName}
            </option>)}
          </select></label>
          {calendar.isError && <button onClick={()=>calendar.refetch()}>โหลดนัดไม่ได้ · ลองใหม่</button>}
        </>}
        <label>ภาพปก<select value={draft.picture?'custom':draft.cover} onChange={e=>change({cover:e.target.value,picture:null})}>
          <option value="captains">ทีมสโมสร</option><option value="keeper">ผู้รักษาประตู</option><option value="midfield">กองกลาง</option>
          {draft.picture&&<option value="custom">ภาพที่เลือก</option>}
        </select></label>
        <label>เลือกภาพ Reaction หรือปกจากเครื่อง<input type="file" accept="image/jpeg,image/webp,image/png" onChange={chooseFile}/></label>
        {draft.picture&&<img className="news-still" src={draft.picture} alt="ภาพปกที่เลือก"/>}
        {draft.cup!==null&&<div className="news-actions">
          <button className="news-primary" disabled={!game} onClick={generate}>{demo?'สร้างร่างด้วย AI ในเครื่อง':'สร้างพาดหัวและเนื้อหา'}</button>
        </div>}
        {busy&&<p role="status">กำลังประมวลผลในเครื่อง…</p>}
        {feedback&&<p role="status">{feedback}</p>}
        </div><div>
        <label>พาดหัว<input maxLength={120} value={draft.title} onChange={e=>change({title:e.target.value})}/></label>
        <label>เนื้อหา<textarea maxLength={5000} value={draft.body} onChange={e=>change({body:e.target.value})}/></label>
        {links&&<p role="alert">นำลิงก์ออกจากพาดหัวและเนื้อหาก่อนบันทึก</p>}
        {cuts?<MomentEditor draft={draft} change={change}/>:!draft.highlight?
          <div className="news-private">
            <div className="news-meta">SWOOSH TV</div>
            <small>จัดการ Highlights ใน SWOOSH TV ครั้งเดียว เลือกนัดเดียวกับข่าวเพื่อแสดงวิดีโอในบทความโดยอัตโนมัติ</small>
            {demo&&<Link to="/demo/tv-desk" target="_blank" rel="noopener">จัดการวิดีโอ →</Link>}
          </div>:<div className="news-private">
          <div className="news-meta">SWOOSH TV · Public</div>
          <small>ใช้เฉพาะคลิปที่ตัดแยกแล้ว ห้ามวางลิงก์เกมเต็มของทีม แม้จะตั้งเป็น Unlisted</small>
          <label>ลิงก์ไฮไลต์ที่เผยแพร่ได้ (ถ้ามี)<input type="url" autoComplete="off" value={video}
            onChange={e=>{setVideo(e.target.value);setApproved(false);}}/></label>
          {video.trim()&&!highlight&&<p role="alert">ใส่ลิงก์ YouTube ของคลิปที่ตัดแยกแล้ว</p>}
          {conflict&&<p role="alert">ห้ามใช้วิดีโอเต็มเกมของทีมเป็นไฮไลต์</p>}
          {highlight&&checked===highlight&&!conflict&&<label className="news-check"><input type="checkbox" checked={approved} onChange={e=>setApproved(e.target.checked)}/>ยืนยันว่าเป็นคลิปแยกที่อนุญาตให้เผยแพร่</label>}
        </div>}
        </div></div>
      </>}
      {preview&&cuts&&<div className="news-private">
        <label className="news-check"><input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/>
          ตรวจคู่แข่ง ผล ภาพปก และคลิปทุกจังหวะแล้ว อนุญาตให้เผยแพร่เฉพาะส่วนนี้</label>
      </div>}
      {saving.isError && <p role="alert">{saving.error.message}</p>}
      <div className="news-actions">
        {preview?<button onClick={()=>setPreview(false)}>แก้ไขต่อ</button>:
          <button disabled={!valid} onClick={()=>setPreview(true)}>ดูตัวอย่าง</button>}
        {!draft.published_at && <button disabled={!valid} onClick={()=>save('draft')}>บันทึกร่าง</button>}
        {preview && <button className="news-primary" disabled={!valid||(cuts&&!reviewed)} onClick={()=>save('publish')}>
          {draft.published_at?'อัปเดตข่าว':'เผยแพร่'}</button>}
        {draft.published_at && <button onClick={()=>{if(window.confirm('ถอนข่าวนี้จากหน้าเว็บและเก็บเป็นร่าง?'))save('withdraw');}}>ถอนข่าว</button>}
        <button onClick={()=>edit(null)}>ยกเลิก</button>
      </div>
    </fieldset>}
  </section>;
}
