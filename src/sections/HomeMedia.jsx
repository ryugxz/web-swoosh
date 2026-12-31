import {useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {newsQuery} from '../repositories/news';
import {tvQuery} from '../repositories/tv';
import {library} from '../services/tv';
import {StoryCover} from '../pages/public/StoryMedia';
import Arrow from '../components/ArrowUpRight';
import '../styles/news.css';

function category(item){return item.game?'Match reports':'Club news';}

function Feed({items,video=false}){
  const [filter,set]=useState('All'),rail=useRef(null);
  if(!items.length)return null;
  const options=['All','Club news','Match reports'].filter(t=>t==='All'||items.some(item=>category(item)===t));
  const active=options.includes(filter)?filter:'All';
  const data=video?items.slice(0,10):items.filter(item=>active==='All'||category(item)===active).slice(0,6);
  function move(n){
    const el=rail.current;
    el.scrollBy({left:n*(el.firstChild.offsetWidth+16),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  return <section className={'feed-media '+(video?'feed-movie':'feed-press')}>
    <h2>Latest <i>{video?'videos':'news'}</i></h2>
    {video?<div className="feed-controls">{data.length>1&&<><button aria-label="Previous videos" onClick={()=>move(-1)}>←</button><button aria-label="Next videos" onClick={()=>move(1)}>→</button></>}</div>:
      <div className="feed-choices">{options.map(t=><button key={t} aria-pressed={active===t} onClick={()=>set(t)}>{t}</button>)}</div>}
    <div className="feed-stories" ref={rail}>{data.map(item=>
      <Link key={item.id} to={(video?'/tv?video=':'/news/')+encodeURIComponent(item.id)}>
        <div className="feed-artwork"><StoryCover story={{...item,cover:item.cover||'captains'}}/>{video&&<b/>}</div>
        <span className="feed-copy"><small>{video?item.category:category(item)}</small><strong>{item.title}</strong></span>
      </Link>)}</div>
    <Link className="fc-textlink" to={video?'/tv':'/news'}>{video?'SWOOSH TV':'All news'} <Arrow/></Link>
  </section>;
}

export default function HomeMedia(){
  const {data:news=[]}=useQuery(newsQuery);
  const {data:videos=[]}=useQuery(tvQuery);
  return <><Feed items={news}/><Feed video items={library(videos,news)}/></>;
}
