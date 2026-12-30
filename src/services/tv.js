// Public cuts only. Each offset is relative to the edited video for that match.
export const matches=import.meta.env?.PROD?[]:[
  {slug:'mumbai',team:'Mumbai United',score:'1 – 0',goals:[
    {name:'Mumbai United',minute:83,offset:0,poster:'mumbai',text:'มุมไบ ยูไนเต็ด ได้ประตูชัยจากลูกเตะมุมในช่วงท้ายเกม'}
  ]},
  {slug:'prakan',team:'Prakan Gang',score:'0 – 2',goals:[
    {name:'ZeaMork',minute:30,offset:0,poster:'zea',text:'ZeaMork ยิงจากลูกเตะมุมฝั่งซ้ายให้สวูชขึ้นนำ 1–0'},
    {name:'TtentT',minute:53,offset:7.5,poster:'ttent',text:'ZeaMork เปิดจากฝั่งขวาให้ TtentT ทำประตูที่สอง'}
  ]}
];


export const categories=['Highlights','Interviews','Behind the scenes','Club'];
export function library(videos,news){
  const entries=new Map();
  const key=(v,id)=>JSON.stringify([id,v.cup??null,v.game??null]);
  for(const story of news){
    if(story.highlight)entries.set(key(story,story.highlight),{...story,video:story.highlight,category:'Highlights',article:story.id});
    if(story.moments?.length)entries.set('news-'+story.id,{...story,category:'Highlights',article:story.id});
  }
  for(const item of videos){
    const story=news.find(s=>item.game?item.game===s.game&&item.cup===s.cup:s.highlight===item.video&&!s.game);
    entries.set(key(item,item.video),{...item,article:story?.id,picture:item.picture||story?.picture||null});
  }
  return [...entries.values()].sort((a,b)=>Date.parse(b.updated_at)-Date.parse(a.updated_at));
}
export function fixtureFor(match,calendar){
  const found=calendar.filter(m=>m.team[0]?.name===match.team&&m.team[1]?.name?.toUpperCase()==='SWOOSH U18'&&
    m.fullTime?.join(' – ')===match.score&&new Date(m.kickOff).toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'})==='2026-12-22');
  return found.length===1?found[0]:null;
}
