import assert from 'node:assert/strict';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({reducedMotion:'reduce'});
 page.setDefaultTimeout(6000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 let count=1;
 await page.route('**/__season_demo',r=>{
   const {action,input}=r.request().postDataJSON();
   if(!['news','tv'].includes(action)||input?.action!=='list')return r.continue();
   const json=Array.from({length:count+Number(action==='news')},(_,i)=>({
     id:String(i),title:'Demo '+i,category:'Highlights',...(action==='news'?{game:i%2}:{video:'demo'+i})
   }));
   return r.fulfill({json});
 });
 for(count of [1,2,3,4,12]){
   await page.goto('http://127.0.0.1:5286/');
   await page.locator('.feed-movie .feed-stories a').first().waitFor();
   for(const [width,capacity] of [[1440,3],[820,2],[390,1],[320,1]]){
     await page.setViewportSize({width,height:820});
     await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
     for(const [selector,max] of [['.feed-press',6],['.feed-movie',10]]){
       const section=page.locator(selector),rail=section.locator('.feed-stories');
       assert.equal(await rail.locator('a').count(),Math.min(count,max));
       if(count<=capacity){
         assert.equal(await section.locator('.feed-controls').count(),0);
         const delta=await rail.evaluate(el=>{
           const box=el.getBoundingClientRect();
           return el.firstChild.getBoundingClientRect().left+el.lastChild.getBoundingClientRect().right-box.left-box.right;
         });
         assert(Math.abs(delta)<2,selector+' '+width+' '+delta);
       }else{
         const arrows=section.locator('.feed-controls button');
         await arrows.last().click();
         await page.waitForFunction(el=>el.scrollLeft>1,await rail.elementHandle());
         await arrows.first().click();
         await page.waitForFunction(el=>el.scrollLeft<1,await rail.elementHandle());
       }
     }
     assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   }
   console.log(count,'OK');
 }
 await page.locator('.feed-press .feed-controls button').last().click();
 await page.locator('.feed-choices button').last().click();
 assert.equal(await page.locator('.feed-press .feed-stories').evaluate(el=>el.scrollLeft),0);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
