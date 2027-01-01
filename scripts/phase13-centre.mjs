import assert from 'node:assert/strict';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
const browser=await chromium.launch({channel:'chrome'});
try{
 const p=await browser.newPage();
 p.setDefaultTimeout(7000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const go=path=>p.goto('http://127.0.0.1:5286'+path);
 const button=name=>p.getByRole('button',{name,exact:true});
 async function shot(name,width,selector){
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+width);
   await p.locator(selector).screenshot({path:'club-preview/centre13/'+name+'-'+width+'.jpg'});
 }
 await go('/matches/demo-result');
 await p.locator('.board button').first().waitFor({timeout:14000}).catch(async e=>{console.log(errors,(await p.locator('body').innerText()).slice(0,500));throw e});
 for(const width of [1280,390,320,768]){
   await p.setViewportSize({width,height:880});
   await button('Lineups').click();
   assert.equal(await p.locator('.board button').count(),11);
   await p.locator('.board button').last().click();
   await shot('lineups',width,'.mc');
   await shot('pitch',width,'.board');
   await button('Table').click();
   await p.locator('.mp-standings').waitFor();
   await button('Lineups').click();
   await button('Northport FC').click();
   assert.equal(await p.locator('.board button').count(),11);
   await button('Stats').click();
   await p.locator('.shot-map').waitFor();
   await shot('stats',width,'.mc');
 }
 await go('/matches/preview');
 await p.locator('.mc-clock').waitFor();
 await shot('before',768,'.mc');
 await button('Stats').click();
 await p.locator('.match-tabs [role=status]').waitFor();
 await p.route('**/__season_demo',route=>{
   const {action,input}=route.request().postDataJSON();
   if(action==='tv'&&input?.action==='list')return route.fulfill({json:[{id:'tv1',category:'Highlights',title:'Test TV',video:'demo0000001'}]});
   return route.continue();
 });
 await go('/');
 await p.locator('.feed-movie a').first().waitFor();
 for(const width of [1280,390,320,768]){
   await p.setViewportSize({width,height:880});
   await shot('video',width,'.feed-movie');
 }
 await p.locator('.feed-movie .feed-stories a').first().click();
 await p.waitForURL('**/tv?*');
 assert.deepEqual(errors,[]);
 console.log('OK');
}finally{await browser.close()}
