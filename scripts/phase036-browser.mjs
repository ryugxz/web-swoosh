import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { chromium } from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import { clubId } from '../src/services/fixtures.js';

import {env} from 'node:process';
const url='http://127.0.0.1:'+Number(env.SEASON_TEST_PORT||5196)+'/statistics';
const players=Array.from({length:20},(_,i)=>({
  id:String(i), nickname:i===0?'VeryLongExamplePlayerName12345':'Demo'+i, position:'CAM', shirt_number:i+1,
}));
function competition(id,season,n) {
  const fixtures=Array.from({length:n},(_,i)=>{
    const team=[{_id:clubId},{_id:'opponent'}];
    if(i%2) team.reverse();
    return {matchId:i+1,kickOff:new Date(Date.UTC(2026,0,i+1)).toISOString(),team,fullTime:[1,0]};
  });
  return {id,title:'Demo '+id,season,fixtures,status:season==='2026/27'?'ONGOING':'FINISHED'};
}
const cups=[competition('league','2026/27',20),competition('cup','2026/27',2),competition('past','2025/26',20)];
function profile(i){
  return {games:cups.flatMap(c=>c.fixtures.flatMap((m,j)=>{
    if((i-j+20)%20>=11) return [];
    const rated=c.id!=='past';
    return [{tournament:'ft:'+c.id,season:c.season,match_id:m.matchId,club_id:clubId,
      home:m.team[0]._id,away:m.team[1]._id,home_goals:1,away_goals:0,role:'start',
      goals:rated?Number(j%2===0&&i===j):null,assists:rated?Number(j%2===0&&i===j+1):null}];
  }))};
}

const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(30000);
  const panel=page.locator('.season-leaders');
  const metric=name=>panel.getByRole('button',{name});
  const season=page.getByLabel('Season',{exact:true});
  const cup=page.getByLabel('Competition',{exact:true});
  const total=()=>page.locator('tfoot td').allTextContents();
  const ready=async()=>panel.locator('li').first().waitFor();

  // Check the isolated local database before overriding responses for the load test.
  await page.goto(url);
  await ready();
  assert(await metric('Goals').isDisabled());
  await season.selectOption('2025/26');
  await metric('Goals').click();
  await panel.getByText(/Goals recorded/).waitFor();
  // The 03.8 fixture includes an extra verified goal alongside the two FT goals.
  assert.equal(await panel.locator('li b').first().innerText(),'3');
  await panel.locator('li a').first().click();
  await page.waitForURL('**/player/*');
  console.log('Dev profile link and season OK');

  let requests=0,fail=false,inFlight=0,peak=0;
  await page.route('**/__dev_db/rest/v1/rpc/ft_calendar*',r=>r.fulfill({json:cups}));
  await page.route('**/__dev_db/rest/v1/players?*',r=>r.fulfill({json:players}));
  await page.route('**/__season_demo',async r=>{
    const i=Number(r.request().postDataJSON().player);
    requests++;
    peak=Math.max(peak,++inFlight);
    await new Promise(resolve=>setTimeout(resolve,100));
    inFlight--;
    if(fail && i===1) return r.fulfill({status:503,json:{}});
    return r.fulfill({json:profile(i)});
  });
  const start=performance.now();
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await ready();
  console.log('Full squad ms',Math.round(performance.now()-start),'profile requests',requests);
  assert.equal(requests,20);
  assert(peak>0 && peak<=3,'unexpected concurrency '+peak);
  console.log('Peak concurrent profile requests',peak);
  assert.deepEqual(await total(),['22','11','0','11','11','11','0']);
  assert.equal(await page.locator('.season-form').textContent(),'LWLWL');
  assert.equal(await panel.locator('li').count(),20);
  for(const width of [320,390,768,901,1051,1440]){
    await page.setViewportSize({width,height:920});
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      [...document.querySelectorAll('.season-leaders a, .season-body table, .leader-metrics')].every(el=>el.scrollWidth<=el.clientWidth+1)), 'overflow '+width);
  }
  for(const key of ['Goals','Assists']){
    await metric(key).click();
    await panel.getByRole('list',{name:key}).waitFor();
    const scores=(await panel.locator('li b').allTextContents()).map(Number);
    assert.equal(scores.reduce((a,b)=>a+b,0),11);
    assert.equal(scores.at(-1),0);
    assert.deepEqual((await panel.locator('li span:first-child').allTextContents()).slice(0,4),['1','2','2','2']);
  }
  await cup.selectOption('cup');
  await page.waitForFunction(()=>document.querySelector('tfoot td')?.innerText==='2');
  assert.deepEqual(await total(),['2','1','0','1','1','1','0']);
  await season.selectOption('2025/26');
  await panel.getByText(/Only appearances/).waitFor();
  assert.equal(await cup.inputValue(),'');
  assert(await metric('Assists').isDisabled());
  assert.equal(requests,20);
  fail=true;
  await page.reload();
  await panel.getByRole('alert').waitFor();
  assert.equal(await panel.locator('li').count(),0);
  assert.equal((await total())[0],'20');
  fail=false;
  const before=requests;
  await metric('Retry').click();
  await ready();
  assert.equal(requests,before+1);
  assert.deepEqual(errors,[]);
  console.log('Layout, totals, rankings, filters, reload and retry OK');
} finally {
  await browser.close();
}
