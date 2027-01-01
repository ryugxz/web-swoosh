import assert from 'node:assert/strict';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
const browser=await chromium.launch({channel:'chrome'});
try{
 const p=await browser.newPage({reducedMotion:'reduce'});
 p.setDefaultTimeout(7000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const go=path=>p.goto('http://127.0.0.1:5286'+path);
 const button=name=>p.getByRole('button',{name,exact:true});
 async function shot(name,width,selector){
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+width);
   await p.locator(selector).screenshot({path:'club-preview/centre13/'+name+'-'+width+'.jpg'});
 }
 await p.route('**/__dev_db/rest/v1/players*',route=>route.fulfill({json:[{
   id:'test-keeper',nickname:'DemoKeeper',shirt_number:1,position:'GK',photo_url:'/src/assets/images/roster/team-0.webp'
 }]}));
 await go('/matches/demo-result');
 await p.locator('.board button').first().waitFor({timeout:14000});
 await p.locator('.board .fc-portrait img').first().waitFor();
 for(const width of [1280,390,320,768]){
   await p.setViewportSize({width,height:880});
   await button('Lineups').click();
   assert.equal(await p.locator('.board button').count(),22);
   await p.locator('.board button').last().click();
   assert.equal(await p.locator('.mp-player[aria-pressed=true]').count(),1);
   assert.equal(await p.locator('.board .fc-portrait').count(),1);
   await p.evaluate(()=>scrollTo(0,0));
   await shot('lineups',width,'.mc');
   await shot('pitch',width,'.board');
   await button('Table').click();
   await p.locator('.mp-standings').waitFor();
   await button('Lineups').click();
   await button('Other scores').click();
   await p.locator('.mp-scores').waitFor();
   await button('Lineups').click();
   assert.equal(await p.locator('.board button').count(),22);
   await button('Stats').click();
   await p.locator('.shot-map').waitFor();
   await p.locator('.mp-share').waitFor();
   assert.equal(await p.locator('.mp-stats h2').count(),7);
   await shot('stats',width,'.mc');
 }
 for (const [mode,count] of [['partial',11],['ft',22],['mixed',22],['hold',22],['manual',22],['missing',0]]) {
   await go('/matches/demo-result?case='+mode);
   await p.locator('.mp-rosters').waitFor();
   assert.equal(await p.locator('.board button').count(),count);
   await button('Stats').click();
   await p.locator('.shot-map').waitFor();
   if(mode==='manual')assert.equal(await p.locator('.mp-warning').count(),1);
   if(['ft','mixed','hold'].includes(mode))assert.equal(await p.locator('.mp-share').count(),0);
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
