import {useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import '../styles/matchday.css';

export default function LivePlayer({broadcast,onClose}) {
  const ref=useRef(null);
  useEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  const {game,id}=broadcast;
  const title=game.team.map(t=>t.name).join(' vs ');
  return createPortal(<dialog ref={ref} className="live-player" aria-label={title}
    onCancel={onClose}>
    <div><span className="air-badge">Live</span><strong>{title} · MD {game.matchDay}</strong>
      <button type="button" onClick={onClose}>Close</button></div>
    <iframe title={'SWOOSH TV · '+title}
      src={'https://www.youtube-nocookie.com/embed/'+id+'?autoplay=1&playsinline=1&rel=0'}
      referrerPolicy="strict-origin-when-cross-origin"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen/>
  </dialog>,document.body);
}
