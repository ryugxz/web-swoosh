import {campaign} from './campaign.js';
import {swooshPoster} from './swoosh-poster.js';
import logo from '../../src/assets/images/logo-swoosh.png';
import hero from '../../src/assets/images/roster/hero.webp';
import captains from '../../src/assets/images/roster/captains.webp';
import first from '../../src/assets/images/roster/team-0.webp';
import second from '../../src/assets/images/roster/team-1.webp';
import third from '../../src/assets/images/roster/team-2.webp';
import fourth from '../../src/assets/images/roster/team-4.webp';
export async function mountStudio(root,games,people){
const $=s=>root.querySelector(s);
const $$=s=>root.querySelectorAll(s);
const canvas=$('canvas'),ctx=canvas.getContext('2d');
const gold='#e4c27d';
const image=src=>Object.assign(new Image(),{src});
const photos={hero:image(hero),captains:image(captains)};
const crest=image(logo);
const sheets=[first,second,third,fourth].map(image);
const headings={day:'Matchday',result:'Full time',xi:'Starting XI'};
const back3=['CB','CB','CB'],back4=['LB','CB','CB','RB'],back5=['LB','CB','CB','CB','RB'];
const wings=['LW','ST','RW'],pair=['ST','ST'],wide=['LM','CM','CM','RM'];
const narrow=['CM','CM','CM'],holding=['CDM','CDM'],keeper=['GK'];
// เรียงจากหน้าไปหลังเหมือนบนสนาม ใช้ชุดเดียวกันทั้งหน้าจัดตัว ภาพ และแคปชัน
const forms={
  '3-1-4-2':[pair,wide,['CDM'],back3,keeper],
  '3-4-1-2':[pair,['CAM'],wide,back3,keeper],
  '3-4-2-1':[['ST'],['CAM','CAM'],wide,back3,keeper],
  '3-4-3':[wings,wide,back3,keeper],
  '3-5-2':[pair,['LM','CDM','CAM','CDM','RM'],back3,keeper],
  '4-1-2-1-2':[pair,['CAM'],['LM','RM'],['CDM'],back4,keeper],
  '4-1-2-1-2(2)':[pair,['CAM'],['CM','CM'],['CDM'],back4,keeper],
  '4-1-3-2':[pair,['LM','CM','RM'],['CDM'],back4,keeper],
  '4-1-4-1':[['ST'],wide,['CDM'],back4,keeper],
  '4-2-1-3':[wings,['CAM'],holding,back4,keeper],
  '4-2-2-2':[pair,['CAM','CAM'],holding,back4,keeper],
  '4-2-3-1':[['ST'],['CAM','CAM','CAM'],holding,back4,keeper],
  '4-2-3-1(2)':[['ST'],['LM','CAM','RM'],holding,back4,keeper],
  '4-2-4':[['LW','ST','ST','RW'],['CM','CM'],back4,keeper],
  '4-3-1-2':[pair,['CAM'],narrow,back4,keeper],
  '4-3-2-1':[['ST'],['CAM','CAM'],narrow,back4,keeper],
  '4-3-3':[wings,narrow,back4,keeper],
  '4-3-3(2)':[wings,['CM','CDM','CM'],back4,keeper],
  '4-3-3(3)':[wings,['CDM','CM','CDM'],back4,keeper],
  '4-3-3(4)':[wings,['CM','CAM','CM'],back4,keeper],
  '4-4-1-1(2)':[['ST'],['CAM'],wide,back4,keeper],
  '4-4-2':[pair,wide,back4,keeper],
  '4-4-2(2)':[pair,['LM','CDM','CDM','RM'],back4,keeper],
  '4-5-1':[['ST'],['LM','CAM','CM','CAM','RM'],back4,keeper],
  '4-5-1(2)':[['ST'],['LM','CM','CM','CM','RM'],back4,keeper],
  '5-2-1-2':[pair,['CAM'],['CM','CM'],back5,keeper],
  '5-2-3':[wings,['CM','CM'],back5,keeper],
  '5-3-2':[pair,['CM','CDM','CM'],back5,keeper],
  '5-4-1':[['ST'],wide,back5,keeper]
};
const available=games.length>0;
if(!available)games=[{teams:['—','—'],league:'ยังไม่มีนัด',md:'—',date:'—',time:'—'}];
let page,game=0,kind='day',photo='captains',height=1350,formation='4-3-3',selected=1;
let squad=people.slice(),roles=['CB','CDM'];
const captions=new Map();
const boards=new Map();
let design='swoosh';
const selectedPhotos={social:'captains',recruit:'hero'};
const labels={social:['Social','studio','เลือกนัดและรูปแบบโพสต์ แล้วดาวน์โหลดภาพพร้อมคัดลอกแคปชัน'],lineup:['Starting','XI','เลือกแผน สลับผู้เล่น แล้วนำรายชื่อไปทำภาพประกาศตัวจริง'],recruit:['Player','recruitment','สร้างประกาศหาผู้เล่น ให้ผู้สนใจทัก Fanpage ของทีม']};
function notify(s){
  $('#message').textContent=s;clearTimeout(notify.timer);
  notify.timer=setTimeout(()=>$('#message').textContent='',3400);
}
function group(id,items,action){
  const box=$(id);
  for(const [value,label] of Object.entries(items)){
    const btn=document.createElement('button');
    btn.textContent=label;btn.dataset.value=value;btn.onclick=()=>action(value);box.append(btn);
  }
}
function pressed(selector,values){
  for(const b of $$(selector+' button'))b.setAttribute('aria-pressed',values.includes(b.dataset.value));
}
function title(){
  return page==='recruit'?'Open trials':$('#headline').value.trim()||headings[kind];
}
function caption(){
  if(page==='recruit')return 'SWOOSH FC เปิดรับผู้เล่นตำแหน่ง '+roles.join(' / ')+'\n'+$('#hours').value+'\n'+$('#details').value+'\n\n#SwooshFC #ProClubs';
  const {teams,md,date,time,score,league}=games[game];
  const match=teams.join(kind==='result'?' '+score.join('–')+' ':' vs ');
  const names=kind==='xi'?'\n'+formation+' • '+squad.slice(0,11).map(p=>p.name).join(', '):'';
  return title()+' | '+match+'\n'+league+' • Matchday '+md+'\n'+date+' · '+time+' น. (เวลาไทย)'+names+'\n\n#SwooshFC #ProClubs';
}
function text(str,x,y,size,color='#fff',font='bold',align='left',max=950){
  ctx.font=font+' '+size+'px '+(font.includes('italic')?'Georgia':'Arial');
  ctx.textAlign=align;ctx.fillStyle=color;ctx.fillText(str,x,y,max);
}
function line(x,y,w,h=2,color='#ffffff56'){
  ctx.fillStyle=color;ctx.fillRect(x,y,w,h);
}
const badges=new Map(), omitted=new Set();
$('#badgeFile').onchange=async e=>{
  const file=e.target.files[0],id=game;
  if(!file)return;
  e.target.value='';
  if(file.size>8000000||!['image/jpeg','image/png','image/webp'].includes(file.type))return notify('เลือก JPEG, PNG หรือ WebP ไม่เกิน 8 MB');
  const url=URL.createObjectURL(file);
  try{
    const img=image(url);await img.decode();
    badges.set(id,img);refresh();
  }catch{notify('เปิดภาพไม่ได้');}finally{URL.revokeObjectURL(url);}
};
function teamLogo(name,x,y){
  if(games[game].club==null?name.startsWith('Swoosh'):games[game].teams[games[game].club]===name){ctx.drawImage(crest,x-96,y-96,192,192);return;}
  const badge=badges.get(game);
  if(badge){
    const scale=144/Math.max(badge.width,badge.height),w=badge.width*scale,h=badge.height*scale;
    ctx.drawImage(badge,x-w/2,y-h/2,w,h);return;
  }
  ctx.save();ctx.translate(x,y);ctx.beginPath();ctx.moveTo(-55,-59);ctx.lineTo(55,-59);ctx.lineTo(51,26);ctx.quadraticCurveTo(48,47,0,70);ctx.quadraticCurveTo(-48,47,-51,26);ctx.closePath();ctx.fillStyle='#1e3d64';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle='#fff3ca';ctx.stroke();
  text(name.trim().split(/\s+/).slice(0,3).map(w=>w[0]).join(''),0,14,49,'white','bold','center');ctx.restore();
}
function draw(){
  const recruiting=page==='recruit',xi=!recruiting&&kind==='xi',result=kind==='result';
  const {teams,md,date,time,score}=games[game];
  const h=height,shift=h-1080;
  canvas.height=h;
  line(0,0,1080,h,'#0c0c0b');
  const warning=!available?'ยังไม่มีโปรแกรมแข่ง':xi&&people.length<11?'ต้องมีผู้เล่นอย่างน้อย 11 คน':
    result&&!score?'ยังไม่มีผลการแข่งขัน':'';
  if(!recruiting&&warning){
    text(warning,540,h/2,42,gold,'bold','center');
    $('#primary').disabled=$('#copy').disabled=true;
    $('#caption').value='';$('#tag').textContent=warning;$('#dimensions').textContent='';
    return;
  }
  $('#copy').disabled=false;
  const pic=photos[photo];
  const focus=photo==='hero' ? .71 : photo==='upload' ? .5 : .78;
  if(design==='swoosh'){
    swooshPoster({ctx,game:games[game],kind:recruiting?'trial':kind,title:title(),pic,teamLogo,
      sheets,formation,squad:squad.filter((p,i)=>i<11||!omitted.has(p)),hours:$('#hours').value,roles,focus});
  }else if(design==='campaign'){
    campaign({ctx,game:games[game],kind:recruiting?'trial':kind,title:title(),image:pic,crest,teamLogo,
      formation,rows:forms[formation],squad,hours:$('#hours').value,roles,focus});
  }else{
    const ph=760+shift*(xi ? .42 : .74);
    const scale=Math.max(1080/pic.width,ph/pic.height);
    const pw=pic.width*scale;
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,1080,ph);ctx.clip();
    ctx.drawImage(pic,(1080-pw)*focus,(ph-pic.height*scale)*.24,pw,pic.height*scale);
    ctx.restore();
    const shade=ctx.createLinearGradient(0,0,0,ph);
    shade.addColorStop(0,'#0009');shade.addColorStop(.25,'#0000');shade.addColorStop(.49,xi?'#0006':'#0000');shade.addColorStop(1,'#0c0c0b');
    line(0,0,1080,ph,shade);
    line(0,0,1080,10,gold);
    ctx.drawImage(crest,-3,11,166,166);
    text('S W O O S H',149,88,27);
    text('FOOTBALL CLUB',149,118,19,gold);
    text(recruiting?'EA FC   /   CLUBS':games[game].league.toUpperCase()+'   /   MD '+md,1016,92,25,gold,'bold','right');
    const base=xi?438+shift*.38:641+shift*.71;
    const t=title().toUpperCase();
    text(t,56,base,Math.min(177,1570/t.length),gold,'italic bold','left',965);
    line(62,base+38,950);
    if(recruiting){
      const words=roles.length?roles:['—'];
      const rows=words.length>5?[words.slice(0,5),words.slice(5)]:[words];
      rows.forEach((a,i)=>text(a.join('  /  '),62,base+(rows.length===1?145:113+i*70),rows.length===1?82:55));
      text($('#hours').value,62,base+253+shift*.12,38,'#eee','normal');
      text('CONTACT   /   SWOOSH FANPAGE',62,h-60,26,gold);
    }else if(xi){
      const step=(h-base-150)/6;
      const pos=forms[formation].flat();
      squad.slice(0,11).forEach((p,i)=>{
        const x=i<6?65:566,y=base+34+step*(1+i%6)-step*.18;
        text(p.num.padStart(2,'0'),x,y,37,gold);text(p.name.toUpperCase(),x+88,y,41,'white','bold','left',230);
        text(pos[i],x+395,y,24,'#d7cfbe','bold','right');
      });
      text(formation,960,base+34+step*5.82,35,gold,'bold','right');
      text(teams.join('   VS   ').toUpperCase(),62,h-46,28,gold,'bold','left',730);
      ctx.save();ctx.translate(920,h-64);ctx.scale(.6,.6);
      teamLogo(teams[0],-94,0);teamLogo(teams[1],94,0);ctx.restore();
    }else{
      const mid=base+152+shift*.08;
      teamLogo(teams[0],210,mid);teamLogo(teams[1],870,mid);
      text(result?score.join(' – '):'VS',540,mid+33,106,'white','bold','center',300);
      teams.forEach((name,i)=>text(name.toUpperCase(),i?870:210,mid+130,37,'white','bold','center',325));
      line(62,h-100,950);
      text(date+'    /    '+time+' ICT',62,h-43,27,gold);
      text('S W O O S H   F C',1016,h-43,24,'#eee','bold','right');
    }
    if(h===1920&&!xi){
      line(65,base-235,70,6,gold);text(games[game].season||'',64,base-188,24);
    }
  }
  $('#tag').textContent=recruiting?'OPEN TRIALS':headings[kind].toUpperCase()+'   /   MD '+md;
  $('#dimensions').textContent='1080 × '+h+' PX';
  const baseCaption=caption();
  $('#caption').value=captions.get(baseCaption)??baseCaption;
  $('#primary').disabled=recruiting?!roles.length:loading.has(game)&&!badges.get(game);
}
function shirt(p,active){
  return `<svg viewBox="0 0 64 62" aria-hidden="true">
    <path d="M21 3Q32 14 43 3L54 7L63 23L52 30L49 24V59H15V24L12 30L1 23L10 7Z" stroke="#dec080" stroke-width="1.8" fill="${active?'#dfbc74':p.pos==='GK'?'#5b3a29':'#111'}"/>
    <path d="M21 3Q32 22 43 3M2 20L13 27M62 20L51 27M15 54H49" stroke="${active?'#473622':gold}" stroke-width="2" fill="none"/>
    <text text-anchor="middle" x="32" y="43" fill="${active?'#111':'white'}" font-size="24" font-weight="bold">${p.num}</text></svg>`;
}
function pitch(){
  const slots=forms[formation],pos=slots.flat();
  const field=$('#players'),roster=$('#roster');
  field.replaceChildren();roster.replaceChildren();
  let n=0;
  for(const [row,list] of slots.entries())for(const [col,role] of list.entries()){
    const i=n++,p=squad[i],btn=document.createElement('button');
    btn.className='player';
    if(list.length===5)btn.style.width='19%';
    btn.style.top=(11+row*78/(slots.length-1))+'%';
    btn.style.left=((col+.5)*100/list.length)+'%';
    btn.setAttribute('aria-pressed',i===selected);
    btn.setAttribute('aria-label',role+' '+p.name);
    btn.innerHTML=shirt(p,i===selected)+'<span></span>';btn.lastChild.textContent=role+' · '+p.name;
    btn.onclick=()=>{selected=i;pitch();field.children[i].focus({preventScroll:true});if(innerWidth<=920)$('#selected').scrollIntoView({block:'start'});};
    field.append(btn);
  }
  $('#tag').textContent='STARTING XI   /   '+formation;
  $('#dimensions').textContent='11 / 11';
  $('#selected').textContent=pos[selected]+' · '+squad[selected].name;
  $('#vacancy').textContent='ทำประกาศหา '+pos[selected]+' →';
  const candidates=squad.map((p,i)=>({...p,slot:i})).sort((a,b)=>rank(a)-rank(b));
  function rank(p){return p.slot===selected?-3:p.slot>=11?-2:p.pos===pos[selected]?-1:0;}
  for(const p of candidates){
    const btn=document.createElement('button');
    btn.setAttribute('aria-pressed',selected===p.slot);
    const portrait=document.createElement('span');
    portrait.className='avatar';
    if(p.i!=null){
      portrait.style.backgroundImage='url("'+sheets[Math.floor(p.i/4)].src+'")';
      portrait.style.backgroundPosition=(p.i%2*100)+'% '+(p.i%4>1?92:0)+'%';
    }
    const name=document.createElement('span'),note=document.createElement('small');
    name.textContent=p.num+'   '+p.name;
    note.textContent=p.pos+' · '+(p.slot===selected?'เลือกอยู่':p.slot>=11?'สำรอง':'ตัวจริง');
    btn.append(portrait,name,note);
    btn.onclick=()=>{
      if(selected===p.slot)return;
      const old=squad[selected];
      [squad[selected],squad[p.slot]]=[squad[p.slot],old];
      pitch();notify(p.name+' แทน '+old.name+' ที่ '+pos[selected]);roster.firstChild.focus({preventScroll:true});
      if(innerWidth<=920)$('#pitch').scrollIntoView({block:'center'});
    };
    roster.append(btn);
  }
  roster.scrollTop=0;
}
const loading=new Set();
function loadBadge(id){
  const url=games[id].opponentLogo;
  if(!url||badges.has(id)||loading.has(id))return;
  loading.add(id);
  const img=new Image();img.crossOrigin='anonymous';img.src=url;
  const timeout=setTimeout(()=>{img.removeAttribute('src');},8000);
  img.decode().then(()=>{if(!badges.has(id))badges.set(id,img);})
    .catch(()=>{if(!badges.has(id))badges.set(id,null);})
    .finally(()=>{clearTimeout(timeout);loading.delete(id);if(id===game)refresh();});
}
function editor(){
  if(page==='social')loadBadge(game);
  $('#badgeStatus').textContent=badges.get(game)?'มีรูปแล้ว':loading.has(game)?'กำลังโหลด':'ใช้ชื่อย่อ · เลือกรูปได้';
  $('#bench').parentElement.hidden=design!=='swoosh';
  $('#xiControls').hidden=page!=='social'||kind!=='xi'||people.length<11;
  if($('#xiControls').hidden)return;
  $('#xiFormation').value=formation;
  $('#xiPlayers').replaceChildren(...forms[formation].flat().map((pos,i)=>{
    const label=document.createElement('label'),select=document.createElement('select');
    label.append(pos,select);
    squad.forEach((p,j)=>select.add(new Option(p.num+' · '+p.name,j)));
    select.value=i;
    select.onchange=()=>{
      const j=Number(select.value);
      [squad[i],squad[j]]=[squad[j],squad[i]];
      refresh();$('#xiPlayers').children[i].querySelector('select').focus({preventScroll:true});
    };
    return label;
  }));
  $('#bench').replaceChildren(...squad.slice(11).map(p=>{
    const label=document.createElement('label'),check=document.createElement('input');
    check.type='checkbox';check.checked=!omitted.has(p);
    check.onchange=()=>{if(check.checked)omitted.delete(p);else omitted.add(p);draw();};
    label.append(check,p.name);return label;
  }));
}
function refresh(){
  editor();
  pressed('#designs',[design]);
  $$('.game').forEach(el=>el.value=game);
  const ready=people.length>=11&&available;
  pressed('#types',[kind]);pressed('#sizes',[String(height)]);$('#formations').value=formation;$('#formations').disabled=!ready;pressed('#roles',roles);
  $$('[data-photo]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.photo===photo));
  $('#pitch').hidden=page!=='lineup'||!ready;
  if(page==='lineup'){
    $('#primary').disabled=$('#vacancy').disabled=!ready;
    if(ready)pitch();
    else $('#selected').textContent=available?'ต้องมีผู้เล่นอย่างน้อย 11 คน':'ยังไม่มีโปรแกรมแข่ง';
  }else draw();
}
function changeKind(k){
  kind=k;$('#headline').value=headings[kind];
}
function show(target){
  $('#message').textContent='';
  if(page&&page!=='lineup')selectedPhotos[page]=photo;
  const hash=target||location.hash.slice(1);
  page=Object.hasOwn(labels,hash)?hash:'social';
  photo=selectedPhotos[page]||'captains';
  $('#artwork').hidden=$('#background').hidden=page==='lineup';
  const [a,b,sub]=labels[page];
  $('h1').innerHTML=a+' <em>'+b+'</em>';
  $('#subtitle').textContent=sub;
  $('nav').querySelectorAll('a').forEach(el=>{
    if(el.hash==='#'+page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');
  });
  for(const k of Object.keys(labels))$('#'+k).hidden=k!==page;
  $('#pitch').hidden=page!=='lineup';canvas.hidden=$('#output').hidden=page==='lineup';
  $('#primary').innerHTML=page==='lineup'?'นำไปทำภาพตัวจริง →':'<svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M10 1v12m-5-5 5 5 5-5M2 13v5h16v-5"/></svg>ดาวน์โหลด PNG';
  refresh();window.scrollTo(0,0);
}
for(const select of $$('.game')){
  games.forEach(({teams,md,league,date,time},i)=>select.add(new Option(date+' '+time+' · '+teams.join(' - ')+' · '+league+' · MD '+md,i)));
  select.onchange=()=>{
    boards.set(game,{squad,formation,selected,excluded:[...omitted]});
    game=Number(select.value);
    omitted.clear();boards.get(game)?.excluded.forEach(p=>omitted.add(p));
    ({squad,formation,selected}=boards.get(game)||{squad:people.slice(),formation:'4-3-3',selected:1});
    refresh();
  };
}
group('#designs',{swoosh:'SWOOSH',campaign:'Campaign',classic:'Classic'},v=>{design=v;refresh();});
group('#types',{day:'Matchday',result:'Full time',xi:'Starting XI'},v=>{changeKind(v);refresh();});
group('#sizes',{1350:'โพสต์ 4:5',1080:'จัตุรัส 1:1',1920:'สตอรี่ 9:16'},v=>{height=Number(v);refresh();});
group('#roles',Object.fromEntries('GK LB CB RB CDM CM CAM LW RW ST LM RM'.split(' ').map(p=>[p,p])),v=>{
  roles=roles.includes(v)?roles.filter(x=>x!==v):[...roles,v];refresh();
});
function setFormation(v){
  if(formation!==v&&people.length>=11){
    const prev=forms[formation].flat(),next=forms[v].flat();
    const available=squad.slice(0,11).map((p,i)=>({p,role:prev[i]}));
    const order=next.map(role=>{
      const i=available.findIndex(a=>a.role===role);
      return i===-1?null:available.splice(i,1)[0].p;
    });
    squad=[...order.map(p=>p||available.shift().p),...squad.slice(11)];
    formation=v;selected=0;refresh();
  }
}
for(const select of [$('#formations'),$('#xiFormation')]){
  Object.keys(forms).forEach(v=>select.add(new Option(v,v)));
  select.onchange=e=>setFormation(e.target.value);
}
$$('[data-photo]').forEach(btn=>btn.onclick=()=>{photo=btn.dataset.photo;refresh();});
$('#upload').onclick=()=>$('#file').click();
$('#file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  if(file.size>8000000||!['image/jpeg','image/png','image/webp'].includes(file.type))return notify('เลือก JPEG, PNG หรือ WebP ไม่เกิน 8 MB');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    photos.upload=img;photo='upload';refresh();
  }catch{notify('เปิดภาพไม่ได้');}finally{URL.revokeObjectURL(url);}
};
for(const id of ['headline','hours','details'])$('#'+id).oninput=draw;
$('#caption').oninput=e=>captions.set(caption(),e.target.value);
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('#caption').value);notify('คัดลอกแคปชันแล้ว');}
  catch{$('#caption').select();notify('เลือกข้อความแล้ว กดคัดลอกจากเมนูของอุปกรณ์');}
};
$('#primary').onclick=()=>{
  if(page==='lineup'){changeKind('xi');navigate('social');return;}
  const a=document.createElement('a');a.download='swoosh-'+(page==='recruit'?'trials':kind)+'-'+height+'.png';
  a.href=canvas.toDataURL();a.click();
};
$('#vacancy').onclick=()=>{roles=[forms[formation].flat()[selected]];navigate('recruit');};
$('#reset').onclick=()=>{omitted.clear();squad=people.slice();formation='4-3-3';selected=1;refresh();};
await Promise.all([crest,...Object.values(photos),...sheets].map(img=>img.decode()));
function navigate(view){
  if(root===document)location.hash=view;
  else show(view);
}
if(root!==document){
  $$('nav a').forEach(a=>{a.onclick=e=>{e.preventDefault();navigate(a.hash.slice(1));};});
}else window.onhashchange=()=>show();

changeKind('day');show(root===document?undefined:'social');
}
