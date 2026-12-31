import { useSearchParams } from 'react-router-dom';
import MatchCentre from '../../src/pages/public/MatchCentre';
import { clubId } from '../../src/services/fixtures';
import { projectLineups } from '../../supabase/functions/sync-matches/lineups.mjs';
import '../../src/styles/matches.css';
import './demo-portraits.css';

const positions='GK LB CB CB RB DM CM CM LW ST RW'.split(' ');
const names='DemoKeeper Sage DemoBack Reed Finch Echo DemoMid Orbit Moss DemoStriker Nova Sky Jet'.split(' ');
const squad=(away)=>names.map((name,i)=>({
  player:{displayName:away?'Visitor'+(i+1):name},position:positions[i],shirtNumber:i+1
}));
const lineup=rows=>({formation:{name:'4-3-3'},xI:rows.slice(0,11),sub:rows.slice(11)});
const kickOff='2026-12-19T15:30:00.000Z';
const team=[{name:'SWOOSH U18',abb:'SWO',_id:clubId,eaClubId:671277},{name:'Northport FC',abb:'NFC',_id:'demo-away',eaClubId:33}];
const fixture={kickOff,team,tnm:{fullName:'Swoosh Invitational · Demo'},matchDay:14,matchId:101};
const home=squad(false),away=squad(true);
const demoLineup=projectLineups(fixture,{home:lineup(home),away:lineup(away)},kickOff);
function players(rows,visitor){
  return rows.slice(0,11).map(({player},i)=>({
    playername:player.displayName,pos:i===0?'goalkeeper':i<5?'defender':i<8?'midfielder':'forward',
    goals:Number(i===9 || (!visitor && i===8)),assists:Number(i===6 || (!visitor && i===7)),
    rating:i===9?8.7:6.9+i/10,shots:i>=8?3:0,passesmade:i+(visitor?5:10),passattempts:i+13,
    tacklesmade:i%3,tackleattempts:3,saves:i===0?(visitor?3:2):0,redcards:0
  }));
}
const standings=[team[0],team[1],{_id:'hill',name:'Hill FC'},{_id:'city',name:'City'}].map((club,i)=>({
  league:true,club,played:14,gd:[9,4,-4,-9][i],points:[28,23,17,12][i]
}));
export default function ResultReview(){
  const [params,setParams]=useSearchParams();
  const mode=params.get('case') || 'matched';
  const ftSide=rows=>lineup(rows.map((p,i)=>({...p,rawData:i<11 ? {
    matchRating:7.5,shots:i===9?3:0,goals:i===9?(rows===home?2:1):0,assists:0,
    passes:20,passAccuracy:85,tackles:2,tackleSuccessRate:50,saves:0,redCards:0
  }:null})));
  const manual=mode==='manual';
  const match={...fixture,fullTime:manual?[0,3]:[2,1],demoLineup:mode==='missing'?null:demoLineup};
  match.standings=standings;
  match.cupId='demo';
  match.season='2026/27';
  match.report=mode==='hold'?null:{id:match.matchId,kickoff:kickOff,teams:team.map(t=>t._id),
    score:match.fullTime,eaScore:[2,1],squads:[players(home,false),players(away,true)]};
  if (mode==='partial') match.demoLineup=projectLineups(match,{home:null,away:lineup(away)},kickOff);
  if (['ft','mixed'].includes(mode)) {
    match.demoLineup=projectLineups(match,{home:ftSide(home),away:mode==='mixed'?lineup(away):ftSide(away)},kickOff);
    if (mode==='ft') match.report=null;
  }
  return <>
    <div style={{padding:'14px 6%',background:'#211c13',color:'#dbb973'}}>
      <label>ข้อมูลจำลอง <select style={{background:'#151513',padding:8}} value={mode} onChange={e=>setParams({case:e.target.value})}>
        <option value="ft">สถิติ FT ทั้งคู่ ไม่มี EA</option><option value="mixed">FT และ EA สำรองคนละทีม</option>
        <option value="partial">มีสถิติ แต่ขาดรายชื่อฝั่งสโมสร</option>
        <option value="matched">FT มีรายชื่อ ใช้ EA สำรอง</option><option value="hold">พักสถิติ EA</option>
        <option value="manual">แอดมินเลือกสกอร์ต่าง</option><option value="missing">ไม่มีรายชื่อ FT</option>
      </select></label>
    </div>
    <div className="formation-demo"><MatchCentre key={mode} match={match} all={[match,{...fixture,matchId:102,team:[{name:'Hill FC'},{name:'City'}],fullTime:[1,1]}]}/></div>
  </>;
}
