import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:5283';
const server=await createServer({plugins:[{name:'qa',resolveId(id){if(id==='/qa.js')return id;},load(id){if(id==='/qa.js')return "export {createElement} from 'react'; export {createRoot} from 'react-dom/client';";}}],cacheDir:'node_modules/.cache/studio-qa',server:{host:'127.0.0.1',port:5283,strictPort:true}});
await server.listen();
const browser=await chromium.launch({channel:'chrome'});
try{
  const p=await browser.newPage();
  p.setDefaultTimeout(12000);
  const errors=[];
  p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,400));});
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await p.route('https://api.ftleagues.com/api/images/clubs/50x50_test.png',r=>r.fulfill({path:'project/club-studio/north.svg',headers:{'Access-Control-Allow-Origin':'*'}}));
  await p.goto(origin+'/project/club-studio/');
  await p.locator('h1 em').waitFor();
  await p.evaluate(async()=>{
    const {createElement,createRoot}=await import('/qa.js');
    const {default:Studio}=await import('/src/pages/admin/components/ClubStudio.jsx');
    const {studioInputs}=await import('/src/services/studioData.js');
    const {clubId}=await import('/src/services/fixtures.js');
    const team=[{_id:'away',name:'Test Opponent',logo:'test.png'},{_id:clubId,name:'Club FC'}];
    const m={team,tnm:{fullName:'Test Cup'},matchDay:2,kickOff:'2025-10-05T15:30:00Z'};
    const players=Array.from({length:20},(_,i)=>({nickname:'Trial_LongUsername_'+i,position:i===0?'GK':'ST',status:'active',is_active:true,shirt_number:i+1}));
    const data=studioInputs([{...m,fullTime:[0,2]},{...m,kickOff:'2039-01-01T12:00:00Z'},{...m,team:[team[0],team[0]]}],players);
    document.body.replaceChildren();
    createRoot(document.body).render(createElement(Studio,{data}));
  });
  await p.locator('[data-studio] h1 em').waitFor({timeout:5000}).catch(async error=>{
    console.log(errors,await p.evaluate(()=>document.querySelector('[data-studio]')?.shadowRoot?.textContent.slice(-160)));
    throw error;
  });
  assert.equal(await p.locator('#social .game option').count(),2);
  await p.click('[data-value=result]');
  assert(await p.isDisabled('#primary'));
  await p.selectOption('#social .game','1');
  assert.match(await p.inputValue('#caption'),/Test Opponent 0–2 Club FC.*\nTest Cup.*\n.*22:30/);
  await p.getByText('มีรูปแล้ว',{exact:true}).waitFor({state:'attached'});
  await p.click('[data-value=xi]');
  await p.selectOption('#xiFormation','4-2-3-1');
  assert.equal(await p.locator('#xiPlayers select').count(),11);
  await p.locator('#xiPlayers select').first().selectOption('19');
  assert.match(await p.inputValue('#caption'),/4-2-3-1 • Trial_LongUsername_19,/);
  assert.equal(await p.locator('#bench input').count(),9);
  await p.locator('canvas').screenshot({path:'club-preview/studio-long.png'});
  await p.click('nav a[href="#lineup"]');
  assert.equal(await p.inputValue('#formations'),'4-2-3-1');
  assert.equal(await p.locator('#formations option').count(),29);
  for(const width of [1280,768,390,320]){
    await p.setViewportSize({width,height:900});
    for(const view of ['recruit','social','lineup']){
      await p.click('nav a[href="#'+view+'"]');
      await p.locator('#'+view).waitFor();
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+view);
    }
    assert.equal(await p.locator('#players button').count(),11);
    await p.click('#primary');
    assert.match(await p.inputValue('#caption'),/Trial/);
    const download=p.waitForEvent('download');
    await p.click('#primary');
    assert.equal(await (await download).failure(),null);
  }
  assert.deepEqual(errors,[]);
  console.log('Admin fixture, score, XI, recruitment, PNG, 4 widths OK');
}finally{await browser.close();await server.close();}
