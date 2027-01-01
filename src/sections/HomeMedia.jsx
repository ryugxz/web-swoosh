import VideoArtwork from '../components/VideoArtwork';
import {fixturesQuery} from '../services/fixtures';
import {useRef,useState,useLayoutEffect} from 'react';
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {newsQuery} from '../repositories/news';
import {tvQuery} from '../repositories/tv';
import {library,matches} from '../services/tv';
import {StoryCover} from '../pages/public/StoryMedia';
import Arrow from '../components/ArrowUpRight';
import '../styles/news.css';

function category(item){return item.game?'Match reports':'Club news';}

function Feed({items,video=false,calendar=[]}){
  const [filter,set]=useState('All'),rail=useRef(null);
  const [edges,update]=useState({prev:false,next:false});
  const options=['All','Club news','Match reports'].filter(t=>t==='All'||items.some(item=>category(item)===t));
  const active=options.includes(filter)?filter:'All';
  const data=video?items.slice(0,10):items.filter(item=>active==='All'||category(item)===active).slice(0,6);
  useLayoutEffect(()=>{
    const el=rail.current;
    if(!el)return;
    function measure(){
      const prev=el.scrollLeft>1,next=el.scrollWidth-el.clientWidth-el.scrollLeft>1;
      update(old=>old.prev===prev&&old.next===next?old:{prev,next});
    }
    el.scrollLeft=0;
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(el);
    if(el.firstChild)observer.observe(el.firstChild);
    el.addEventListener('scroll',measure);
    return ()=>{observer.disconnect();el.removeEventListener('scroll',measure);};
  },[active,data.length]);
  if(!items.length&&!video)return null;
  const kind=video?'videos':'news';
  function move(n){
    const el=rail.current;
    el.scrollBy({left:n*(el.firstChild.offsetWidth+16),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  return <section id={video?'latest-videos':undefined} className={'feed-media '+(video?'feed-movie':'feed-press')}>
    <div className="feed-heading">
      <h2>Latest <i>{video?'videos':'news'}</i></h2>
      <Link className="fc-textlink" to={video?'/tv':'/news'}>{video?'All videos':'All news'} <Arrow/></Link>
    </div>
    <div className="feed-toolbar">
      {!video&&<div className="feed-choices">{options.map(t=><button key={t} aria-pressed={active===t} onClick={()=>set(t)}>{t}</button>)}</div>}
      {(edges.prev||edges.next)&&<div className="feed-controls">
        <button disabled={!edges.prev} aria-label={'Previous '+kind} onClick={()=>move(-1)}>←</button>
        <button disabled={!edges.next} aria-label={'Next '+kind} onClick={()=>move(1)}>→</button>
      </div>}
    </div>
    {video&&!data.length&&<p role="status">ยังไม่มีวิดีโอเผยแพร่</p>}
    <div className="feed-stories" ref={rail}>{data.map(item=>
      <Link key={item.id} to={item.clip?'/tv?clip='+item.clip:(video?'/tv?video=':'/news/')+encodeURIComponent(item.id)}>
        <div className="feed-artwork">{video?<><VideoArtwork item={item} calendar={calendar}/><b/></>:<StoryCover story={item}/>}</div>
        <span className="feed-copy"><small>{video?item.category:category(item)}</small><strong>{item.title}</strong></span>
      </Link>)}</div>
  </section>;
}

export default function HomeMedia(){
  const news=useQuery(newsQuery),videos=useQuery(tvQuery);
  const {data:calendar=[]}=useQuery(fixturesQuery);
  const stories=news.data||[];
  const films=library(videos.data||[],stories);
  if(import.meta.env.DEV&&!films.length){
    for(const m of [...matches].reverse())films.push({id:m.slug,clip:m.slug,category:'Highlights',
      title:m.team+' '+m.score+' Swoosh U18',picture:'/project/moments-review/media/'+m.goals[0].poster+'.jpg'});
  }
  return <>
    {news.isLoading&&<p className="feed-notice" role="status">กำลังโหลดข่าว…</p>}
    {news.isError&&<p className="feed-notice" role="alert">โหลดข่าวไม่สำเร็จ <button onClick={()=>news.refetch()}>ลองอีกครั้ง</button></p>}
    <Feed items={stories.slice(1)}/>
    {videos.isLoading&&<p className="feed-notice" role="status">กำลังโหลดวิดีโอ…</p>}
    {videos.isError&&<p className="feed-notice" role="alert">โหลดวิดีโอไม่สำเร็จ <button onClick={()=>videos.refetch()}>ลองอีกครั้ง</button></p>}
    {videos.isSuccess&&<Feed video calendar={calendar} items={films}/>}
  </>;
}
