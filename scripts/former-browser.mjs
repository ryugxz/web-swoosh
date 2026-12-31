import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import {openDevDb} from './dev-db.mjs';
import {initSeasons,registerSeasonRoutes} from './seasons-dev.mjs';
import {initFormer} from './former-demo.mjs';

const db=await openDevDb('memory://');
await initSeasons(db);
await initFormer(db);
const origin='http://127.0.0.1:5280';
const server=await createServer({cacheDir:'node_modules/.cache/former09-qa',server:{host:'127.0.0.1',port:5280,strictPort:true},
  plugins:[{name:'former-fixtures',enforce:'pre',configureServer(s){registerSeasonRoutes(s,()=>db);}}]});
await server.listen();
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  page.setDefaultTimeout(10000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const go=path=>page.goto(origin+path);
  const click=name=>page.getByRole('button',{name,exact:true}).click();
  const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const select=page.locator('.former-editor select');
  const choose=async name=>{
    const opt=select.locator('option').filter({hasText:name}).first();
    await select.selectOption(await opt.getAttribute('value'));
  };
  for(const width of [1280,768,390,320]){
    await page.setViewportSize({width,height:900});
    await go('/squad');
    await page.getByRole('link',{name:'Former Players'}).click();
    await page.locator('summary').filter({hasText:'Orion'}).click();
    await page.locator('.former-row[open]').getByText('Demo Cup').waitFor();
    await fit();
    await page.screenshot({path:'club-preview/former-'+width+'.png',fullPage:true});
    const search=page.getByRole('searchbox');
    await search.fill('saBLE');
    assert.equal(await page.locator('.former-row').count(),1);
    await page.locator('.former-row summary').click();
    assert.deepEqual(await page.locator('.former-row dd').allTextContents(),['64','0','—','—']);
    await page.getByLabel('Position',{exact:true}).selectOption('MID');
    await click('Clear filters');
    assert.equal(await page.locator('.former-row').count(),4);
    await go('/demo/former-desk');
    await choose('Nova');
    await fit();
    await page.screenshot({path:'club-preview/former-desk-'+width+'.png',fullPage:true});
    console.log(width,'OK');
  }
  await page.locator('input[name=apps]').fill('7');
  await click('บันทึกร่าง');
  await page.getByText('บันทึกร่างแล้ว',{exact:true}).waitFor();
  await choose('Nova');
  assert.equal(await page.inputValue('input[name=apps]'),'7');
  await click('เผยแพร่');
  await page.getByText('กรุณายืนยันข้อมูลก่อนเผยแพร่').waitFor();
  await page.locator('input[name=confirmed]').check();
  await click('เผยแพร่');
  await page.locator('.former-editor [role=status]').filter({hasText:'เผยแพร่แล้ว'}).waitFor();
  await go('/squad/former');
  await page.getByText('Nova',{exact:true}).waitFor();
  await go('/demo/former-desk');
  await choose('Nova');
  await click('ถอนการเผยแพร่');
  await page.getByText('ถอนการเผยแพร่แล้ว',{exact:true}).waitFor();
  await go('/squad/former');
  await page.getByText('Orion',{exact:true}).waitFor();
  assert.equal(await page.locator('.former-row').count(),4);
  assert.deepEqual(errors,[]);
  console.log('Search, positions, records, draft, confirm, publish, withdraw OK');
}finally{await browser.close();await server.close();await db.close();}
