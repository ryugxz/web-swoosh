import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import {openDevDb} from './dev-db.mjs';
import {initSeasons,registerSeasonRoutes} from './seasons-dev.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {initNews} from './news-demo.mjs';

const db=await openDevDb('memory://');
await initSeasons(db);
await initCalendar(db);
await initNews(db);
const origin='http://127.0.0.1:5261';
const server=await createServer({cacheDir:'node_modules/.cache/studio-qa-vite',server:{host:'127.0.0.1',port:5261,strictPort:true},
  plugins:[{name:'news-fixtures',enforce:'pre',configureServer(s){registerSeasonRoutes(s,()=>db);}}]});
await server.listen();
const browser=await chromium.launch({channel:'chrome'});
try{
  const p=await browser.newPage();
  p.setDefaultTimeout(40000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const go=path=>p.goto(origin+path);
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  const sent=[];
  p.on('request',r=>{if(r.method()==='POST')sent.push(r.postData());});
  const capture=async(name)=>{
    for(const width of [1440,390,320]){
      await p.setViewportSize({width,height:920});
      await fit();
      await p.screenshot({path:'club-preview/matchday/'+name+width+'.png',fullPage:true});
    }
    await p.setViewportSize({width:1440,height:920});
  };
  await go('/demo/news-desk');
  await click('Generate with AI');
  const link=p.getByLabel('ลิงก์เต็มเกม');
  await link.fill('https://youtu.be/NoMedia0001');
  await click('วิเคราะห์เกม');
  await p.getByText(/รอภาพ ·/).waitFor();
  await link.fill('');
  await click('ใส่ลิงก์ตัวอย่าง · 2 นัดจำลอง');
  await capture('studio-source');
  await click('วิเคราะห์เกม');
  await p.locator('.studio-batch').waitFor({timeout:180000});
  assert.equal(await p.locator('.studio-row').count(),2);
  assert.equal(await p.getByText(/ร่างจาก AI ในเครื่องและ FT/).count(),2);
  await capture('studio-matches');
  console.log('Found both matches');
  await p.getByText('ตรวจร่าง',{exact:true}).first().click();
  await p.getByLabel('ชื่อจังหวะ').waitFor();
  await p.locator('.studio-player video').waitFor();
  await capture('studio-review');
  const title=await p.getByLabel('พาดหัว').inputValue();
  assert.match(await p.getByLabel('เนื้อหา').inputValue(),/ขึ้นนำ 1–0.*หนีไป 2–0/);
  const play=async()=>{
    const v=p.locator('.studio-player video');
    await v.waitFor();
    await v.evaluate(async video=>{await video.play();});
    await p.waitForFunction(()=>document.querySelector('.studio-player video')?.currentTime>.2);
  };
  await play();
  await click('ใช้ภาพนี้เป็นปก');
  assert(await p.locator('.studio-player video').evaluate(v=>v.paused));
  await p.locator('.studio-player .news-tabs button').last().click();
  await click('ใช้ภาพนี้เป็นปก');
  await p.getByLabel('ชื่อจังหวะ').fill('Second goal');
  await click('บันทึกร่าง');
  await p.getByText('บันทึกร่างแล้ว',{exact:true}).waitFor();
  const clipId=(await db.query("select moments->0->>'id' id from football.news where title=$1",[title])).rows[0].id;
  const visible=()=>p.evaluate(async id=>(await fetch('/__season_demo',{method:'POST',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'studio',input:{op:'media',id}})})).ok,clipId);
  assert.equal(await visible(),false);
  await go('/news?type=highlights');
  await p.locator('#videos').waitFor();
  assert.equal(await p.locator('.tv-library .card').filter({hasText:title}).count(),0);
  await go('/demo/news-desk');
  await p.locator('.news-entry').filter({hasText:title}).click();
  await click('ดูตัวอย่าง');
  assert(await p.getByText('เผยแพร่',{exact:true}).isDisabled());
  await p.getByRole('checkbox').check();
  await click('เผยแพร่');
  await p.getByText('เผยแพร่แล้ว',{exact:true}).waitFor();
  assert.equal(await visible(),true);
  await go('/news?type=highlights');
  await p.locator('.tv-library .card').filter({hasText:title}).click();
  await click('Second goal');
  await play();
  await p.locator('dialog a[href*="/news/"]').click();
  await play();
  await p.locator('.news-score a').click();
  await p.locator('.mc-content>a').filter({hasText:title}).waitFor();
  await go('/demo/news-desk');
  await p.locator('.news-entry').filter({hasText:title}).click();
  p.once('dialog',d=>d.accept());
  await click('ถอนข่าว');
  await p.getByText('ถอนข่าวแล้ว เก็บไว้ในร่าง').waitFor();
  assert.equal(await visible(),false);
  assert(!sent.some(s=>/DemoDesk001|NoMedia0001/.test(s)));
  assert.deepEqual(errors,[]);
  console.log('OK waiting, local OCR/AI, review, publication, playback, match link, withdrawal and privacy');
}finally{await browser.close();await server.close();await db.close();}
