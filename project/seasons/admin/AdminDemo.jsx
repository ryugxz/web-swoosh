import { useEffect, useState } from 'react';
import { manageSeasons } from '../../../src/repositories/seasonsRepository';
import Seasons from '../../../src/pages/admin/components/Seasons';
import crest from '../../../src/assets/images/logo-swoosh.png';

export default function AdminDemo(){
  const [data,setData]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{
    manageSeasons().then(setData).catch(e=>setError(e.message));
  },[]);
  async function submit(command){
    setBusy(true);
    try { setData(await manageSeasons(command)); }
    finally { setBusy(false); }
  }
  return <>
    <header><img src={crest} height="44" alt="Swoosh"/><a href="/project/">← Office</a><a href="/squad">ดู Squad →</a><small>DEV · แอดมินจำลอง · บันทึกเฉพาะเครื่องนี้</small></header>
    <h1>Seasons <i>&amp; competitions</i></h1>
    <p>ทดลองด้วยข้อมูลจำลอง ค่าที่บันทึกจะอยู่หลังรีเฟรชและไม่มีผลกับเว็บจริง</p>
    {error?<p role="alert">{error} <a href="./">ลองใหม่</a></p>:data?<Seasons data={data} submit={submit} busy={busy}/>:<p role="status">กำลังเปิดฐานทดลอง…</p>}
  </>;
}
