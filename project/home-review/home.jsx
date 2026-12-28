import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {HashRouter, Link, Route, Routes, useLocation} from 'react-router-dom';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {clubId} from '../../src/services/fixtures';
import HomeMatches from '../../src/sections/HomeMatches';
import MatchesPage from '../../src/pages/public/MatchesPage';
import '../../src/styles/club.css';
import './home.css';

const home={_id:clubId,name:'Swoosh U18',abb:'SWO'};
const teams=['Harbour City','Westport','East Athletic','Northport FC','Riverside','Lakeside','South United'].map((name,i)=>({
  name,_id:'demo'+i,abb:['HC','WP','EA','NF','RV','LS','SU'][i]
}));
const start=new Date();
start.setUTCDate(start.getUTCDate()+3);
start.setUTCHours(15,30,0,0);
const calendar=teams.map((team,i)=>({
  team:i%2?[home,team]:[team,home],fullTime:[[1,2],[3,1],[0,2]][i]??[],
  tnm:{fullName:'Swoosh Premier League'},matchDay:12+i,matchId:300+i,cupId:'review',season:'2026/27',
  kickOff:new Date(+start+(i-3)*4*86400000).toISOString()
}));
const client=new QueryClient({defaultOptions:{queries:{enabled:false}}});
client.setQueryData(['ft','calendar'],calendar);
client.setQueryData(['squad'],[]);

export default function Preview(){
  const [past,setPast]=useState(false);
  const {pathname}=useLocation();
  return <div className="App">
    <Routes>
      <Route path="/" element={<>
        <section className="fc-hero"><div>
          <h1><i>The</i><br/>SWOOSH</h1>
          <p>Elegance &nbsp; · &nbsp; Power &nbsp; · &nbsp; Glory</p>
        </div></section>
        <HomeMatches key={String(past)}/>
        <div className="demo-tools">ข้อมูลจำลอง <button onClick={()=>{
          client.setQueryData(['ft','calendar'],past?calendar:calendar.slice(0,3));
          setPast(!past);
        }}>{past?'ดูแบบมีนัดถัดไป':'ดูแบบยังไม่มีนัดถัดไป'}</button></div>
      </>}/>
      <Route path="/matches/:matchId?" element={<><Link className="demo-tools" to="/">← กลับหน้าตัวอย่าง</Link><MatchesPage key={pathname}/></>}/>
    </Routes>
  </div>
}
createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><HashRouter><Preview/></HashRouter></QueryClientProvider>);
