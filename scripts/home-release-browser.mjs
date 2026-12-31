import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try{
  const p=await browser.newPage();
  p.setDefaultTimeout(8000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  const url='http://127.0.0.1:5286/';
  await p.route('**/__season_demo',route=>{
    const {action,input}=route.request().postDataJSON();
    if(input?.action==='list'&&['news','tv'].includes(action)){
      return route.fulfill({json:action==='news'?[{title:'Lead',id:'lead'},{title:'Test report',game:'fixture',id:'report'},{title:'Test club',id:'club'}]:[{id:'tv1',category:'Highlights',title:'Test TV',video:'demo0000001'}]});
    }
    return route.continue();
  });
  for(const width of [1440,768,390,320]){
    await p.setViewportSize({width,height:870});
    await p.goto(url);
    await p.locator('.feed-movie').waitFor();
    assert.equal(await p.locator('.feed-movie .feed-stories a').first().getAttribute('href'),'/tv?video=tv1');
    await p.click('.dock a[href="/#kit-section"]');
    await p.waitForFunction(()=>Math.abs(document.querySelector('#kit-section').getBoundingClientRect().top-62)<1);
    await p.locator('.dock .fc-brand').waitFor();
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await p.click('.feed-choices button:last-child');
    assert.equal(await p.locator('.feed-press .feed-stories a').count(),1);
    assert.equal(await p.locator('.feed-press .feed-stories a').first().getAttribute('href'),'/news/report');
    if(width<=760)await p.click('.dock>button');
    await p.getByRole('button',{name:'Matches',exact:true}).click();
    await p.locator('.drop a').first().waitFor();
    console.log(width,'OK');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
