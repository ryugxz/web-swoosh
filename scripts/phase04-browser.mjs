import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import {clubId,leagueSnapshot} from '../supabase/functions/sync-matches/competitions.mjs';

const teams=['Westport','River City','East Athletic','Harbour FC','Swoosh U18','Northport FC','South United','Lakeside']
  .map((name,i)=>({_id:i===4?clubId:'demo'+i,name,abb:name.slice(0,3).toUpperCase()}));
const standings=leagueSnapshot(teams.map((club,i)=>({club,played:14,gd:14-i*4,points:35-i*3})),'COMPLETED');
const fixtures=Array.from({length:14},(_,i)=>({
  matchId:i+1,kickOff:new Date(Date.UTC(2026,0,i+1,14)).toISOString(),
  team:[teams[4],teams[i%2]],fullTime:[2,1]
}));
const league={id:'league',title:'Demo Premier League',season:'2025/26',status:'COMPLETED',fixtures,standings};
const next={...fixtures[0],matchId:71,kickOff:'2099-01-01T12:00:00Z',fullTime:[]};
const data=[league,{...league,id:'cup',title:'Demo Cup',standings:[],fixtures:[fixtures[0],next]},
  {...league,id:'current',title:'Current League',season:'2026/27',status:'ONGOING',standings:standings.map(r=>({...r,final:false})),fixtures:[next]}];

const server=await createServer({server:{host:'127.0.0.1',port:5224,strictPort:true}});
await server.listen();
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(7000);
  const url='http://127.0.0.1:5224/matches';
  await page.route('**/__season_demo',r=>r.fulfill({json:[]}));
  await page.route('**/__dev_db/rest/v1/**',r=>r.fulfill({json:r.request().url().includes('/rpc/ft_calendar')?data:[]}));
  const button=name=>page.getByRole('button',{name,exact:true});
  const rows=page.locator('.mt-open');
  const target=rows.nth(6);
  const table=page.locator('.mp-standings');
  const start=url+'?tab=results&cup=league&season=2025%2F26&venue=Home&month=January+2026';
  for(const width of [320,390,900,1051,1440,1920]){
    await page.setViewportSize({width,height:860});
    await page.goto(start);
    await rows.first().waitFor();
    assert.equal(await rows.count(),5);
    await page.locator('.mt-more button').click();
    await target.scrollIntoViewIfNeeded();
    const top=(await target.boundingBox()).y;
    await target.click();
    for(const tab of ['Scores','Lineups','Stats','Table']){
      await button(tab).click();
      assert.equal(await button(tab).getAttribute('aria-pressed'),'true');
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    assert.equal(await table.locator('tbody tr').count(),5);
    assert.deepEqual(await table.locator('thead th').allInnerTexts(),['Pos','Team','P','W','D','L','GF','GA','GD','Pts','Form','Next']);
    assert.equal(await table.locator('thead th:visible').count(),12);
    assert.deepEqual(await table.locator('tbody .league-rank').allInnerTexts(),['3','4','5','6','7']);
    const arrow=page.locator('.mp-league a svg[aria-hidden="true"]');
    assert.ok(await arrow.isVisible());
    assert.ok(!(await page.locator('.mp-league a').innerText()).includes('\u2197'));
    assert.equal(await table.locator('tr[data-own=true] td').first().innerText(),'5');
    assert.match(await page.locator('.mp-league p').innerText(),/Final/);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(width===390||width===1440)await page.locator('.mp-panel').screenshot({path:'club-preview/phase04-table-'+width+'.png'});
    if(width===390||width===900)await page.goBack();
    else await page.locator('.mc-top a').click();
    await target.waitFor();
    assert.equal(page.url(),start);
    assert.equal(await rows.count(),10);
    await page.waitForFunction(y=>Math.abs(document.querySelectorAll('.mt-open')[6].getBoundingClientRect().top-y)<4,top);
    console.log(width,'table, filters, expanded page and offset OK');
  }
  await target.click();
  await button('Table').click();
  await page.locator('.mp-league a').click();
  await page.locator('.league-table').waitFor();
  assert.equal(await page.getByLabel('Season',{exact:true}).inputValue(),'2025/26');
  assert.equal(await page.getByLabel('Competition',{exact:true}).inputValue(),'league');
  assert.equal(await page.locator('.league-table tbody tr').count(),8);
  await page.goto(url+'/1?cup=cup');
  await button('Scores').waitFor();
  await button('Table').click();
  await page.getByText('ยังไม่มีตารางคะแนนสำหรับรายการนี้').waitFor();
  await page.goto(url+'/71?cup=cup');
  await button('Scores').click();
  await page.locator('.mp-history').waitFor();
  assert.equal(await table.count(),0);
  await page.goto(url+'/71?cup=current');
  await button('Table').click();
  await table.waitFor();
  assert.match(await page.locator('.mp-league p').innerText(),/Latest/);
  assert.deepEqual(errors,[]);
  console.log('Full table, duplicate IDs, cup and scheduled fixture OK');
}finally{
  await browser.close();
  await server.close();
}
