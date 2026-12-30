import {Link,useParams,useSearchParams} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {newsQuery} from '../../repositories/news';
import {matchLink} from '../../services/fixtures';
import '../../styles/news.css';
import StoryMedia,{StoryCover} from './StoryMedia';
import MatchHighlights from './MatchHighlights';

function Meta({story}){
  return <div className="news-meta">{story.game?'Match report':'Club news'}
    {story.published_at && <time dateTime={story.published_at}> · {new Date(story.published_at).toLocaleDateString('en-GB',{
      day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Bangkok'
    })}</time>}
  </div>;
}

export function Article({story,preview=false}){
  const {result}=story;
  return <article className="news-read" lang="th">
    <StoryMedia key={story.highlight} story={story}/>
    <Meta story={story}/>
    <h1>{story.title}</h1>
    {result && <div className="news-score">
      <div><small>{result.competition} · {result.season}</small>
        <strong>{result.home} &nbsp; {result.score.join(' – ')} &nbsp; {result.away}</strong></div>
      <Link to={matchLink({cupId:story.cup,matchId:story.game})} target={preview?'_blank':undefined} rel="noopener">Match Centre →</Link>
    </div>}
    <p>{story.body}</p>
  </article>;
}

export default function NewsPage(){
  const {id}=useParams();
  const [params,setParams]=useSearchParams();
  const filter=['club','report','highlights'].includes(params.get('type'))?params.get('type'):'all';
  const highlights=!id && filter==='highlights';
  const {data=[],isLoading,isError,refetch}=useQuery({...newsQuery,enabled:!highlights});
  const search=filter==='all'?'':'?type='+filter;
  const [lead,...rest]=data.filter(s=>filter==='all'||Boolean(s.game)===(filter==='report'));
  const story=data.find(s=>s.id===id);
  if(id && isLoading)return <div className="news-wrap">กำลังโหลดข่าว…</div>;
  if(id && isError)return <div className="news-wrap" role="alert">โหลดข่าวไม่ได้ <button onClick={()=>refetch()}>ลองใหม่</button></div>;
  if(id)return <div className="news-wrap">
    <Link to={'/news'+search}>← กลับหน้าข่าว</Link>
    {story?<Article story={story}/>:<p>ไม่พบข่าวนี้หรือข่าวถูกถอนแล้ว</p>}
  </div>;
  return <div className="news-wrap">
    <div className="news-top"><h1>{highlights?<>Match <em>highlights</em></>:<>Club <em>news</em></>}</h1>
      <div className="news-tabs">{Object.entries({all:'All',club:'Club news',report:'Match reports',highlights:'Highlights'}).map(([key,title])=>
        <button key={key} aria-pressed={filter===key} onClick={()=>setParams(key==='all'?{}:{type:key})}>{title}</button>)}</div>
    </div>
    {highlights?null:isLoading?<p>กำลังโหลดข่าว…</p>:isError?
      <p role="alert">โหลดข่าวไม่ได้ <button onClick={()=>refetch()}>ลองใหม่</button></p>:
      !lead?(filter==='all'?null:<p>ยังไม่มีข่าวในหมวดนี้</p>):<>
      <Link className="news-lead" to={'/news/'+lead.id+search} lang="th">
        <StoryCover story={lead}/>
        <div><Meta story={lead}/><h2>{lead.title}</h2><p>{lead.body.split('\n')[0]}</p><b>{lead.highlight?'Swoosh TV · ดูไฮไลต์':'อ่านต่อ'} →</b></div>
      </Link>
      <div className="news-list">{rest.map(item=><Link key={item.id} to={'/news/'+item.id+search}>
        <StoryCover story={item}/>
        <div><Meta story={item}/><h2>{item.title}</h2><b>{item.highlight?'Swoosh TV · ดูไฮไลต์':'อ่านต่อ'} →</b></div>
      </Link>)}</div>
    </>}
    {(highlights || filter==='all') && <MatchHighlights/>}
  </div>;
}
