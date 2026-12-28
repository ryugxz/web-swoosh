import {createRoot} from 'react-dom/client';
import { HashRouter,Routes,Route } from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import MatchesPage from '../../src/pages/public/MatchesPage';
import {clubId} from '../../src/services/fixtures';
import logo from '../../src/assets/images/logo-swoosh.png';
import '../../src/styles/club.css';
import '../../src/styles/matches.css';
import '../../src/styles/centre.css';
import './review.css';

const names=['Swoosh U18','Northport FC'];
const roles=['GK','LB','CB','CB','RB','CM','CM','CAM','LW','ST','RW','DM','ST'];
const ids=[1,2,17,26,6,23,24,4,9,88,11,3,14];
const labels='Atlas Echo Reed Finch Vale Luca Orion Kai Moss Ace Nova Sage Rio'.split(' ');
const sheets=Object.values(import.meta.glob('../../src/assets/images/roster/team-*.webp',{eager:true,import:'default'}));
const sprites=[0,9,4,12,3,10,11,2,5,13,6,1,7];
const squad=ids.map((n,i)=>({name:labels[i],shirt_number:n,position:roles[i],id:'demo'+i,photo_url:sheets[Math.floor(sprites[i]/4)]+'#tile'+(sprites[i]%4)}));
const guests='Fox Hale Cruz Voss Lake Nash Gray Cole King Shaw Park Day West'.split(' ');
const rating=[7.1,7.5,7.3,7.6,8.6,8.5,7.2,8.2,7.9,8.9,6.9,7.1,6.7];
const team=[{_id:clubId,name:names[0]},{_id:'demo',abb:'NFC',name:names[1]}];
const kickOff='2026-12-19T15:30:00Z';
const players=(away)=>(away?guests:labels).slice(0,11).map((playername,i)=>({
  playername,pos:roles[i],number:away?i+1:ids[i],rating:+(rating[i]-(away?1:0)).toFixed(1),
  goals:Number(i===9||(!away&&i===8)),assists:Number(i===6||(!away&&i===7)),shots:i>7?(away?2:4):0,
  passesmade:i+(away?6:11),passattempts:i+14,tackleattempts:3,tacklesmade:i%3,saves:i?0:away?4:2,redcards:0
}));
const match={matchId:101,kickOff,team,fullTime:[2,1],report:{id:101,kickoff:kickOff,teams:[clubId,'demo'],score:[2,1],squads:[players(false),players(true)]}};
const client=new QueryClient({defaultOptions:{queries:{enabled:false}}});
client.setQueryData(['squad'],squad.map(p=>({...p,nickname:p.name})));

const base={...match,matchDay:14,cupId:'demo',tnm:{fullName:'Swoosh Invitational'},season:'2026/27'};
const upcoming=(days,id,away)=>({...base,team:away?[{_id:'river',name:'Riverside',abb:'RIV'},team[0]]:team,
  matchDay:14+id-101,matchId:id,kickOff:new Date(Date.now()+days*86400000+15300000).toISOString(),fullTime:[]});
const clubs=[...team,...['River City','Westport','East Athletic','South United','Harbour FC','Lakeside'].map((name,i)=>({
  name,_id:'demo-'+i,abb:['RIV','WPT','EAT','SOU','HFC','LAK'][i]
}))];
const standings=clubs.map(club=>({club,points:0,played:7,gd:0}));
const leagueGames=[];
clubs.forEach((home,i)=>clubs.slice(i+1).forEach((away,k)=>{
  const j=i+k+1;
  const fullTime=[(i*3+j)%4,(j*3+i+2)%5];
  const diff=fullTime[0]-fullTime[1];
  standings[i].gd+=diff;
  standings[j].gd-=diff;
  standings[i].points+=diff>0?3:diff===0?1:0;
  standings[j].points+=diff<0?3:diff===0?1:0;
  leagueGames.push({...base,cupId:'league',tnm:{fullName:'Swoosh Premier League'},standings,
    status:'ONGOING',matchId:200+leagueGames.length,matchDay:leagueGames.length+1,
    kickOff:new Date(Date.UTC(2026,9,leagueGames.length+1,14)).toISOString(),team:[home,away],fullTime});
}));
standings.sort((a,b)=>b.points-a.points||b.gd-a.gd);
client.setQueryData(['ft','calendar'],[
  {...base,matchId:99,season:'2025/26',cupId:'test',kickOff:'2025-11-15T15:30:00Z'},
  ...leagueGames,
  ...Array.from({length:6},(_,i)=>({...base,matchId:90+i,matchDay:7+i,
    kickOff:'2026-11-0'+(i+1)+'T15:30:00Z'})),
  {...base,matchId:100,kickOff:'2026-11-12T15:30:00Z',matchDay:13},base,
  {...base,matchId:105,team:[{name:'Hill FC',abb:'HIL'},{name:'City',abb:'CTY'}],fullTime:[1,1]},
  upcoming(3,102,false),upcoming(6,103,true),
  ...clubs.slice(0,4).map((club,i)=>({...leagueGames[0],matchId:300+i,matchDay:29,
    team:[clubs[7-i],club],fullTime:[],kickOff:new Date(Date.now()+9*86400000).toISOString()}))]);
client.setQueryData(['club-reports'],{101:match.report});
client.setQueryData(['ft-lineups'],{101:{ft_id:101,kickoff:kickOff,teams:[clubId,'demo'],
  sides:[false,true].map(away=>({formation:'4-3-3',starters:players(away),subs:[{playername:away?'Day':'Sage',pos:'DM',number:12}]}))}});
export default function Preview(){return <div className="App">
  <div className="bar"><span className="badge"><img src={logo} alt=""/></span><b>SWOOSH<small>FOOTBALL CLUB</small></b><span>ข้อมูลจำลอง</span></div>
  <HashRouter><Routes><Route path="/" element={<MatchesPage/>}/><Route path="/matches/:matchId?" element={<MatchesPage/>}/></Routes></HashRouter>
</div>}
createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><Preview/></QueryClientProvider>);
