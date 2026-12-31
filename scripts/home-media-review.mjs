import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
try{
  const p=await browser.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(14000);
  for(const width of [1440,390,768,320]){
    await p.setViewportSize({width,height:870});
    await p.goto('http://127.0.0.1:5286/project/home-media/');
    await p.locator('#kit').waitFor();
    await p.waitForLoadState('networkidle');
    const path='club-preview/home-media-'+width;
    const logo=p.locator('.dock .fc-brand');
    assert(await logo.isHidden());
    await p.locator('.dock').screenshot({path:path+'-top.png'});
    await p.screenshot({path:path+'.png',fullPage:true});
    await p.emulateMedia({reducedMotion:'no-preference'});
    await p.click('.dock a[href="#kit"]');
    await p.waitForFunction(()=>scrollY>0&&document.querySelector('#kit').getBoundingClientRect().top>100);
    await p.waitForFunction(()=>Math.abs(document.querySelector('#kit').getBoundingClientRect().top-62)<1);
    await p.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).scrollBehavior),'auto');
    for(const id of ['news','videos','kit'])await p.locator('#'+id).screenshot({path:path+'-'+id+'.png'});
    await p.locator('#kit').scrollIntoViewIfNeeded();
    await p.screenshot({path:path+'-sticky.png'});
    assert.equal(await p.locator('.dock').evaluate(el=>el.getBoundingClientRect().top),0);
    await logo.waitFor();
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    for(const name of ['Matches','Squad','Club']){
      if(width<=760)await p.click('.dock>button');
      await p.getByRole('button',{name,exact:true}).click();
      await p.locator('.drop a').first().waitFor();
      await p.keyboard.press('Escape');
    }
    await p.evaluate(()=>window.scrollTo(0,0));
    await logo.waitFor({state:'hidden'});
    await p.locator('.choices button').last().click();
    assert.equal(await p.locator('.press .stories button').count(),2);
    await p.click('[aria-label="Next videos"]');
    await p.waitForFunction(()=>document.querySelector('.movie .stories').scrollLeft>0);
    console.log(width,'OK');
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
