import {useState} from 'react';
import {Navigate,Link,useParams,useSearchParams} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {newsQuery} from '../../repositories/news';
import {matchLink,fixturesQuery} from '../../services/fixtures';
import '../../styles/news.css';
import StoryMedia,{StoryCover} from './StoryMedia';
import TimedVideo from '../../components/TimedVideo';
import {matches,fixtureFor} from '../../services/tv';
import StudioPlayer from './StudioPlayer';
import {tvQuery} from '../../repositories/tv';

function Meta({story}){
  return <div className="news-meta">{story.game?'Match report':'Club news'}
    {story.published_at && <time dateTime={story.published_at}> · {new Date(story.published_at).toLocaleDateString('en-GB',{
      day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Bangkok'
    })}</time>}
  </div>;
}

function AttachedVideo({item,story}){
  const [open,setOpen]=useState(false);
  return <section className="story-tv">
    <div className="news-meta">SWOOSH TV · {item.title}</div>
    {open?<>
      {item.slug?<video style={{width:'100%'}} src={'/project/moments-review/media/'+item.slug+'.mp4'} controls muted autoPlay playsInline/>:
        item.segments?.length?<TimedVideo video={item.video} segments={item.segments} offset="all"/>:
        <iframe title={item.title} src={'https://www.youtube-nocookie.com/embed/'+item.video+'?playsinline=1&autoplay=1'} allow="autoplay; fullscreen" allowFullScreen/>}
      <button onClick={()=>setOpen(false)}>ปิดวิดีโอ</button>
    </>:<button onClick={()=>setOpen(true)}>
      {item.slug?<div className="news-photo" style={{backgroundImage:'url(/project/moments-review/media/'+item.goals[0].poster+'.jpg)'}}/>:
        <StoryCover story={{...story,picture:item.picture||story.picture}}/>}
      <span>Play highlights</span></button>}
  </section>;
}

export function Article({story,preview=false}){
  const {result}=story;
  const {data:videos=[]}=useQuery({...tvQuery,enabled:!!result});
  const {data:calendar=[]}=useQuery({...fixturesQuery,enabled:!!result});
  const related=result?videos.filter(v=>v.game===story.game&&v.cup===story.cup):[];
  const clips=related.filter(v=>v.category==='Highlights');
  const legacy=result&&!clips.length&&!story.highlight&&!story.moments?.length&&matches.find(m=>{
    const fixture=fixtureFor(m,calendar);
    return fixture&&fixture.cupId===story.cup&&fixture.matchId===story.game;
  });
  if(legacy)clips.push({...legacy,id:legacy.slug,title:legacy.team});
  const standalone=story.highlight&&!clips.some(v=>v.video===story.highlight);
  return <article className="news-read" lang="th">
    {story.moments?.length?<StudioPlayer key={story.id} story={story} editor={preview}/>:(standalone||!clips.length)&&<StoryMedia key={story.highlight} story={story}/>}
    {clips.map(item=><AttachedVideo key={item.id+'-'+item.revision} item={item} story={story}/>)}
    <Meta story={story}/>
    <h1>{story.title}</h1>
    {result && <div className="news-score">
      <div><small>{result.competition} · {result.season}</small>
        <strong>{result.home} &nbsp; {result.score.join(' – ')} &nbsp; {result.away}</strong></div>
      <Link to={matchLink({cupId:story.cup,matchId:story.game})} target={preview?'_blank':undefined} rel="noopener">Match Centre →</Link>
    </div>}
    <p>{story.body}</p>
    {!preview&&result&&related.filter(v=>v.category!=='Highlights').map(v=>
      <div key={v.id}><Link to={'/tv?video='+v.id}>SWOOSH TV · {v.title} →</Link></div>)}
  </article>;
}

export default function NewsPage(){
  const {id}=useParams();
  const [params,setParams]=useSearchParams();
  const filter=['club','report','highlights'].includes(params.get('type'))?params.get('type'):'all';
  const highlights=!id && filter==='highlights';
  const {data=[],isLoading,isError,refetch}=useQuery({...newsQuery,enabled:!highlights||import.meta.env.DEV});
  const search=filter==='all'?'':'?type='+filter;
  const [lead,...rest]=data.filter(s=>filter==='all'||Boolean(s.game)===(filter==='report'));
  const story=data.find(s=>s.id===id);
  if(highlights)return <Navigate to="/tv" replace/>;
  if(id && isLoading)return <div className="news-wrap">กำลังโหลดข่าว…</div>;
  if(id && isError)return <div className="news-wrap" role="alert">โหลดข่าวไม่ได้ <button onClick={()=>refetch()}>ลองใหม่</button></div>;
  if(id)return <div className="news-wrap">
    <Link to={'/news'+search}>← กลับหน้าข่าว</Link>
    {story?<Article story={story}/>:<p>ไม่พบข่าวนี้หรือข่าวถูกถอนแล้ว</p>}
  </div>;
  return <div className="news-wrap">
    <div className="news-top"><h1>Club <em>news</em></h1>
      <Link to="/tv">SWOOSH TV →</Link>
      <div className="news-tabs">{Object.entries({all:'All',club:'Club news',report:'Match reports'}).map(([key,title])=>
        <button key={key} aria-pressed={filter===key} onClick={()=>setParams(key==='all'?{}:{type:key})}>{title}</button>)}</div>
    </div>
    {isLoading?<p>กำลังโหลดข่าว…</p>:isError?
      <p role="alert">โหลดข่าวไม่ได้ <button onClick={()=>refetch()}>ลองใหม่</button></p>:
      !lead?<p>ยังไม่มีข่าวในหมวดนี้</p>:<>
      <Link className="news-lead" to={'/news/'+lead.id+search} lang="th">
        <StoryCover story={lead}/>
        <div><Meta story={lead}/><h2>{lead.title}</h2><p>{lead.body.split('\n')[0]}</p><b>{lead.highlight?'Swoosh TV · ดูไฮไลต์':'อ่านต่อ'} →</b></div>
      </Link>
      <div className="news-list">{rest.map(item=><Link key={item.id} to={'/news/'+item.id+search}>
        <StoryCover story={item}/>
        <div><Meta story={item}/><h2>{item.title}</h2><b>{item.highlight?'Swoosh TV · ดูไฮไลต์':'อ่านต่อ'} →</b></div>
      </Link>)}</div>
    </>}
  </div>;
}
