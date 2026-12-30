import {useState} from 'react';

export function StoryCover({story}){
  return <div className="news-photo" data-cover={story.picture?'picture':story.cover}
    style={story.picture?{backgroundImage:'url('+story.picture+')'}:undefined}/>;
}

export default function StoryMedia({story}){
  const [playing,setPlaying]=useState(false);
  if(!/^[\w-]{11}$/.test(story.highlight??''))return <StoryCover story={story}/>;
  return <section className="story-tv" aria-label="Swoosh TV">
    <div className="news-meta">SWOOSH TV &nbsp; / &nbsp; Highlights</div>
    {playing?<iframe title="Swoosh TV highlights" allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; encrypted-media"
      src={'https://www.youtube-nocookie.com/embed/'+story.highlight+'?autoplay=1&playsinline=1&rel=0'}/>:
      <button type="button" onClick={()=>setPlaying(true)}>
        <StoryCover story={story}/><span>Play highlights</span>
      </button>}
    {playing&&<button type="button" onClick={()=>setPlaying(false)}>ปิดวิดีโอ</button>}
  </section>;
}
