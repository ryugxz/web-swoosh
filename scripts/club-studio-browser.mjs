import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try{
  const p=await b.newPage();
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400)errors.push(new URL(r.url()).pathname);});
  p.setDefaultTimeout(7000);
  const url=(process.env.STUDIO_ORIGIN||'http://127.0.0.1:5279')+'/project/club-studio/';
  const click=s=>p.locator(s).click();
  const go=async view=>{
    await click('nav a[href="#'+view+'"]');
    await p.locator('#'+view).waitFor();
  };
  await p.goto(url);
  await p.locator('h1 em').waitFor();
  await p.evaluate(()=>Promise.all([0,1,2,4].map(n=>{
    const img=new Image();
    img.src='/src/assets/images/roster/team-'+n+'.webp';
    return img.decode();
  })));
  const output='club-preview/studio-';
  const shot=async name=>{
    await p.evaluate(()=>window.scrollTo(0,0));
    await p.screenshot({path:output+name+'.png',fullPage:true});
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),p.viewportSize().width);
  };
  for(const width of [1280,768,390,320]){
    await p.setViewportSize({width,height:950});
    for(const view of ['social','lineup','recruit']){
      await go(view);
      await shot(view+'-'+width);
    }
    console.log(width,'OK');
  }
  await go('social');
  await p.selectOption('#social .game','1');
  assert.match(await p.textContent('#badgeStatus'),/ชื่อย่อ/);
  await p.setInputFiles('#badgeFile','src/assets/images/logo-swoosh.png');
  await p.waitForFunction(()=>document.querySelector('#badgeStatus').textContent==='มีรูปแล้ว');
  await p.selectOption('#social .game','0');
  await go('lineup');
  const names=await p.locator('#formations option').allTextContents();
  assert.equal(new Set(names).size,29);
  assert.deepEqual(await p.locator('#xiFormation option').allTextContents(),names);
  for(const name of names){
    await p.selectOption('#formations',name);
    const cards=await p.locator('#players button').evaluateAll(nodes=>nodes.map(n=>{
      const {x,y,right,bottom}=n.getBoundingClientRect();
      return {x,y,right,bottom,role:n.getAttribute('aria-label')};
    }));
    assert.equal(cards.length,11);
    assert.equal(new Set(cards.map(c=>c.role.split(' ')[1])).size,11);
    assert.match(cards[10].role,/^GK /);
    const rows=Object.values(Object.groupBy(cards,c=>c.y)).reverse().slice(1);
    assert.equal(rows.map(r=>r.length).join('-'),name.split('(')[0]);
    for(const [i,a] of cards.entries())for(const b of cards.slice(i+1)){
      assert(a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y,name+' overlap');
    }
  }
  await p.selectOption('#formations','4-2-3-1');
  await click('#players button:first-child');
  await p.locator('#roster button').filter({hasText:'Jet'}).click();
  assert.match(await p.locator('#selected').innerText(),/Jet/);
  await p.selectOption('#lineup .game','1');
  assert.match(await p.locator('#tag').innerText(),/4-3-3/);
  await p.selectOption('#lineup .game','0');
  assert.match(await p.locator('#selected').innerText(),/Jet/);
  assert.match(await p.locator('#tag').innerText(),/4-2-3-1/);
  await click('#primary');
  await p.locator('#social').waitFor();
  assert.match(await p.inputValue('#caption'),/Jet/);
  await p.setViewportSize({width:1280,height:950});
  await p.selectOption('#xiFormation','4-1-2-1-2(2)');
  assert.equal(await p.locator('#xiPlayers select').count(),11);
  await p.selectOption('#xiFormation','4-2-3-1');
  for(const kind of ['xi','result','day','trial']){
    if(kind==='trial')await go('recruit');
    else await click('[data-value="'+kind+'"]');
    await p.locator('canvas').screenshot({path:output+'swoosh-'+kind+'.png'});
    const ready=p.waitForEvent('download');
    await click('#primary');
    await (await ready).saveAs(output+'swoosh-'+kind+'-1080.png');
  }
  await go('social');
  await click('[data-value="xi"]');
  await click('[data-value="campaign"]');
  const artwork=()=>p.locator('canvas').evaluate(c=>Array.from(c.getContext('2d').getImageData(16,c.height-16,1,1).data));
  const original=await artwork();
  await click('[data-value="classic"]');
  assert.notDeepEqual(original,await artwork());
  await click('[data-value="campaign"]');
  assert.deepEqual(await artwork(),original);
  assert.deepEqual(original,[237,199,120,255]);
  await p.locator('canvas').screenshot({path:output+'xi.png'});
  for(const [kind,h] of [['xi',1350],['day',1920],['result',1080],['trial',1350]]){
    if(kind==='trial')await go('recruit');
    else await click('[data-value="'+kind+'"]');
    await click('[data-value="'+h+'"]');
    if(kind!=='xi')await p.locator('canvas').screenshot({path:output+kind+'.png'});
    const pending=p.waitForEvent('download');
    await click('#primary');
    const download=await pending;
    await download.saveAs(output+kind+'-1080.png');
    const bytes=(await import('node:fs')).readFileSync(output+kind+'-1080.png');
    assert.equal(bytes.readUInt32BE(16),1080);
    assert.equal(bytes.readUInt32BE(20),h);
  }
  await go('lineup');await click('#vacancy');
  await p.locator('#recruit').waitFor();
  assert.match(await p.inputValue('#caption'),/ST/);
  await click('[data-value="ST"]');
  assert.ok(await p.isDisabled('#primary'));
  await click('[data-value="LB"]');
  assert.ok(await p.isEnabled('#primary'));
  await go('social');
  await click('[data-value="swoosh"]');
  for(const height of [1080,1350,1920]){
    await click('[data-value="'+height+'"]');
    for(const type of ['xi','result','day']){
      await click('[data-value="'+type+'"]');
      assert.equal(await p.locator('canvas').evaluate(c=>c.height),height);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Swap, XI export, three PNG sizes, position handoff OK');
}finally{await b.close();}
