// Local design review. No backend, public IDs only, no inferred identity links.
export function identityReview({rows,seasons,checks,table,day}){
  const seasonRows=[...seasons].sort(([a],[b])=>String(b).localeCompare(String(a)))
    .map(([s,x])=>[s||'รอตรวจ',x.games,x.empty,x.held,x.games-x.empty-x.held,x.players.size]);
  return `<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';script-src 'unsafe-inline';form-action 'none';base-uri 'none'">
<title>Swoosh · Player identity</title>
<style>body{margin:5vw auto;width:92%;max-width:1260px;background:#0c0c0b;color:#f6f2eb;font:15px/1.6 Arial,Tahoma}
h1,h2{font:normal clamp(38px,5vw,68px) Georgia;margin:16px 0}h2{font-size:32px;margin-top:48px}
i,th,small,output,a{color:#dfbc75}small{letter-spacing:2px}div{overflow:auto}
table{width:100%;border-collapse:collapse;text-align:left;background:#171613}th,td{padding:13px;border-bottom:1px solid #ffffff25}
th,td:nth-child(2){white-space:nowrap}tr:hover{background:#292419}input,select{font:inherit;padding:10px;color:inherit;background:#171613;border:1px solid #756749;margin:0 8px 14px 0;max-width:100%}
td select{margin:0;min-width:140px}output{display:block;margin-bottom:12px}
</style><small>SWOOSH FC　 /　 02.9　 /　 ${day(Date.now())}</small>
<h1>Player <i>identity</i></h1>
<p>ตัวอย่างตรวจข้อมูล FT ในเครื่อง · การเลือกจะหายเมื่อโหลดใหม่ ไม่มีการผูกบัญชีหรือบันทึกข้อมูล</p>
${table(['ฤดูกาล','ผล FT','ขาดตัวจริง','พักสถิติ','นัดรอจับคู่','รหัส FT'],seasonRows)}
<h2>Player review</h2>
<p>ชื่อที่ตรงกันเป็นเพียงข้อเสนอแนะ เลือกสถานะเพื่อทดลองแยกคิวก่อนตรวจรหัสผู้เล่นจริง · <a href="#held">ดูนัดที่พักไว้</a></p>
<input type="search" placeholder="ค้นชื่อหรือรหัส FT" aria-label="ค้นชื่อหรือรหัส FT">
<select id="filter" aria-label="กรองผู้เล่น"><option>ทุกคน</option><option>ชื่อเหมือน</option><option>เคยอยู่ฝั่งคู่แข่ง</option><option>ยังไม่ได้ตรวจ</option></select>
<output aria-live="polite"></output>
${table(['ผู้เล่น FT','FT Player ID','ฤดูกาล','นัด','หลักฐาน','เคยอยู่ฝั่งคู่แข่ง','ทดลองจัดคิว'],rows.map(p=>[[...p.names].join(' / '),p.id,[...p.seasons].sort().join(' · '),p.dates.length,p.hint?'ชื่อเหมือน':'รอตรวจ',[...new Set([...p.prior,...p.between].map(x=>x.club))].join(', ')||'—','']))}
<h2 id="held">Score review · ${checks.length}</h2>
${table(['ฤดูกาล','FT','ประตู Swoosh','รวมรายคน'],checks.map(c=>[c.season,c.match,c.score,c.goals]))}
<script>
const list=[...document.querySelectorAll('table')[1].tBodies[0].rows],q=document.querySelector('input'),f=document.querySelector('#filter');
for(const r of list){
  const s=document.createElement('select');s.setAttribute('aria-label','ตรวจ '+r.cells[0].textContent);
  for(const label of ['รอตรวจ','ตรวจ UUID ต่อ','พักไว้'])s.add(new Option(label));
  r.cells[6].append(s);
}
function refresh(){
  const i=f.selectedIndex;
  for(const r of list){
    const c=r.cells;
    r.hidden=!(c[0].textContent+' '+c[1].textContent).toLowerCase().includes(q.value.trim().toLowerCase())||
      (i===1&&c[4].textContent!=='ชื่อเหมือน')||(i===2&&c[5].textContent==='—')||(i===3&&r.querySelector('select').selectedIndex!==0);
  }
  document.querySelector('output').textContent='แสดง '+list.filter(r=>!r.hidden).length+' / '+list.length+' คน · จัดคิวแล้ว '+list.filter(r=>r.querySelector('select').selectedIndex).length;
}
document.addEventListener('input',refresh);refresh();
</script></html>`;
}
