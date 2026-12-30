import {useRef,useState} from 'react';
import '../../styles/highlights.css';

// Public cuts only. Each offset is relative to the edited video for that match.
const matches=[
  {slug:'mumbai',team:'Mumbai United',score:'1 – 0',goals:[
    {name:'Mumbai United',minute:83,offset:0,poster:'mumbai',text:'มุมไบ ยูไนเต็ด ได้ประตูชัยจากลูกเตะมุมในช่วงท้ายเกม'}
  ]},
  {slug:'prakan',team:'Prakan Gang',score:'0 – 2',goals:[
    {name:'ZeaMork',minute:30,offset:0,poster:'zea',text:'ZeaMork ยิงจากลูกเตะมุมฝั่งซ้ายให้สวูชขึ้นนำ 1–0'},
    {name:'TtentT',minute:53,offset:7.5,poster:'ttent',text:'ZeaMork เปิดจากฝั่งขวาให้ TtentT ทำประตูที่สอง'}
  ]}
];

function Reel({match}){
  const player=useRef(null);
  const [index,select]=useState(0);
  const [open,show]=useState(false);
  const [failed,fail]=useState(false);
  const moment=match.goals[index];
  const title=match.team+' vs SWOOSH U18';

  function play(i){
    const video=player.current;
    fail(false);
    show(true);
    select(i);
    if(video.error)video.load();
    video.currentTime=match.goals[i].offset;
    video.play().catch(error=>{
      if(error.name!=='AbortError' && error.name!=='NotAllowedError')fail(true);
    });
  }
  function close(){
    player.current.pause();
    show(false);
    select(0);
    fail(false);
  }
  function update(){
    if(open)select(Math.max(0,match.goals.findLastIndex(m=>m.offset<=player.current.currentTime)));
  }

  return <div className="reel">
    <div>
      <div className="reel-stage">
        <video ref={player} hidden={!open} aria-label={title+' · Highlights'} preload="none"
          src={'/highlights/'+match.slug+'.mp4'} controls playsInline muted
          onTimeUpdate={update} onSeeked={update} onEnded={close} onError={()=>fail(true)}/>
        {!open && <button type="button" className="reel-cover" onClick={()=>play(0)}
          aria-label={'Play highlights · '+title}>
          <img alt="" data-shot={moment.poster} src={'/highlights/'+moment.poster+'.jpg'}/>
          <span className="reel-logo">SWOOSH <b>TV</b></span>
          <span className="reel-caption">
            <span className="news-meta">Goal / {moment.minute}′&emsp;·&emsp;Matchday 14</span>
            <strong>{moment.name}</strong>
            <span className="reel-play">Play highlights</span>
          </span>
        </button>}
      </div>
      <div className="reel-note">
        <span lang="th">ไฮไลต์แบบไม่มีเสียง</span>
        {open && <button type="button" onClick={close}>กลับไปที่ปก</button>}
      </div>
      {failed && <p role="alert" lang="th">เล่นวิดีโอไม่ได้ <button onClick={()=>play(index)}>ลองอีกครั้ง</button></p>}
    </div>
    <aside aria-label={title}>
      <div className="reel-score news-meta">Full time
        <div><span>{match.team}</span><strong>{match.score}</strong><span>SWOOSH U18</span></div>
        Pre season EAFC27 Road to FTL 7
      </div>
      <h3 className="news-meta">Key moments</h3>
      {match.goals.map((m,i)=><button type="button" key={m.poster}
        className="reel-moment" aria-current={i===index} onClick={()=>play(i)}>
        <span><img alt="" data-shot={m.poster} src={'/highlights/'+m.poster+'.jpg'}/></span>
        <span>{m.name}<small className="news-meta">{m.minute}′&emsp;/&emsp;Goal</small></span>
      </button>)}
      <p className="reel-detail" lang="th">{moment.text}</p>
    </aside>
  </div>;
}

export default function MatchHighlights(){
  const [match,pick]=useState(matches[1]);
  return <section className="highlights" aria-label="Swoosh TV">
    <div className="reel-tabs">
      {matches.map((m,i)=><button key={m.slug} type="button" aria-pressed={m===match}
        onClick={()=>pick(m)}>0{i+1}&emsp;{m.team}</button>)}
      <time dateTime="2026-12-22" className="news-meta">22 Dec 2026</time>
    </div>
    <Reel key={match.slug} match={match}/>
  </section>;
}
