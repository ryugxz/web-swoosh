const el=id=>document.getElementById(id);
const league='FT Premier Leagues (D1)';
const groups=[
  {name:'FT Fusion League Season 6',items:[[league,22],['FT Fusion Cup Season 6',1]]},
  {name:'FT Fusion League Season 5',items:[[league,30],['FT Fusion Cup Season 5',4]]},
];
function seasons(){
  const next=el('year').selectedIndex===1;
  const cups=next?[{name:'Pre season EAFC27 Road to FTL 7',items:[['Pre season EAFC27 Road to FTL 7',23]]}]:groups;
  const menu=el('competition');
  menu.replaceChildren(new Option('All competitions',''));
  el('groups').innerHTML=(next?`<article><small>FT · ONGOING</small><h2>FT Fusion League Season 7</h2>
    <p>FT เปิดรายการแล้ว · ยังไม่พบโปรแกรมของ Swoosh</p>
    <p>แสดงให้ Admin ทราบเท่านั้น รอรหัสทีมตรงกับโปรแกรมก่อนเพิ่มในโปรไฟล์</p></article>`:'')+
    cups.map(c=>{
      const group=document.createElement('optgroup');
      group.label=c.name;
      menu.append(group);
      return `<article><div class="line"><small>${el('year').value} / COMPLETED</small><span class="muted">${c.items.reduce((sum,x)=>sum+x[1],0)} นัด</span></div><h2>${c.name}</h2>`+
        c.items.map(([name,total])=>{
          const label=name===league?name+' · '+c.name.split('League ')[1]:name;
          group.append(new Option(label,label));
          const link=c.name.endsWith('5')&&name===league;
          return `<div class="row"><b>${name===c.name?'ผลการแข่งขัน':name}</b><span class="muted">มีผล ${total}/${total} นัด</span>${link?'<a href="#history">ตรวจสถิติย้อนหลัง →</a>':'<span>เผยแพร่แล้ว</span>'}</div>`;
        }).join('')+'</article>';
    }).join('');
  picked();
}
function picked(){
  const choice=el('competition').selectedOptions[0];
  el('picked').textContent=choice.value?choice.parentElement.label+(choice.value===choice.parentElement.label?'':' · '+(choice.value.startsWith(league)?league:choice.value)):'ทุกรายการของ Swoosh ในฤดูกาล '+el('year').value;
}
el('competition').onchange=picked;
el('year').onchange=seasons;
seasons();

const tones=['#625d53','#dbb973','#96cdbc','#c4bfb3','#ea9667','#db8787'];
const states=[...el('filter').options].slice(1).map(o=>o.text);
const rivals=['North United','Atlas FC','West City','Harbour FC','East Town'];
let games;
function display(){
  const counts=states.map((_,i)=>games.filter(s=>s===i).length);
  const pending=counts[0]+counts[5];
  el('progress').innerHTML=`<b>${games.length-pending} / ${games.length}</b> นัดที่ตรวจได้
    <div class="bar">${counts.map((count,i)=>`<span style="--tone:${tones[i]};width:${100*count/games.length}%"></span>`).join('')}</div>
    <div class="keys">${counts.map((count,i)=>`<span class="key" style="--tone:${tones[i]}">${states[i]} ${count}</span>`).join('')}</div>`;
  el('run').disabled=!pending;
  el('run').textContent=pending?'จำลองตรวจ '+Math.min(4,pending)+' นัด →':'ตรวจครบแล้ว';
  el('matches').innerHTML=games.map((s,i)=>{
    if(el('filter').selectedIndex&&el('filter').selectedIndex!==s+1)return '';
    const detail=['ยังไม่ขอข้อมูล FT','มี Rating '+(8+i%4)+'/11 คน','FT ไม่ส่ง Rating','FT ไม่มีรายชื่อ','พักสถิติ · ประตูไม่ตรงผล FT','FT ติดต่อไม่ได้'][s];
    return `<div class="row"><b>MD ${i+1} · ${rivals[i%5]}</b><span class="key" style="--tone:${tones[s]}">${states[s]}</span><span class="muted">${detail}</span></div>`;
  }).join('')||'<p>ไม่มีนัดในสถานะนี้</p>';
}
function reset(){
  games=[1,2,3,4,5,1,...Array(24).fill(0)];
  el('filter').selectedIndex=0;
  el('message').textContent='ตรวจอัตโนมัติเป็นชุด เก็บผลเดิมไว้หาก FT ติดต่อไม่ได้';
  display();
}
el('run').onclick=()=>{
  let left=4;
  games=games.map((s,i)=>{
    if(left===0||![0,5].includes(s))return s;
    left--;
    return s===5?1:[1,2,1,3][i%4];
  });
  el('message').textContent='ตรวจเพิ่ม '+(4-left)+' นัด · ผลการแข่งขันเดิมยังอยู่ครบ';
  display();
};
el('filter').onchange=display;
el('reset').onclick=reset;
reset();
function navigate(){
  for(const id of ['history','competitions']){
    const active=id===(location.hash==='#history'?'history':'competitions');
    el(id).hidden=!active;
    const link=document.querySelector('nav a[href="#'+id+'"]');
    if(active)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  window.scrollTo(0,0);
}
window.onhashchange=navigate;
navigate();
