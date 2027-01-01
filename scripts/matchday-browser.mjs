import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import {clubId} from '../src/services/fixtures.js';

const origin='http://127.0.0.1:5271';
const server=await createServer({server:{host:'127.0.0.1',port:5271,strictPort:true}});
await server.listen();
const b=await chromium.launch({channel:'chrome'});
try {
  const p=await b.newPage();
  p.setDefaultTimeout(10000);
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  let live=true;
  const fixture=(matchId,name,offset)=>({matchId,team:[{_id:name,name,abb:name.slice(0,3)},{_id:clubId,name:'Swoosh'}],
    kickOff:new Date(Date.now()+offset*60000).toISOString()});
  await p.route('**/*',r=>{
    const u=new URL(r.request().url());
    if(u.origin!==origin)return r.abort();
    if(u.pathname==='/api/matchday')return r.fulfill({json:{checked:Date.now(),streams:live?[
      {title:'Swoosh vs East Town',id:'testStream1',started:new Date().toISOString()}]:[]}});
    if(u.pathname.endsWith('/rpc/ft_calendar'))return r.fulfill({json:[{id:'demo',title:'Demo League',season:'2026/27',
      fixtures:[fixture(1,'West City',-25),fixture(2,'East Town',-2),fixture(3,'North United',35)]}]});
    if(u.pathname.startsWith('/__dev_db/')||u.pathname==='/__season_demo')return r.fulfill({json:[]});
    return r.continue();
  });
  for(const width of [320,390,900,1440]){
    await p.setViewportSize({width,height:920});
    for(const path of ['/','/matches']){
      await p.goto(origin+path);
      const button=p.getByRole('button',{name:/Watch Live/i});
      await button.waitFor();
      const row=path==='/'?p.locator('.ticket').filter({has:button}):button;
      assert.match(await row.innerText(),/East Town/);
      assert.equal(await p.locator('dialog iframe').count(),0);
      assert.ok(await button.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      await button.click();
      await p.locator('dialog[open]').waitFor();
      assert.match(await p.locator('dialog iframe').getAttribute('src'),/^https:\/\/www\.youtube-nocookie\.com\/embed\/testStream1\?/);
      await p.getByRole('button',{name:'Close',exact:true}).click();
      await p.locator('dialog').waitFor({state:'detached'});
      if(path==='/'){
        assert.equal(await row.locator('a').getAttribute('href'),'/matches/2?cup=demo');
        assert.equal(await p.locator('.rail .ticket').count(),2);
      }else{
        await p.getByRole('button',{name:'Results',exact:true}).click();
        await button.waitFor({state:'detached'});
      }
    }
    console.log('matchday',width,'ok');
  }
  live=false;
  await p.goto(origin+'/matches');
  await p.getByText('Pending',{exact:true}).first().waitFor();
  assert.equal(await p.locator('.air-badge').count(),0);
  assert.deepEqual(errors,[]);
} finally {await b.close();await server.close()}
