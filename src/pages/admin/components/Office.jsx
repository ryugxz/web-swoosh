import { useRef, useState } from 'react';
import ArrowUpRight from '../../../components/ArrowUpRight';
import { syncStatus } from '../../../services/adminOverview';

const groups = [
  ['', ['dashboard']],
  ['Football', ['players', 'matches', 'seasons', 'honours']],
  ['Club Kit', ['products', 'orders']],
  ['Administration', ['users', 'notifications','news','tv','studio']],
];

export function OfficeMenu({sections, active, busy, navigate}) {
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  function close() {
    setOpen(false);
    if (open) toggle.current.focus();
  }
  return <aside onKeyDown={e => { if (e.key === 'Escape') close(); }}>
    <button ref={toggle} className="office-toggle" aria-controls="office-nav" aria-expanded={open}
      onClick={() => setOpen(!open)}>{open ? 'ปิดเมนู' : 'เมนูผู้ดูแล'}</button>
    <nav id="office-nav" aria-label="Administration" data-open={open}>
      {groups.map(([name, keys]) => <div key={name}>
        {name && <small>{name}</small>}
        {keys.filter(key => sections[key]).map(key =>
          <button key={key} disabled={busy} aria-current={active === key ? 'page' : undefined}
            onClick={() => {close(); navigate(key);}}>{sections[key]}</button>)}
      </div>)}
    </nav>
  </aside>;
}

const statusText = {done:'ซิงก์สำเร็จ', running:'กำลังซิงก์', failed:'ซิงก์ไม่สำเร็จ', expired:'ซิงก์หมดเวลา'};
const clock = new Intl.DateTimeFormat('th-TH', {timeZone:'Asia/Bangkok', day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});

export function OfficeOverview({data, navigate, sections}) {
  const {stats, recentActivity, sync, checkedAt, season, competitions, pending, games} = data;
  const state = syncStatus(sync, checkedAt);
  const cards = [
    ['players','ผู้เล่น',stats?.playersCount,'ชุดหลักและสำรอง'],
    sections.seasons ? ['seasons','รายการแข่งขัน',competitions,season ? 'ที่แสดง · '+season : 'ยังไม่มีฤดูกาล']
      : ['products','สินค้า',stats?.productsCount,'ชุดสโมสร'],
    ['matches','รอตรวจ',pending,'รายการผู้เล่น'],
  ];
  function shortcut(key, title, hint, label = sections[key]) {
    return <button onClick={() => navigate(key)}>
      <span>{title}<small>{hint}</small></span><b>{label}</b><ArrowUpRight/>
    </button>;
  }
  return <div className="office-overview" lang="th">
    <div className="office-metrics">
      {cards.map(([key,title,count,hint]) => <button key={key} onClick={() => navigate(key)}>
        {title}<strong>{count ?? '—'}</strong><small>{hint}</small>
      </button>)}
    </div>
    <div className="office-review">
      <h2>งานที่รอตรวจ</h2>
      <small data-state={state}>{sync ? statusText[state] ?? 'รอซิงก์' : 'ไม่มีข้อมูลการซิงก์'}
        {Number.isFinite(Date.parse(sync?.ft_success_at)) && ' · สำเร็จล่าสุด '+clock.format(new Date(sync.ft_success_at))+' น.'}
      </small>
    </div>
    <div className="office-links">
      {shortcut('matches','ยืนยันผู้เล่นจากรายงานการแข่งขัน',
        pending == null ? 'โหลดรายการไม่ได้ ลองกด Refresh' : pending ? games+' นัดที่ต้องตรวจรายชื่อ' : 'ไม่มีรายการค้าง',
        pending == null ? '—' : pending+' รายการ')}
    </div>
    <h2>จัดการสโมสร</h2>
    <div className="office-links">
      {shortcut('players','รายชื่อผู้เล่น','เบอร์เสื้อ ตำแหน่ง และสถานะในทีม')}
      {sections.seasons && shortcut('seasons','ฤดูกาลและรายการแข่งขัน','ตรวจฤดูกาลและการแสดงผลบนเว็บไซต์','Seasons')}
      {shortcut('users','บัญชีและสิทธิ์เข้าถึง','ตรวจบทบาทและสถานะบัญชี','Members')}
    </div>
    <details><summary>กิจกรรมล่าสุด</summary>
      {recentActivity?.length ? recentActivity.map((item,i) => <p key={i}>{item.label} · {item.created_at ? clock.format(new Date(item.created_at)) : '—'}</p>)
        : <p>{recentActivity ? 'ยังไม่มีกิจกรรม' : 'โหลดกิจกรรมไม่ได้'}</p>}
    </details>
  </div>;
}
