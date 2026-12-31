import VideoArtwork from '../../components/VideoArtwork';
import {useEffect,useRef,useState} from 'react';
import {Link,useSearchParams} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {matches,library,categories,fixtureFor} from '../../services/tv';
import {newsQuery} from '../../repositories/news';
import {tvQuery} from '../../repositories/tv';
import {clubId,fixturesQuery,format,hasScore,matchLink} from '../../services/fixtures';
import {useBroadcast} from '../../services/useBroadcast';
import LivePlayer from '../../components/LivePlayer';
import TimedVideo from '../../components/TimedVideo';
import {clock} from '../../services/segments';
import StudioPlayer from './StudioPlayer';
import cover from '../../assets/images/roster/captains.webp';
import '../../styles/news.css';
import '../../styles/tv.css';

function Player({item,offset=0,close}){
  const dialog=useRef(null),video=useRef(null);
  const [chapter,setChapter]=useState(offset);
  useEffect(()=>{
    const modal=dialog.current;
    modal.showModal();
    if(video.current)video.current.currentTime=item.goals[offset].offset;
    return ()=>modal.close();
  },[item.goals,offset]);
  return <dialog ref={dialog} onCancel={close} aria-label="Swoosh TV">
    <div className="dialog-head"><div className="tag">Swoosh TV / {item.category||'Highlights'}</div>
      <button aria-label="ปิด" onClick={close}>×</button></div>
    <h2>{item.title}</h2>
    {item.goals?<><video ref={video} src={'/project/moments-review/media/'+item.slug+'.mp4'} autoPlay controls muted playsInline
      onTimeUpdate={e=>setChapter(Math.max(0,item.goals.findLastIndex(g=>e.currentTarget.currentTime>=g.offset)))}/>
      <p>{item.goals[chapter].text} · คลิปไม่มีเสียง</p></>:
      item.segments?.length?<TimedVideo video={item.video} segments={item.segments} offset={offset==='all'?'all':offset}/>:
      item.moments?.length?<StudioPlayer story={item}/>:
      <iframe title={item.title} src={'https://www.youtube-nocookie.com/embed/'+item.video+'?playsinline=1&autoplay=1&rel=0'}
        referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen" allowFullScreen/>}
    <div className="chapters">
      {item.goals?.map((g,i)=><button key={g.poster} aria-pressed={i===chapter} onClick={()=>{
        video.current.currentTime=g.offset;video.current.play().catch(()=>{});
      }}>{g.name} · {g.minute}′</button>)}
      {item.article&&<Link to={'/news/'+item.article}>อ่านข่าว →</Link>}
      {item.game&&<Link to={matchLink({cupId:item.cup,matchId:item.game})}>Match Centre →</Link>}
    </div>
  </dialog>;
}

function Broadcast({calendar}){
  const [now,tick]=useState(Date.now);
  const [watch,setWatch]=useState(null);
  useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),15000);return ()=>clearInterval(timer);},[]);
  const live=useBroadcast(calendar,now);
  const game=live?.game||calendar.find(m=>!hasScore(m)&&m.team.some(t=>t?._id===clubId)&&Date.parse(m.kickOff)>now);
  return <section id="live" data-state={live?'now':'off'}>
    <div className="tag"><i/>{live?'Live now':'Matchday Live'}</div>
    {game?<Link to={matchLink(game)}>{game.team.map(t=>t?.name||'TBC').join(' vs ')} · MD {game.matchDay}</Link>:
      <strong>ขณะนี้ไม่มีการถ่ายทอดสด</strong>}
    <span className="schedule">{live?'THE SWOOSH':game?'นัดถัดไป · '+format(game.kickOff,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' ICT':
      <Link to="/matches">ดูโปรแกรมการแข่งขัน →</Link>}</span>
    {live&&<button className="watch" onClick={()=>setWatch(live.id)}>Watch live</button>}
    {live&&watch===live.id&&<LivePlayer broadcast={live} onClose={()=>setWatch(null)}/>}
  </section>;
}

function Filters({values,active,select}){
  return <div className="filters">{['All',...values].map(value=><button key={value}
    aria-pressed={active===value} onClick={()=>select(value)}>{value}</button>)}</div>;
}

