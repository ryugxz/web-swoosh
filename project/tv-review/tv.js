const $=s=>document.querySelector(s);
const games=[
  {team:'Prakan Gang',score:'0–2',file:'prakan',summary:'ZeaMork และ TtentT ยิงคนละประตู พาสวูชเก็บชัยนอกบ้าน',moments:[
    {name:'ZeaMork',minute:30,time:0,cover:'zea',text:'ZeaMork ยิงขึ้นนำ 1–0 จากลูกเตะมุมฝั่งซ้าย'},
    {name:'TtentT',minute:53,time:7.5,cover:'ttent',text:'TtentT ทำประตูที่สองให้สวูชในครึ่งหลัง'}
  ]},
  {team:'Mumbai United',score:'1–0',file:'mumbai',summary:'มุมไบ ยูไนเต็ด ได้ประตูชัยจากลูกเตะมุมช่วงท้ายเกม',moments:[
    {name:'Mumbai United',minute:83,time:0,cover:'mumbai',text:'มุมไบ ยูไนเต็ด ได้ประตูเดียวของเกมในนาทีที่ 83'}
  ]}
];
const root='/project/moments-review/media/';
const dialog=$('dialog');
function button(label,fn){
  const b=document.createElement('button');
  b.textContent=label;
  b.onclick=fn;
  return b;
}
let current=0;
function feature(index){
  current=index;
  const game=games[index];
  $('.poster').src=root+game.moments[0].cover+'.jpg';
  $('h1').innerHTML=game.team+'<em>vs Swoosh U18</em>';
  $('.summary').textContent=game.summary;
  $('.switch span').textContent='0'+(index+1)+' / 02';
}
$('.switch button').onclick=()=>feature((current+games.length-1)%games.length);
$('.switch button:last-child').onclick=()=>feature((current+1)%games.length);
function clear(){
  const video=$('video');
  if(video){video.pause();video.removeAttribute('src');video.load();}
  $('#screen').replaceChildren();
  $('.chapters').replaceChildren();
}
function show(game,chapter,mode='clip'){
  clear();
  $('#heading').textContent=game.team+'  '+game.score+'  Swoosh U18';
  $('#kind').textContent='22 Dec 2026  /  Matchday 14';
  $('#description').textContent=game.summary;
  if(mode==='live'){
    $('#heading').textContent='จำลองการถ่ายทอดสด';
    $('#kind').textContent='Dev · Matchday Live';
    $('#description').textContent='ตัวอย่างตัวเล่นเท่านั้น ใช้ไฮไลต์ย้อนหลังนัด Prakan Gang แทนภาพสด';
  }
  if(mode==='details'){
    $('#description').textContent='Pre season EAFC27 Road to FTL 7 · '+game.summary;
    $('.chapters').append(button('Play highlights',()=>show(game,0)));
  }else{
    const video=document.createElement('video');
    video.controls=true;
    video.playsInline=true;
    video.muted=true;
    video.src=root+game.file+'.mp4';
    $('#screen').append(video);
    function seek(index){
      video.currentTime=game.moments[index].time;
      video.play().catch(()=>{});
    }
    if(mode==='clip'){
      const buttons=game.moments.map((m,i)=>button(m.name+' · '+m.minute+'′',()=>seek(i)));
      $('.chapters').append(...buttons);
      video.ontimeupdate=()=>{
        const i=game.moments.findLastIndex(m=>video.currentTime>=m.time);
        buttons.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
        $('#description').textContent=game.moments[i].text+' · คลิปไม่มีเสียง';
      };
    }
    seek(chapter);
  }
  if(!dialog.open)dialog.showModal();
}
dialog.onclose=clear;
$('.dialog-head button').onclick=()=>dialog.close();
$('.play').onclick=()=>show(games[current],0);
$('.details').onclick=()=>show(games[current],0,'details');
function filter(index){
  $('.grid').replaceChildren();
  Array.from($('.filters').children).forEach((b,i)=>b.setAttribute('aria-pressed',index===i));
  games.forEach((game,i)=>{
    if(index&&i+1!==index)return;
    game.moments.forEach((m,j)=>{
      const card=button('',()=>show(game,j));
      card.className='card';
      card.innerHTML='<span class="thumb"><img alt="" src="'+root+m.cover+'.jpg"><i></i><span>GOAL &nbsp; '+m.minute+'′</span></span>'+
        '<small>'+game.team+' &nbsp; / &nbsp; 22 Dec 2026</small><b>'+m.name+'</b>';
      $('.grid').append(card);
    });
  });
}
['All',...games.map(g=>g.team)].forEach((name,i)=>$('.filters').append(button(name,()=>filter(i))));
function live(){
  const state=$('select').value;
  $('#live').dataset.state=state;
  $('#live strong').textContent=state==='off'?'ขณะนี้ไม่มีการถ่ายทอดสด':'Swoosh U18 vs North United · เกมจำลอง';
  $('.schedule').textContent={off:'ติดตามนัดถัดไปได้ที่ Matches',soon:'เริ่มใน 15 นาที · จำลอง',now:'LIVE NOW · จำลอง'}[state];
  $('.watch').hidden=state!=='now';
}
$('select').onchange=()=>{
  live();
  $('#live').scrollIntoView({block:'center'});
};
$('.watch').onclick=()=>show(games[0],0,'live');
feature(0);
filter(0);
live();
