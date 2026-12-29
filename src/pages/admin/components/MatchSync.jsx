import ArrowUpRight from '../../../components/ArrowUpRight.jsx'
import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { syncMatches } from '../../../repositories/clubFeed';
import '../../../styles/match-sync.css';
import EaPlayers from './EaPlayers';
import { syncStatus } from '../../../services/adminOverview';

const eaUrl = 'https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10';
const clock = new Intl.DateTimeFormat('th-TH-u-ca-gregory', {
  timeZone: 'Asia/Bangkok', year: 'numeric', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});
const time = iso => Number.isFinite(Date.parse(iso)) ? clock.format(new Date(iso)) + ' น.' : '—';
const hasScore = score => Array.isArray(score) && score.length === 2 && score.every(n => Number.isInteger(n) && n >= 0);
const source = key => ({ windows: 'Windows', json: 'JSON' }[key] || '—');
const labels = {
  linked: 'จับคู่แล้ว', review: 'รอตรวจ', missing: 'รอข้อมูล EA', pending: 'รอผล FT', hold: 'พักสถิติ',
};

function statusOf({ fixture, choice, selected, candidates }) {
  if (choice === 'hold') return 'hold';
  if (!hasScore(fixture.score)) return 'pending';
  if (fixture.issue || !fixture.kickoff) return 'review';
  if (selected) return 'linked';
  return candidates.length ? 'review' : 'missing';
}

function reason({ fixture, selected, choice, suggested, candidates }, status) {
  if (fixture.issue === 'detail') return 'ตรวจสอบรหัสทีมไม่ได้ ให้ซิงก์ FT ใหม่อีกครั้ง';
  if (!fixture.kickoff) return 'รอเวลาแข่งขันจาก FT';
  if (status === 'hold') return 'พักการแสดงสถิติ EA ของนัดนี้ไว้ จนกว่าจะเลือก Auto หรือเลือกเกมเอง';
  if (status === 'pending') return 'ต้องมีผลทางการจาก FT ก่อนจึงจะเผยแพร่สถิติได้';
  if (status === 'missing') return 'ยังไม่พบเกมที่ตรงทั้งสองทีมในช่วงเวลาที่กำหนด ตรวจคลัง EA หรือนำเข้าไฟล์ JSON';
  if (selected) return (choice ? 'เลือกโดยแอดมิน' : 'จับคู่อัตโนมัติ') + ' · EA #' + selected;
  if (choice) return 'เกมที่เลือกไว้ยังยืนยันไม่ได้ ตรวจสอบตัวเลือกอีกครั้ง';
  if (suggested) return 'ยังไม่ได้เผยแพร่ ตรวจสอบว่าเกมที่แนะนำถูกใช้ในนัดอื่นหรือไม่';
  return candidates.some(c => c.score.every((n,i) => fixture.score[i] === n))
    ? 'พบเกมที่ตรงกันหลายเกม กรุณาตรวจเวลาและรหัสเกม'
    : 'ยังไม่ได้เลือกเกมสำหรับนัดนี้';
}