export default function TvPage(){
  const {data:calendar=[]}=useQuery(fixturesQuery);
  const news=useQuery(newsQuery),videos=useQuery(tvQuery);
  const [params,setParams]=useSearchParams();
  const [team,filter]=useState('All'),[category,sort]=useState('All');
  const [slide,pick]=useState(0);
  const [local,play]=useState(null);
  const [details,expand]=useState(false);
  const archive=library(videos.data||[],news.data||[]);
  const selected=archive.find(v=>v.id===params.get('video'));
  const games=[...matches].reverse().map(m=>{
    const game=fixtureFor(m,calendar);
    const article=game&&news.data?.find(n=>n.cup===game.cupId&&n.game===game.matchId);
    return {...m,cup:game?.cupId,game:game?.matchId,article:article?.id,title:m.team+' '+m.score+' Swoosh U18'};
  });
  const clip=games.find(g=>g.slug===params.get('clip'));
  const timed=archive.filter(v=>v.segments?.length&&v.result).map(v=>({...v,
    team:[v.result.home,v.result.away].find(name=>!/^swoosh( |$)/i.test(name))||v.result.away}));
  const teams=[...new Set([...games,...timed].map(g=>g.team))];
  const features=[...archive.filter(v=>v.category==='Highlights'&&v.result).slice(0,4),...games];
  const position=features.length?slide%features.length:0;
  const current=features[position];
  const move=step=>{pick((position+step+features.length)%features.length);expand(false);};
  return <div className="tv-page">
    {current?<section id="featured">
      <img className="poster" alt="" src={current.goals?'/project/moments-review/media/'+current.goals[0].poster+'.jpg':current.picture||cover}/>
      <div className="headline">
        <div className="tag">SWOOSH TV &nbsp; / &nbsp; Highlights {current.goals&&' / MD 14'}</div>
        <h1>{current.result?.home||current.team}<em>vs {current.result?.away||'Swoosh U18'}</em></h1>
        <p className="summary">{current.goals?current.goals.map(g=>g.text).join(' · '):current.title}</p>
        <div className="actions"><button className="play primary" onClick={()=>current.id?setParams({video:current.id}):play({item:current})}>Play highlights</button>
          <button aria-expanded={details} onClick={()=>expand(!details)}>Match details</button></div>
        {details&&<div className="tv-detail"><strong>{current.result?current.result.score.join(' – '):current.title}</strong>
          <p>{current.result?current.result.competition+' · '+current.result.season:'22 Dec 2026 · Pre season EAFC27 Road to FTL 7'}</p>
          {current.game&&<Link to={matchLink({cupId:current.cup,matchId:current.game})}>Match Centre →</Link>}</div>}
      </div>
      {features.length>1&&<div className="switch"><button aria-label="นัดก่อนหน้า" onClick={()=>move(-1)}>←</button>
        <span>0{position+1} / 0{features.length}</span><button aria-label="นัดถัดไป" onClick={()=>move(1)}>→</button></div>}
    </section>:<section className="tv-intro"><h1>SWOOSH <em>TV</em></h1></section>}
    <Broadcast calendar={calendar}/>
    {teams.length>0&&<section id="videos">
      <div className="section-title"><h2><em>Moments</em></h2>
        <Filters values={teams} active={team} select={filter}/></div>
      <div className="grid">
        {timed.filter(v=>team==='All'||team===v.team).flatMap(v=>v.segments.map((m,i)=>
          <button className="card" key={v.id+'-'+i} onClick={()=>setParams({video:v.id,moment:String(i)})}>
            <span className="thumb"><img alt="" src={v.picture||cover}/><i/><span>{clock(m.start)} – {clock(m.end)}</span></span>
            <small>{v.team} / {v.title}</small><b>{m.label}</b>
          </button>))}
        {games.filter(g=>team==='All'||team===g.team).flatMap(g=>g.goals.map((m,i)=>
        <button key={m.poster} className="card" onClick={()=>play({item:g,offset:i})}>
          <span className="thumb"><img alt="" src={'/project/moments-review/media/'+m.poster+'.jpg'}/><i/><span>GOAL · {m.minute}′</span></span>
          <small>{g.team} / 22 Dec 2026</small><b>{m.name}</b></button>))}</div>
    </section>}
    {!current&&!archive.length&&!videos.isError&&!news.isError&&<p className="tv-error" role="status">
      {videos.isLoading||news.isLoading?'กำลังโหลดวิดีโอ…':'ยังไม่มีวิดีโอที่เผยแพร่'}</p>}
    {videos.isError||news.isError?<p className="tv-error" role="alert">โหลดคลังวิดีโอได้ไม่ครบ <button onClick={()=>{videos.refetch();news.refetch();}}>ลองใหม่</button></p>:null}
    {params.has('video')&&!selected&&!news.isLoading&&!videos.isLoading&&<p className="tv-error">ไม่พบวิดีโอที่เผยแพร่</p>}
    {archive.length>0&&<section className="tv-library">
      <div className="section-title"><h2>Club <em>videos</em></h2>
        <Filters values={categories.filter(c=>archive.some(v=>v.category===c))} active={category} select={sort}/></div>
      <div className="grid">{archive.filter(v=>category==='All'||v.category===category).map(v=>
        <button className="card" key={v.id} onClick={()=>setParams({video:v.id})}>
          <span className="thumb"><VideoArtwork item={v} calendar={calendar}/><i/></span>
          <small>{v.category}</small><b>{v.title}</b>
          {v.result&&<span>{v.result.home} {v.result.score.join('–')} {v.result.away}</span>}
        </button>)}</div>
    </section>}
    {clip&&<Player item={clip} close={()=>setParams({},{replace:true})}/>}
    {local&&<Player {...local} close={()=>play(null)}/>}
    {selected&&<Player key={selected.id+'-'+selected.revision+'-'+params.get('moment')} item={selected}
      offset={params.has('moment')&&selected.segments?.[Number(params.get('moment'))]?Number(params.get('moment')):'all'} close={()=>setParams({},{replace:true})}/>}
  </div>;
}
