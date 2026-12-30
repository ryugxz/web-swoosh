import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try{
  const p=await browser.newPage();
  p.setDefaultTimeout(6000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)console.log(r.status(),new URL(r.url()).pathname)});
  const origin='http://127.0.0.1:5270';
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.hostname==='www.youtube.com'&&u.pathname==='/iframe_api')return r.fulfill({contentType:'text/javascript',body:`
      window.YT={PlayerState:{ENDED:0,PLAYING:1},Player:class{
        constructor(el,opts){window.events=opts.events;setTimeout(()=>events.onReady(),10)}
        getDuration(){return 3600} getCurrentTime(){return 1190}
        pauseVideo(){} destroy(){} loadVideoById(opts){window.range=opts}
      }};window.onYouTubeIframeAPIReady()`});
    return u.origin===origin?r.continue():r.abort();
  });
  await p.goto(origin+'/project/moments-review/');
  await p.waitForSelector('video');
  await p.waitForFunction(()=>document.querySelector('video').duration>0);
  console.log('duration',await p.locator('video').evaluate(v=>v.duration));
  for(const width of [1440,900,390,320]){
    await p.setViewportSize({width,height:850});
    await p.screenshot({path:'club-preview/moments-'+width+'.png',fullPage:true});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
  }
  await p.setViewportSize({width:1300,height:880});
  await p.click('#all');
  await p.locator('video').evaluate(v=>v.currentTime=7.45);
  await p.waitForSelector('.moment:nth-child(2).current');
  await p.click('#mark-in');
  assert.match(await p.inputValue('#start'),/^00:0[78]/);
  await p.fill('#name','Test');await p.fill('#start','00:01');await p.fill('#end','00:20');
  await p.click('#save');assert.match(await p.textContent('#problem'),/เกิน/);
  await p.fill('#end','00:02');await p.click('#try');
  await p.waitForFunction(()=>document.querySelector('#now').textContent.includes('จบช่วง'));
  assert.ok(Math.abs(await p.locator('video').evaluate(v=>v.currentTime)-2)<.4);
  await p.click('#save');
  for(const view of ['tv','news','editor']){
    await p.click('[data-view='+view+']');assert.equal(await p.textContent('#count'),'03');
    assert.equal(await p.isVisible('article'),view==='news');
  }
  await p.click('.moment:nth-child(2) button:nth-child(2)');
  assert.equal(await p.inputValue('#name'),'Test');
  await p.click('.moment:nth-child(2) button:last-child');
  assert.equal(await p.textContent('#count'),'02');
  await p.fill('#url','https://youtu.be/Example0001');assert.ok(await p.isDisabled('#load'));
  p.once('dialog',dialog=>dialog.accept());
  await p.check('#public');await p.click('#load');
  await p.waitForFunction(()=>document.querySelector('#now').textContent.includes('กดเล่น'));
  await p.click('#mark-in');await p.fill('#end','20:05');await p.click('#try');
  assert.deepEqual(await p.evaluate(()=>window.range),{videoId:'Example0001',startSeconds:1190,endSeconds:1205});
  await p.evaluate(()=>window.events.onError({data:150}));
  assert.match(await p.textContent('#error'),/ปิดการฝัง/);
  assert.deepEqual(errors,[]);console.log('PASS');
}finally{await browser.close()}