function MatchDecision({ row, rows, run, disabled, preview }) {
  const { ft_id, fixture, suggested, candidates, choice, selected } = row;
  const status = statusOf(row);
  const [pick,setPick] = useState('');
  const candidate = candidates.find(c => String(c.id) === pick)
    ?? candidates.find(c => c.id === (selected || suggested)) ?? candidates[0];
  const other = candidate && rows.find(r => r.ft_id !== ft_id && r.selected === candidate.id);
  const canEdit = hasScore(fixture.score) && !fixture.issue && fixture.kickoff && (candidate || choice);
  const mismatch = candidate && hasScore(fixture.score) && candidate.score.some((n,i) => fixture.score[i] !== n);
  const save = value => run({ft_id,choice:value});

  return <section className="ms-choice" aria-label="รายละเอียดการจับคู่">
    <small>FT #{ft_id}</small>
    <h3>{fixture.names.join(' vs ')}</h3>
    <div className="ms-vs"><span>FT · {time(fixture.kickoff)}</span>
      <strong>{hasScore(fixture.score) ? fixture.score.join(' – ') : '—'}</strong></div>
    <div className="ms-vs"><span>EA · {candidate ? time(candidate.kickoff) : 'รอเกม'}</span>
      <strong>{candidate ? candidate.score.join(' – ') : '—'}</strong></div>
    {candidate && <>
      {candidates.length > 1 && <select aria-label={'เลือกเกม EA #' + ft_id} value={candidate.id} disabled={disabled}
        onChange={e => setPick(e.target.value)}>
        {candidates.map(c => <option key={c.id} value={c.id}>
          EA #{c.id} · {time(c.kickoff)} · {c.score.join(' – ')}{c.id === suggested ? ' · Auto' : ''}
        </option>)}
      </select>}
      <p>friendlyMatch #{candidate.id} · ทั้งสองทีมตรงกัน · เวลาห่างกัน {Math.round(candidate.delta/60000)} นาที</p>
    </>}
    <p>{reason(row,status)}</p>
    {mismatch && <p className="ms-warning">สกอร์ต่างกัน สำรองสถิติด้วย EA โดยผลทางการยังเป็น {fixture.score.join(' – ')}</p>}
    {other && <p className="ms-warning">เกมนี้จับคู่กับ FT #{other.ft_id} แล้ว ตรวจสอบและพักสถิตินัดเดิมก่อนเลือกเกมนี้</p>}
    {canEdit && <div className="ms-options">
      <button type="button" aria-pressed={!choice} disabled={disabled || !choice} onClick={()=>save('')}>Auto</button>
      <button type="button" aria-pressed={choice==='hold'} disabled={disabled || choice==='hold'} onClick={()=>save('hold')}>พัก EA</button>
      {candidate && <button type="button" aria-pressed={choice===candidate.id} disabled={disabled || !!other || choice===candidate.id}
        onClick={()=>save(candidate.id)}>เลือก EA สำรอง</button>}
    </div>}
    <p aria-live="polite">{selected ? 'เลือก EA ไว้สำรองแล้ว' : 'ยังไม่แสดงสถิติ EA'}</p>
    {preview ? row.report?.squads?.map((players,i)=>
      <div className="ms-sample" key={i}><strong>{fixture.names[i]} · {players.length} คน</strong>
        {players.map((p,j)=><div key={j}>{p.playername} · {p.pos} · Rating {p.rating ?? '—'}</div>)}
      </div>) : <a className="ms-open" href={'/matches/'+encodeURIComponent(ft_id)}>ดู Match Centre →</a>}
  </section>;
}
export function MatchSyncView({ data, run, busy, message, now }) {
  const { state, rows, ea } = data;
  const [focused,setFocused] = useState(null);
  const [filter, setFilter] = useState('');
  const [fileError, setFileError] = useState('');
  const [reading, setReading] = useState(false);
  const fileInput = useRef(null);
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    if (now != null) return;
    const timer = setInterval(() => setTick(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [now]);
  const currentTime = now ?? tick;
  const alert = ea?.failed ? 'ตรวจข้อมูลสำรองไม่สำเร็จ' : '';
  // An expired two-minute server lock must not keep the manual retry disabled.
  const ftState = syncStatus(state, currentTime);
  const disabled = busy || reading || ftState === 'running';
  const counts = {};
  for (const row of rows) {
    const status = statusOf(row);
    counts[status] = (counts[status] ?? 0) + 1;
  }
  const visible = rows.filter(row => !filter || statusOf(row) === filter);

  const active = visible.find(r => r.ft_id === focused) ?? visible[0];

  function submit(body) {
    setFileError('');
    return run(body);
  }

  async function upload(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 3000000) return setFileError('ไฟล์ต้องมีขนาดไม่เกิน 3 MB');
    setReading(true);
    try {
      const games = JSON.parse(await file.text());
      if (!Array.isArray(games) || games.length < 1 || games.length > 10 ||
          !games.some(g => g?.matchId && g.clubs && g.players)) {
        return setFileError('เลือกไฟล์ JSON จาก EA ที่มีข้อมูลเกม 1–10 นัด');
      }
      await submit({ games });
    } catch {
      setFileError('นำเข้าไม่สำเร็จ ตรวจไฟล์ JSON และลองใหม่อีกครั้ง');
    } finally {
      setReading(false);
    }
  }

  return <section className="match-sync" lang="th">
    <div className="ms-title"><h2>Match <i>Sync</i></h2><p>เวลาไทย · ICT</p></div>
    <div className="ms-feeds">
      <section>
        <small>01 &emsp; PRIMARY · RESULTS & STATS</small><h3>FT Leagues</h3>
        <b className={ftState === 'done' ? 'ms-ok' : 'ms-gold'}>
          ● {{ done: 'ซิงก์สำเร็จ', running: 'กำลังซิงก์', expired: 'หมดเวลา ลองซิงก์อีกครั้ง', failed: 'รอบล่าสุดไม่สำเร็จ' }[ftState] || 'รอซิงก์'}
        </b>
        <p>ซิงก์ FT สำเร็จล่าสุด <strong>{time(state.ft_success_at)}</strong></p>
        {state.summary?.lineups && <p>รายชื่อ FT รอบล่าสุด · อัปเดต {state.summary.lineups.updated} นัด · เกิดข้อผิดพลาด {state.summary.lineups.failed}</p>}
        <p>มีผลทางการ {rows.filter(r => hasScore(r.fixture.score)).length} นัด · รอบอัตโนมัติทุก 15 นาที</p>
        <div className="ms-actions">
          <button type="button" disabled={disabled} onClick={() => submit({})}>ซิงก์ FT ↻</button>
        </div>
      </section>
      <section>
        <small>02 &emsp; BACKUP · FRIENDLY MATCH</small><h3>EA Clubs</h3>
        <b className={alert ? 'ms-gold' : 'ms-ok'}>● {alert || (ea?.checked_at ? 'มีประวัติการตรวจ EA' : 'ยังไม่มีข้อมูลสำรอง')}</b>
        <p>ตรวจ EA สำเร็จล่าสุด <strong>{time(ea?.checked_at)}</strong></p>
        <p>เก็บเกมใหม่ล่าสุด <strong>{time(ea?.new_at)}</strong> · {source(ea?.new_source)}</p>
        {ea?.imported_at && <p>ตรวจไฟล์ JSON ล่าสุด {time(ea.imported_at)}</p>}
        {ea?.source && <p>รอบล่าสุด ({source(ea.source)}) · ใหม่ {ea.added} · ซ้ำ {ea.duplicates} · ไม่ผ่าน {ea.rejected}</p>}
        <p>ในคลัง {ea?.archived ?? state.summary?.archived ?? '—'} เกม</p>
        <div className="ms-actions">
          <button type="button" disabled={disabled} onClick={() => fileInput.current.click()}>นำเข้า JSON</button>
          <input hidden ref={fileInput} type="file" accept=".json,application/json" disabled={disabled} onChange={upload}/>
          <a href={eaUrl} target="_blank" rel="noreferrer">เปิดข้อมูล EA <ArrowUpRight/></a>
        </div>
      </section>
    </div>
    {ea?.failed && <p className="ms-warning">ตรวจ EA ไม่สำเร็จเมื่อ {time(ea.last_attempt_at)} · คงข้อมูลเดิมไว้ ลองนำเข้า JSON สำรอง</p>}
    <p>ใช้ผลและสถิติ FT ก่อนเสมอ เลือก EA สำรองเฉพาะทีมที่ยังไม่มีสถิติจาก FT</p>
    {ea?.gap && <div className="ms-warning">พบ 10 เกมที่ไม่ทับกับรอบก่อน อาจมีเกมตกหล่น ตรวจประวัติและนำเข้าไฟล์เก่าหากจำเป็น
      <button type="button" disabled={disabled} onClick={() => {
        if (window.confirm('ตรวจประวัติแล้วและต้องการปิดคำเตือนนี้ใช่ไหม? การรับทราบจะไม่กู้เกมที่ขาด')) submit({ ackGap: true });
      }}>รับทราบ</button>
    </div>}
    <div role="status">{(reading || busy) ? 'กำลังดำเนินการ…' : fileError || message}</div>
    <div className="ms-title">
      <div><h3>Match review</h3>
        <p>จับคู่แล้ว {counts.linked || 0} / {rows.length} นัด · รอตรวจ {counts.review || 0} นัด · ยึดผล FT เสมอ</p>
      </div>
      <select aria-label="สถานะการจับคู่" value={filter} onChange={e => setFilter(e.target.value)}>
        <option value="">ทุกนัด</option>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label} ({counts[key] || 0})</option>)}
      </select>
    </div>
    {active && <div className="ms-review">
      <section aria-label="รายการแข่งขัน">
        <div className="ms-title"><h3>Results</h3><b className="ms-gold">FT Leagues · {visible.length} นัด</b></div>
        <div className="ms-list">
          {visible.map(row=>{
            const status = statusOf(row);
            return <button key={row.ft_id} type="button" className="ms-row" aria-pressed={active.ft_id===row.ft_id}
              onClick={()=>setFocused(row.ft_id)}>
              <span><strong>{row.fixture.names.join(' vs ')}</strong><em>FT #{row.ft_id} · {time(row.fixture.kickoff)}</em></span>
              <span className="ms-score">{hasScore(row.fixture.score) ? row.fixture.score.join(' – ') : '—'}</span>
              <span className={status==='linked' ? 'ms-ok' : 'ms-gold'}>{labels[status]}</span>
            </button>;
          })}
        </div>
      </section>
      <MatchDecision key={active.ft_id} row={active} rows={rows} disabled={disabled} run={submit} preview={now!=null}/>
    </div>}
    {!visible.length && <p>{filter ? 'ไม่มีนัดในสถานะนี้' : 'ยังไม่มีการแข่งขัน ลองซิงก์ FT'}</p>}
  </section>;
}

