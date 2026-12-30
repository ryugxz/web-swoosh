import {youtubeId,replayKey} from '../../src/services/newsMedia.js';

const $=selector=>document.querySelector(selector);
const views=document.querySelectorAll('[data-view]');
const sample=[
  {label:'ZeaMork · 30′',start:0,end:7.5,cover:'zea'},
  {label:'TtentT · 53′',start:7.5,end:15.5,cover:'ttent'}
];
let moments=[], editing=null, active=null, queue=[], media, ready=false, id=null, version=0, api, changed=false;
const pad=n=>String(n).padStart(2,'0');
function clock(t){
  const n=Math.round(t*10);
  return (n>=36000?Math.floor(n/36000)+':':'')+pad(Math.floor(n/600)%60)+':'+pad(Math.floor(n/10)%60)+(n%10?'.'+n%10:'');
}
function seconds(value){
  if(!/^(?:\d+:)?\d{1,2}:[0-5]\d(?:\.\d)?$/.test(value.trim()))return NaN;
  const parts=value.trim().split(':').map(Number);
  if(parts.length===3&&parts[1]>=60)return NaN;
  return parts.reduce((s,n)=>s*60+n,0);
}
function stop(){
  queue=[];active=null;media?.pause();
  $('#now').textContent='';
  $('#list .current')?.classList.remove('current');
}
function next(){
  stopPlayback();
  active=queue.shift();
  if(!active){
    $('#now').textContent='จบช่วงที่เลือก';
    return;
  }
  $('#now').textContent=active.label+' · '+clock(active.start)+' – '+clock(active.end);
  const row=$('#list').children[moments.indexOf(active)];
  row?.classList.add('current');
  media.play(active);
}
function stopPlayback(){
  media?.pause();
  $('#list .current')?.classList.remove('current');
}
function play(items){
  if(!ready)return;
  stop();
  queue=[...items];next();
  if(innerWidth<=900)$('#frame').scrollIntoView({block:'center'});
}
function checkTime(){
  if(!ready||!active||!media.playing())return;
  const t=media.time();
  if(t>=active.end)next();
  else if(t<active.start-(id?3:.75))stop();
}
function ended(){if(active)next();}
function fail(message){
  stop();ready=false;
  $('#error').textContent=message;
  render();
}
function clear(){
  editing=null;
  $('form').reset();
  $('#problem').textContent='';
  $('#save').textContent='เพิ่มจังหวะ';
  $('#mode').textContent='New moment';
}
function edit(m){
  clear();editing=m;
  $('#name').value=m.label;
  $('#start').value=clock(m.start);$('#end').value=clock(m.end);
  $('#save').textContent='บันทึกการแก้ไข';
  $('#mode').textContent='Edit moment';
  $('#name').focus();
}
function button(text,fn){
  const b=document.createElement('button');b.textContent=text;b.onclick=fn;return b;
}
function render(){
  const list=$('#list');
  list.replaceChildren();
  $('#count').textContent=pad(moments.length);
  $('#all').disabled=!ready||!moments.length;
  $('#context').textContent=id?'Public video':'Matchday 14 · 22 Dec 2026';
  $('#title').textContent=id?'SWOOSH TV':'Prakan Gang  0 – 2  Swoosh U18';
  $('#caption').textContent=id?'วิดีโอ YouTube · ผู้ชมเข้าถึงต้นฉบับได้':'Pre season EAFC27 · ตัวอย่างไม่มีเสียง';
  $('article h2').textContent=id?'ไฮไลต์จากวิดีโอสโมสร':'สวูชบุกชนะ Prakan Gang 2–0';
  $('article p').textContent=id?'ข้อความตัวอย่างสำหรับตรวจการแสดงผลในข่าว':'ZeaMork ทำประตูขึ้นนำ ก่อนที่ TtentT จะยิงประตูที่สองในครึ่งหลัง';
  if(!moments.length)list.textContent='ยังไม่มีจังหวะในวิดีโอนี้';
  for(const m of moments){
    const row=document.createElement('div');row.className='moment';
    const open=button('',()=>play([m]));open.disabled=!ready;
    if(m.cover){
      const img=document.createElement('img');img.src='/project/moments-review/media/'+m.cover+'.jpg';img.alt='';open.append(img);
    }
    const label=document.createElement('b');label.textContent=m.label;
    const range=document.createElement('small');range.textContent=clock(m.start)+' – '+clock(m.end);
    label.append(range);open.append(label);row.append(open);
    const modify=button('แก้ไข',()=>edit(m));
    const remove=button('ลบ',()=>{
      stop();changed=true;if(editing===m)clear();moments=moments.filter(item=>item!==m);render();
    });
    modify.className=remove.className='admin';row.append(modify,remove);list.append(row);
  }
}
function changeSource(key){
  version++;stop();media?.destroy();media=null;ready=false;
  id=key;moments=[];changed=false;clear();
  $('#frame').replaceChildren();$('#notice').textContent='';$('#error').textContent='';
  render();
}
function local(){
  changeSource(null);
  $('#url').value='';$('#public').checked=false;$('#load').disabled=true;
  moments=sample.map(m=>({...m}));
  const v=document.createElement('video');
  v.playsInline=true;v.muted=true;v.controls=true;v.preload='metadata';
  v.poster='/project/moments-review/media/zea.jpg';v.src='/project/moments-review/media/prakan.mp4';
  $('#frame').append(v);
  media={time:()=>v.currentTime,duration:()=>v.duration,playing:()=>!v.paused,
    pause:()=>v.pause(),destroy:()=>{v.onended=null;v.onerror=null;},
    play:m=>{v.currentTime=m.start;v.play().catch(()=>{});}};
  v.onended=ended;v.onerror=()=>fail('เปิดคลิปไม่ได้ กรุณาลองอีกครั้ง');
  ready=true;render();
}
function youtubeAPI(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(!api)api=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    window.onYouTubeIframeAPIReady=()=>resolve(window.YT);
    script.src='https://www.youtube.com/iframe_api';
    script.onerror=()=>{api=null;reject(Error());};document.head.append(script);
  });
  return api;
}
async function youtube(key){
  changeSource(key);
  const session=version;
  $('#now').textContent='กำลังเปิด YouTube…';
  const timer=setTimeout(()=>{
    if(session===version&&!ready)fail('ตัวเล่นไม่ตอบสนอง ลองเปิดวิดีโออีกครั้ง');
  },18000);
  try{
    const YT=await youtubeAPI();
    if(version!==session)return;
    const target=document.createElement('div');$('#frame').append(target);
    let playing=false;
    const player=new YT.Player(target,{
      host:'https://www.youtube-nocookie.com',videoId:key,
      playerVars:{origin:location.origin,playsinline:1,rel:0},
      events:{
        onReady:()=>{if(version!==session)return;clearTimeout(timer);ready=true;
          $('#now').textContent='กดเล่นเพื่อเลือกช่วง';render();},
        onError:e=>{
          if(version!==session)return;clearTimeout(timer);
          fail(({101:'เจ้าของวิดีโอปิดการฝัง',150:'เจ้าของวิดีโอปิดการฝัง',
            100:'ไม่พบวิดีโอหรือจำกัดสิทธิ์',153:'ยืนยันเว็บต้นทางไม่ได้'})[e.data]||
            'YouTube เล่นคลิปนี้ไม่ได้ กรุณาใช้คลิปสาธารณะที่เปิดให้ฝัง');
        },
        onStateChange:e=>{
          if(version!==session)return;
          playing=e.data===YT.PlayerState.PLAYING;
          if(e.data===YT.PlayerState.ENDED)ended();
        }
      }
    });
    media={pause:()=>player.pauseVideo?.(),time:()=>player.getCurrentTime()||0,
      duration:()=>player.getDuration()||0,playing:()=>playing,
      destroy:()=>{clearTimeout(timer);player.destroy();},
      play:m=>{playing=false;player.loadVideoById({videoId:key,startSeconds:m.start,endSeconds:m.end});}};
  }catch{clearTimeout(timer);if(session===version)fail('เชื่อมต่อ YouTube ไม่ได้');}
}
for(const b of views)b.onclick=()=>{
  stop();document.body.dataset.page=b.dataset.view;
  for(const other of views)other.setAttribute('aria-pressed',String(b===other));
  $('article').hidden=b.dataset.view!=='news';
  $('h1 em').textContent=({editor:'Moments',tv:'SWOOSH TV',news:'Club news'})[b.dataset.view];
};
$('#public').onchange=()=>{$('#load').disabled=!$('#public').checked;};
$('#url').oninput=()=>{$('#public').checked=false;$('#public').onchange();$('#notice').textContent='';};
$('#load').onclick=async()=>{
  const key=youtubeId($('#url').value);
  if(!key)return $('#notice').textContent='กรุณาใช้ลิงก์ YouTube แบบ HTTPS ที่ถูกต้อง';
  try{
    if(localStorage.getItem(await replayKey(key)))return $('#notice').textContent='ลิงก์นี้เคยระบุเป็นเกมภายใน ห้ามใช้';
  }catch{return $('#notice').textContent='ตรวจลิงก์ส่วนตัวไม่ได้';}
  if(!$('#public').checked||key!==youtubeId($('#url').value))return;
  if(!canReset())return;
  youtube(key);
};
function canReset(){
  return !(changed||editing||$('#name').value||$('#start').value||$('#end').value)||confirm('เปลี่ยนวิดีโอและล้างการแก้ไขทั้งหมดในตัวอย่างนี้?');
}
$('#reset').onclick=()=>{if(canReset())local();};
$('#clear').onclick=clear;
$('#all').onclick=()=>play(moments);
for(const [btn,field] of [['#mark-in','#start'],['#mark-out','#end']]){
  $(btn).onclick=()=>{if(ready)$(field).value=clock(media.time());};
}
function read(){
  const label=$('#name').value.trim();
  const start=seconds($('#start').value),end=seconds($('#end').value);
  const message=!ready?'รอวิดีโอพร้อมก่อน':!Number.isFinite(start+end)?'กรอกเวลาเป็น นาที:วินาที หรือ ชั่วโมง:นาที:วินาที':
    start>=end?'เวลาจบต้องมากกว่าเวลาเริ่ม':media.duration()&&end>media.duration()+.05?'เวลาจบเกินความยาวคลิป':'';
  $('#problem').textContent=message;
  return message?null:{...editing,label,start,end};
}
$('#try').onclick=()=>{const m=read();if(m)play([m]);};
$('form').onsubmit=e=>{
  e.preventDefault();
  const m=read();if(!m)return;
  if(!m.label)return $('#problem').textContent='กรุณาใส่ชื่อจังหวะ';
  stop();
  changed=true;
  moments=moments.filter(item=>item!==editing).concat(m).sort((a,b)=>a.start-b.start);
  clear();render();
  $('#now').textContent='เก็บจังหวะในตัวอย่างแล้ว';
};
views[0].click();local();
setInterval(checkTime,80);
