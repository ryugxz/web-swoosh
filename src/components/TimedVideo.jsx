import {useEffect,useRef,useState} from 'react';
import {clock,seconds,youtubeAPI} from '../services/segments';
import '../styles/timed.css';

export default function TimedVideo({video,segments,update,offset=null}){
  const frame=useRef(null), player=useRef(null), queue=useRef([]), current=useRef(null);
  const [ready,setReady]=useState(false),[error,setError]=useState(''),[active,setActive]=useState(null);
  const [initial]=useState(()=>offset===null?[]:offset==='all'?segments:segments.slice(offset,offset+1));
  function play(items){
    queue.current=items.slice(1);
    const first=items[0];
    setActive(first);current.current=first;
    player.current.loadVideoById({videoId:video,startSeconds:first.start,endSeconds:first.end});
  }
  useEffect(()=>{
    let closed=false,instance,interval;
    const timeout=setTimeout(()=>{if(!closed)setError('ตัวเล่นไม่ตอบสนอง กรุณาลองอีกครั้ง');},18000);
    function finish(){
      if(!current.current)return;
      if(queue.current.length)play(queue.current);
      else {current.current=null;setActive(null);instance.pauseVideo();}
    }
    youtubeAPI().then(YT=>{
      if(closed)return;
      const mount=document.createElement('div');
      frame.current.replaceChildren(mount);
      instance=new YT.Player(mount,{
        host:'https://www.youtube-nocookie.com',videoId:video,
        playerVars:{origin:location.origin,playsinline:1,rel:0},
        events:{
          onReady:()=>{
            if(closed)return;
            clearTimeout(timeout);setError('');player.current=instance;setReady(true);
            if(initial.length)play(initial);
          },
          onStateChange:e=>{
            if(closed)return;
            clearInterval(interval);
            if(e.data===YT.PlayerState.ENDED)finish();
            if(e.data===YT.PlayerState.PLAYING)interval=setInterval(()=>{
              if(current.current&&instance.getCurrentTime()>=current.current.end){
                clearInterval(interval);finish();
              }
            },100);
          },
          onError:()=>{
            if(closed)return;
            clearTimeout(timeout);clearInterval(interval);setReady(false);
            setError('YouTube เล่นวิดีโอนี้ในเว็บไม่ได้ โปรดตรวจสิทธิ์การฝังและสถานะวิดีโอ');
          }
        }
      });
    }).catch(()=>{if(!closed)setError('เชื่อมต่อ YouTube ไม่ได้');});
    return ()=>{closed=true;clearTimeout(timeout);clearInterval(interval);instance?.destroy();};
  },[video,initial]); // eslint-disable-line react-hooks/exhaustive-deps
  function choose(items){
    player.current.pauseVideo();
    play(items);
    if(innerWidth<800)frame.current.scrollIntoView({block:'center'});
  }
  return <div className="timed">
    <div className="timed-frame" ref={frame}/>
    {error&&<p role="alert">{error}</p>}
    {update&&<Editor {...{segments,update,ready,choose,player}}/>}
    {!update&&segments.length>0&&<>
      <div className="timed-row"><strong>Moments</strong>
        <button disabled={!ready} onClick={()=>choose(segments)}>เล่นทุกจังหวะ</button></div>
      {segments.map((m,i)=><div className="timed-row" key={i}>
        <button disabled={!ready} aria-pressed={active===m} onClick={()=>choose([m])}>{m.label} · {clock(m.start)} – {clock(m.end)}</button>
      </div>)}
    </>}
  </div>;
}

const empty={label:'',start:'',end:''};
function Editor({segments,update,ready,choose,player}){
  const [draft,set]=useState(empty),[problem,warn]=useState('');
  function clear(){set(empty);warn('');}
  function submit(test){
    const label=draft.label.trim(),start=seconds(draft.start),end=seconds(draft.end);
    if(!Number.isFinite(start+end)||start>=end||end>86400)return warn('ตรวจเวลาเริ่มและจบ ใช้รูปแบบ 00:15 หรือ 1:02:05');
    const duration=player.current?.getDuration();
    if(duration&&end>duration+.05)return warn('เวลาจบเกินความยาววิดีโอ');
    warn('');
    if(test)return choose([{label,start,end}]);
    if(!label||/youtu|https?:|www\./i.test(label))return warn('กรุณาใส่ชื่อจังหวะโดยไม่มีลิงก์');
    if(segments.length>=40&&draft.index===undefined)return warn('เก็บได้สูงสุด 40 จังหวะ');
    update([...segments.filter((_,i)=>i!==draft.index),{label,start,end}].sort((a,b)=>a.start-b.start));
    clear();
  }
  return <>
    <label>ชื่อจังหวะ<input maxLength={70} value={draft.label} onChange={e=>set({...draft,label:e.target.value})}/></label>
    <div className="timed-row">{['start','end'].map((k,i)=><div key={k}>
      <label>{i?'เวลาจบ':'เวลาเริ่ม'}<input placeholder={i?'00:15':'00:00'} value={draft[k]} onChange={e=>set({...draft,[k]:e.target.value})}/></label>
      <button disabled={!ready} onClick={()=>set({...draft,[k]:clock(player.current.getCurrentTime())})}>ใช้เวลานี้เป็นจุด{i?'จบ':'เริ่ม'}</button>
    </div>)}</div>
    {problem&&<p role="alert">{problem}</p>}
    <div className="timed-row"><button disabled={!ready} onClick={()=>submit(true)}>ลองเล่นช่วงนี้</button>
      <button onClick={()=>submit(false)}>{draft.index===undefined?'เพิ่มจังหวะ':'บันทึกการแก้ไข'}</button>
      <button onClick={clear}>ล้างช่อง</button></div>
    {segments.map((m,i)=><div key={i} className="timed-row">
      <button disabled={!ready} onClick={()=>choose([m])}>{m.label} · {clock(m.start)} – {clock(m.end)}</button>
      <button onClick={()=>{warn('');set({label:m.label,start:clock(m.start),end:clock(m.end),index:i});}}>แก้ไข</button>
      <button onClick={()=>{clear();update(segments.filter((_,j)=>j!==i));}}>ลบ</button>
    </div>)}
  </>;
}