export default function MatchSync({ data, refetch, reviewFirst }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function run(body) {
    setBusy(true);
    setMessage('');
    try {
      const result = await syncMatches(body);
      const counts = body.games ? `ใหม่ ${result.added} · ซ้ำ ${result.duplicates} · ไม่ผ่าน ${result.rejected} · ` : '';
      if (result.acknowledged) {
        setMessage('รับทราบคำเตือนแล้ว');
        return;
      }
      setMessage(counts + (result.ftFailed ? 'ซิงก์ FT ไม่สำเร็จ ลองซิงก์อีกครั้ง' : `จับคู่ EA สำรองแล้ว ${result.verified} นัด`));
      await Promise.all(['club-reports','ft-lineup','football-profile','admin-ea-players'].map(key=>client.invalidateQueries({queryKey:[key]})));
    } catch (error) {
      const errors = {
        409: 'กำลังซิงก์อยู่ โปรดลองอีกครั้ง',
        422: 'ไม่พบ friendlyMatch ของ Swoosh ในไฟล์นี้',
      };
      setMessage(errors[error.context?.status] || 'บันทึกไม่สำเร็จ ตรวจข้อมูลและลองใหม่อีกครั้ง');
    } finally {
      try { await refetch(); } finally { setBusy(false); }
    }
  }
  const review = <div className="match-sync" key="review"><EaPlayers/></div>;
  return <>
    {reviewFirst && review}
    <MatchSyncView data={data} run={run} busy={busy} message={message}/>
    {!reviewFirst && review}
  </>;
}
