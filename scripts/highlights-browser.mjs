import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';

const server=await createServer({server:{host:'127.0.0.1',port:5272,strictPort:true}});
await server.listen();
const origin='http://127.0.0.1:5272';
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    if(url.pathname.startsWith('/__dev_db')||url.pathname==='/__season_demo')return route.fulfill({json:[]});
    return route.continue();
  });
  for(const width of [320,390,900,1440]){
    await page.setViewportSize({width,height:900});
    await page.goto(origin+'/news');
    await page.locator('.news-tabs').waitFor();
    assert.equal(await page.locator('.highlights').count(),0);
    await page.goto(origin+'/news?type=highlights');
    await page.locator('#videos').waitFor();
    assert.equal(page.url(),origin+'/tv');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const video=page.locator('dialog video');
    const goals=page.locator('dialog .chapters button');
    await page.locator('#videos .card').nth(1).click();
    await page.waitForFunction(()=>document.querySelector('dialog video').currentTime>7.5);
    assert.equal(await goals.count(),2);
    assert.ok(await video.evaluate(v=>v.muted && v.duration===15.5));
    await goals.first().click();
    await page.waitForFunction(()=>document.querySelector('dialog video').currentTime<2);
    await video.evaluate(v=>v.currentTime=7.2);
    await page.waitForFunction(()=>document.querySelector('dialog .chapters [aria-pressed=true]')?.innerText.includes('TtentT'));
    await page.keyboard.press('Escape');
    await page.locator('#videos .card').last().click();
    await page.waitForFunction(()=>document.querySelector('dialog video').currentTime>0);
    assert.equal(await goals.count(),1);
    assert.ok(await video.evaluate(v=>v.muted && v.duration===8));
    await page.keyboard.press('Escape');
    await video.waitFor({state:'detached'});
    assert.equal(await page.locator('iframe').count(),0);
    console.log('Highlights',width,'OK');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();await server.close()}
