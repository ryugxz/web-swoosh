import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {studio} from '../../repositories/news';

export default function StudioPlayer({story,editor=false,index,onIndex,videoRef}){
  const [selected,setSelected]=useState(0);
  const active=index??selected;
  const moment=story.moments[active];
  const media=useQuery({queryKey:['studio-cut',moment.id,editor],gcTime:0,retry:false,
    queryFn:()=>studio({op:'media',id:moment.id,editor})});
  return <section className="studio-player" aria-label="SWOOSH TV">
    {media.data?<video key={moment.id} ref={videoRef} muted controls playsInline preload="metadata"
      poster={index==null&&active===0&&story.picture||media.data.poster} src={media.data.clip} aria-label={moment.label}/>:
      media.isError?<button onClick={()=>media.refetch()}>โหลดคลิปไม่ได้ · ลองใหม่</button>:<p>กำลังโหลดคลิป…</p>}
    <div className="news-tabs">{story.moments.map((m,i)=><button type="button" key={m.id} aria-pressed={active===i}
      onClick={()=>(onIndex||setSelected)(i)}>{m.label}</button>)}</div>
    <small>SWOOSH TV · ไฮไลต์ไม่มีเสียง</small>
  </section>;
}
