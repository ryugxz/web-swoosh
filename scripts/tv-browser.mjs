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
const origin='http://127.0.0.1:5272';
const server=await createServer({cacheDir:'node_modules/.cache/tv07-qa',server:{host:'127.0.0.1',port:5272,strictPort:true},
  plugins:[{name:'news-fixtures',enforce:'pre',configureServer(s){registerSeasonRoutes(s,()=>db);}}]});
await server.listen();
const browser=await chromium.launch({channel:'chrome'});
try{
  const p=await browser.newPage();
  p.setDefaultTimeout(30000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const go=path=>p.goto(origin+path);
  const click=name=>p.getByRole('button',{name,exact:true}).click();
  const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));

  for(const width of [1440,1051,768,390,320]){
    await p.setViewportSize({width,height:900});
    await go('/tv');
    await p.locator('#live a[href*="cup="]').waitFor();
    await fit();
    assert.equal(await p.locator('#videos h2').innerText(),'Moments');
    await p.screenshot({path:'club-preview/tv-page-'+width+'.png',fullPage:true});
    await p.locator('#videos .card').nth(1).click();
    await p.waitForFunction(()=>document.querySelector('dialog video')?.currentTime>7.5);
    await p.keyboard.press('Escape');
    await click('Mumbai United');
    assert.equal(await p.locator('#videos .card').count(),1);
    await go('/demo/tv-desk');
    await click('+ เพิ่มวิดีโอ');
    await fit();
    console.log(width,'OK');
  }
  await p.setViewportSize({width:1440,height:950});
  await p.getByLabel('ชื่อวิดีโอ').fill('After the whistle');
  await p.getByLabel('หมวดหมู่').selectOption('Interviews');
  await p.getByLabel('ผูกกับนัด').selectOption(JSON.stringify(['A',2]));
  await p.getByLabel('ลิงก์ YouTube').fill('https://youtu.be/demoClip123');
  assert(await p.getByText('ดูตัวอย่าง',{exact:true}).isDisabled());
  await p.getByRole('checkbox').check();
  await p.screenshot({path:'club-preview/tv-desk.png',fullPage:true});
  await click('ดูตัวอย่าง');await click('บันทึกร่าง');
  await p.getByText('บันทึกร่างแล้ว').waitFor();
  await go('/tv');await p.locator('#live a[href*="cup="]').waitFor();
  assert.equal(await p.locator('.tv-library').count(),0);
  await go('/demo/tv-desk');
  await p.locator('.news-entry').click();
  await p.getByLabel('ชื่อวิดีโอ').fill('Demo interview');
  await p.getByRole('checkbox').check();
  await click('ดูตัวอย่าง');await click('เผยแพร่');
  await p.getByText('เผยแพร่วิดีโอแล้ว').waitFor();
  await go('/tv');
  await click('Interviews');
  assert.equal(await p.locator('iframe').count(),0);
  await p.locator('.tv-library .card').click();
  await p.locator('dialog iframe[src*="demoClip123"]').waitFor();
  const url=p.url();
  await p.locator('dialog a[href*="/news/"]').click();
  await p.locator('article a[href*="/tv?"]').waitFor();
  await p.locator('.news-score a').click();
  await p.locator('.mc-content a[href*="/tv?"]').click();
  assert.equal(p.url(),url);
  await go('/demo/tv-desk');await p.locator('.news-entry').click();
  p.once('dialog',d=>d.accept());await click('ถอนวิดีโอ');
  await p.getByText('ถอนวิดีโอแล้ว').waitFor();
  await p.goto(url);await p.getByText('ไม่พบวิดีโอที่เผยแพร่').waitFor();
  assert.equal(await p.locator('iframe').count(),0);
  await p.route('https://www.youtube.com/iframe_api',r=>r.fulfill({contentType:'text/javascript',body:`
    window.YT={PlayerState:{ENDED:0,PLAYING:1},Player:class {
      constructor(el,opts){this.opts=opts;window.mock=this;setTimeout(()=>opts.events.onReady(),5)}
      getDuration(){return 500} getCurrentTime(){return 12}
      loadVideoById(range){window.range=range}
      pauseVideo(){} destroy(){}
    }};window.onYouTubeIframeAPIReady()`}));
  await go('/demo/tv-desk');await click('+ เพิ่มวิดีโอ');
  const titleInput=p.getByLabel('ชื่อวิดีโอ');
  const fixture=p.getByLabel('ผูกกับนัด');
  await fixture.selectOption(JSON.stringify(['A',2]));
  assert.equal(await titleInput.inputValue(),'Highlights: Swoosh - North United');
  await p.getByLabel('หมวดหมู่').selectOption('Interviews');
  assert.equal(await titleInput.inputValue(),'');
  await p.getByLabel('หมวดหมู่').selectOption('Highlights');
  assert.equal(await titleInput.inputValue(),'Highlights: Swoosh - North United');
  await fixture.selectOption('');
  assert.equal(await titleInput.inputValue(),'');
  await titleInput.fill('Highlights:');
  await fixture.selectOption(JSON.stringify(['A',2]));
  assert.equal(await titleInput.inputValue(),'Highlights: Swoosh - North United');
  await titleInput.fill('North highlights');
  await fixture.selectOption('');
  await fixture.selectOption(JSON.stringify(['A',2]));
  assert.equal(await titleInput.inputValue(),'North highlights');
  await p.locator('input[type=file]').setInputFiles('src/assets/images/roster/captains.webp');
  await p.locator('.timed-cover').waitFor();
  await p.getByLabel('ลิงก์ YouTube').fill('https://youtu.be/demoGoal123');
  await p.getByRole('checkbox').check();await click('เปิดวิดีโอเพื่อเลือกจังหวะ');
  await p.getByLabel('ชื่อจังหวะ').fill('Goal one');await click('ใช้เวลานี้เป็นจุดเริ่ม');
  await p.getByLabel('เวลาจบ').fill('00:18');await click('เพิ่มจังหวะ');
  await p.getByLabel('ชื่อจังหวะ').fill('Goal two');
  await p.getByLabel('เวลาเริ่ม').fill('00:25');await p.getByLabel('เวลาจบ').fill('00:35');
  await click('เพิ่มจังหวะ');
  for(const width of [320,1440]){
    await p.setViewportSize({width,height:900});await fit();
    await p.screenshot({path:'club-preview/tv-timed-'+width+'.png',fullPage:true});
  }
  await click('ดูตัวอย่าง');await click('เผยแพร่');
  await p.getByText('เผยแพร่วิดีโอแล้ว').waitFor();
  await go('/news');await p.locator('.news-lead').waitFor();
  assert.equal(await p.locator('.highlights,.story-tv').count(),0);
  await p.locator('.news-lead').click();await click('Play highlights');
  await p.waitForFunction(()=>window.range?.startSeconds===12);
  await p.evaluate(()=>window.mock.opts.events.onStateChange({data:0}));
  assert.equal(await p.evaluate(()=>window.range.endSeconds),35);
  await p.locator('.news-score a').click();
  await p.locator('.mc-content a[href*="/tv?"]').click();
  await p.locator('dialog .timed').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('#videos .card').filter({hasText:'Goal two'}).click();
  await p.waitForFunction(()=>window.range?.startSeconds===25);
  await go('/demo/tv-desk');await p.locator('.news-entry').filter({hasText:'North highlights'}).click();
  await p.getByRole('checkbox').check();await click('เปิดวิดีโอเพื่อเลือกจังหวะ');
  await p.locator('.timed').getByText('แก้ไข',{exact:true}).first().click();
  await p.getByLabel('ชื่อจังหวะ').fill('Edited goal');await click('บันทึกการแก้ไข');
  await click('ดูตัวอย่าง');await click('อัปเดตวิดีโอ');
  await p.getByText('เผยแพร่วิดีโอแล้ว').waitFor();
  await go('/news?type=highlights');await p.locator('#videos .card').filter({hasText:'Edited goal'}).waitFor();
  console.log('Shared timed highlights passed');
  const {clubId}=await import('../src/services/fixtures.js');
  await p.route('**/rpc/ft_calendar*',r=>r.fulfill({json:[{id:'sample',title:'Cup',fixtures:[{matchId:7,
    team:[{_id:clubId,name:'Swoosh'},{_id:'away',name:'Demo FC'}],kickOff:new Date().toISOString()}]}]}));
  await p.route('**/api/matchday',r=>r.fulfill({json:{checked:Date.now(),streams:[
    {id:'demoLive123',title:'Swoosh vs Demo FC',started:new Date().toISOString()}]}}));
  await go('/tv');await click('Watch live');
  await p.locator('dialog iframe[src*="demoLive123"]').waitFor();
  await p.keyboard.press('Escape');await p.locator('dialog').waitFor({state:'detached'});
  assert.deepEqual(errors,[]);
  console.log('Draft, publication, news, matches, withdrawal, simulated live passed');
}finally{await browser.close();await server.close();await db.close();}
