import { openDevDb } from './dev-db.mjs';
import { demoFT, demoSync } from './football-demo.mjs';
import { writeFile } from 'node:fs/promises';

const db=await openDevDb('memory://');
try {
  const demo=demoFT();
  const rows=async sql=>(await db.query(sql)).rows;
  const html=val=>String(val??'—').replaceAll('&','&amp;').replaceAll('<','&lt;');
  const table=(headers,records)=>'<div><table><thead><tr>'+headers.map(x=>'<th>'+html(x)+'</th>').join('')+
    '</tr></thead><tbody>'+records.map(r=>'<tr>'+Object.values(r).map(x=>'<td>'+html(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const totals=async label=>(await rows(`select '${label}' as round,season,appearances,rated,average_rating,goals
    from public.football_season_totals`))[0];
  const result=await demoSync(db,demo);
  const first=await totals('รอบแรก');
  const calendar=await rows(`select title,season,ft_status,finished||' / '||games,club_status from football.calendar order by id`);
  await db.exec("update football.tournaments set override_season='2025/26',hidden=true where id='ft:B'");
  demo.catalogue[1].fullName='Demo League II';
  await demoSync(db,demo);
  const second=await totals('ซิงก์ซ้ำ');
  const override=await rows("select title,suggested,season,case when hidden then 'ซ่อน' else 'แสดง' end as visibility from football.tournaments where id='ft:B'");
  demo.calendars.A[0].fullTime=[1,0];
  const { discover }=await import('./football-data.mjs');
  await discover(db,demo.read);
  const corrected=await totals('FT แก้ผลนัดแรก');
  await writeFile(new URL('../docs/phase02-review.html',import.meta.url),`<!doctype html>
<html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SWOOSH · 02.2</title>
<style>body{margin:0 auto;padding:5vw;max-width:960px;background:#10100f;color:#f4efe5;font:16px/1.7 system-ui}small,h2,th,b{color:#e3c27c}small{letter-spacing:2px}h1{font:clamp(34px,6vw,70px) Georgia;margin:16px 0}h2{margin:36px 0 6px;font-size:21px}div{overflow:auto}table{width:100%;border-collapse:collapse;white-space:nowrap}th,td{text-align:left;border-bottom:1px solid #494438;padding:12px 18px 12px 0}p{color:#d2cbc0}th{font-size:14px}</style>
<small>SWOOSH FC　 /　 DEV　 /　 02.2</small><h1>Football data</h1>
<p>ผลจากฐานทดสอบ PGlite · ข้อมูลจำลองทั้งหมด · อ่านอย่างเดียว</p>
<h2>01　รายการไหนควรเข้าระบบ</h2>
<p>พบ ${result.imported} รายการที่ Swoosh ลงแข่ง ข้าม ${result.ignored} รายการที่ไม่มีทีมเรา รายการที่ไม่มีภาคเกมรอแอดมินจัดฤดูกาล</p>
${table(['รายการ','ฤดูกาล','สถานะ FT','มีผล / ทั้งหมด','สถานะทีม'],calendar)}
<p>ONGOING กับ all_reported เกิดพร้อมกันได้ เมื่อ FT ยังเปิดรายการ แต่มีผลครบทุกนัดของทีมที่พบแล้ว</p>
<h2>02　ซิงก์ซ้ำแล้วค่าที่แอดมินเลือกยังอยู่ไหม</h2>
<p>ทดลองเปลี่ยนฤดูกาลและซ่อนรายการที่สอง จากนั้น FT เปลี่ยนชื่อรายการ</p>
${table(['ชื่อใหม่จาก FT','ฤดูกาลตามภาคเกม','ค่าที่ใช้จริง','การแสดงผล'],override)}
<h2>03　สถิติ DemoMid เปลี่ยนเมื่อไร</h2>
${table(['เหตุการณ์','ฤดูกาล','ลงเล่น','มีคะแนน','เฉลี่ย','ประตูที่รายงาน'],[first,second,corrected])}
<p>นัดที่ยังรอยืนยันไม่นับ ซิงก์ซ้ำยอดเท่าเดิม เมื่อ FT แก้ผลนัดแรก ระบบพักสถิตินัดนั้น เหลืออีกหนึ่งนัดที่ไม่มีคะแนนและจำนวนประตู เครื่องหมาย — หมายถึงไม่มีข้อมูล</p></html>`);
} finally {
  await db.close();
}
