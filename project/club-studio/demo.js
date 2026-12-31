import {mountStudio} from './studio.js';
const games=[
  {teams:['Swoosh U18','North United'],score:[2,0],md:14,date:'22 DEC 2026',time:'22:30'},
  {teams:['River City','Swoosh U18'],score:[1,1],md:15,date:'29 DEC 2026',time:'23:00'}
];
// ลำดับเสื้อบนภาพทีม 0, 1, 2 และ 4 ตามลำดับ สี่ภาพท้ายไม่มีเบอร์
const portraitOrder=['1','3','4','5','6','9','11','14','15','22','23','24','2','17','19','25'];
const people=['11 Kito LW','9 Reno ST','24 Kai RW','15 Beam CM','6 Ace CDM','23 Flynn CAM','3 Lee LB','4 Finn CB','5 Neo CB','2 Max RB','1 Nine GK','17 Jet_SevenTeen ST','22 Tan_FootballClub CB','14 SkyMidfield_2026 CM','19 Moss LW','25 Sun GK'].map(line=>{
  const [num,name,pos]=line.split(' ');
  return {num,name,pos,i:portraitOrder.indexOf(num)};
});

await mountStudio(document,games.map(g=>({...g,opponentLogo:g.md===14?'./north.svg':null,league:'Demo League',season:'26/27'})),people.concat(['River_One','Skywalker_LongName','Jasper','Moon_10'].map((name,i)=>({num:String(i+31),name,pos:'CM'}))));
