import '../../../src/styles/club.css';
import SquadSection from '../../../src/sections/SquadSection';
import HistoryReview from './HistoryReview';
import { Link,Navigate,Route,Routes,useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useSquad } from '../../../src/hooks/queries/usePlayerQueries';
import PlayerProfilePage from '../../../src/pages/public/PlayerProfilePage';
import AdminDemo from './AdminDemo';

export default function Review(){
  const {data:players,isError}=useSquad();
  const {pathname,hash:section}=useLocation();
  useEffect(()=>{window.scrollTo(0,0)},[pathname]);
  if(isError) return <p role="alert">เปิดฐานทดลองไม่ได้ กรุณาปิดแท็บทดลองอื่นแล้วเปิดใหม่</p>;
  if(!players) return <p>กำลังเปิดฐานทดลอง · Swoosh FC</p>;
  const mid=players.find(p=>p.name==='DemoMid');
  const target='/player/'+mid.id;
  return <>
    <nav className="review-nav">
      <small>SWOOSH / 02.6 · ข้อมูลจำลอง</small>
      <Link aria-current={pathname.startsWith('/player')?'page':undefined} to={target}>Player</Link>
      <Link aria-current={pathname==='/squad'?'page':undefined} to="/squad">Squad</Link>
      <Link aria-current={pathname==='/admin'?'page':undefined} to="/admin">Admin</Link>
      <Link aria-current={pathname==='/history'?'page':undefined} to="/history">Import</Link>
    </nav>
    <Routes>
      <Route path="/history" element={<HistoryReview players={players}/>}/>
      <Route path="/admin" element={<AdminDemo/>}/>
      <Route path="/player/:id" element={<PlayerProfilePage/>}/>
      <Route path="/squad" element={<SquadSection full/>}/>
      <Route path="/" element={section==='#squad-section'?<SquadSection/>:<Navigate to={target} replace/>}/>
      <Route path="*" element={<Navigate to={target} replace/>}/>
    </Routes>
  </>;
}
