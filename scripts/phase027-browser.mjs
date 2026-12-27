import {build} from 'vite';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import assert from 'node:assert/strict';
import process from 'node:process';

const key=process.env.VITE_DEV_ONLY_PUBLIC_KEY;
assert(key?.startsWith('sb_publishable_'),'Staging publishable key required');
const rc=process.env.SWOOSH_RC==='1';
const live=process.env.SWOOSH_STAGING_HTTP==='1';
const {output}=live?{output:[]}:await build({
  configFile:rc?undefined:false,envFile:false,publicDir:rc?'public':false,logLevel:'error',
  mode:rc?'staging':'production',
  define:rc?{
    'import.meta.env.VITE_SUPABASE_URL':'"https://sfchwssxxhxhaiccmxtk.supabase.co"',
    'import.meta.env.VITE_SUPABASE_ANON_KEY':JSON.stringify(key),
    'import.meta.env.VITE_FOOTBALL_PROFILES':'"true"',
  }:{'import.meta.env.DEV':'true','import.meta.env.VITE_DEV_ONLY_BACKEND':'"staging"',
    'import.meta.env.VITE_DEV_ONLY_PUBLIC_KEY':JSON.stringify(key)},
  build:{write:rc,minify:rc,outDir:'node_modules/.cache/swoosh-rc-staging',emptyOutDir:false}
});
if(rc&&!live){
  const code=output.filter(x=>x.type==='chunk').map(x=>x.code).join('\n');
  assert.ok(code.includes('player_football_profile')&&code.includes('review_football_ft'));
  const hosts=new Set(code.match(/https:\/\/[a-z]{20}\.supabase\.co/g));
  assert.deepEqual([...hosts],['https://sfchwssxxhxhaiccmxtk.supabase.co']);
  // Supabase SDK itself tests the bare prefix. Reject any token following it.
  assert.ok(!/sb_secret_[A-Za-z0-9_-]+|__season_demo|__dev_db|qa-keeper/.test(code),'Unexpected build marker');
}
const files=new Map(output.map(x=>['/'+x.fileName,x]));
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1280,height:850}});
  page.setDefaultTimeout(12000);
  const origin=live?(rc?'http://127.0.0.1:5182':'http://127.0.0.1:5181'):'http://127.0.0.1:5210';
  const stage='https://sfchwssxxhxhaiccmxtk.supabase.co';
  const errors=[];
  page.on('pageerror',e=>errors.push(e.name));
  page.on('response',r=>{
    if(r.url().startsWith(stage))console.log(new URL(r.url()).pathname,r.status());
  });
  // Serve only built UI files from memory. All player and profile data must come from staging.
  await page.route('**/*',route=>{
    const req=route.request();
    const {origin:host,pathname}=new URL(req.url());
    const allowed=['/rest/v1/rpc/ft_calendar','/auth/v1/token','/auth/v1/logout','/rest/v1/rpc/manage_football_seasons','/rest/v1/rpc/review_football_ft'];
    if(host===stage&&(allowed.includes(pathname)||req.method()==='GET'||pathname==='/rest/v1/rpc/player_football_profile'))return route.continue();
    if(host!==origin)return route.abort();
    if(live)return route.continue();
    const asset=files.get(req.isNavigationRequest()?'/index.html':pathname);
    if(!asset)return route.fulfill({status:404});
    const ext=asset.fileName.split('.').pop();
    return route.fulfill({contentType:({html:'text/html',js:'text/javascript',css:'text/css',png:'image/png',webp:'image/webp'})[ext]||'application/octet-stream',body:asset.code??Buffer.from(asset.source)});
  });
  const calendar=page.waitForResponse(r=>r.url()===stage+'/rest/v1/rpc/ft_calendar'&&r.request().method()==='POST');
  await page.goto(origin+'/squad');
  await page.locator('.fc-card').filter({hasText:'DemoMid'}).click();
  const rows=page.locator('.stats-scroll tbody tr');
  await rows.nth(9).waitFor();
  assert.equal((await calendar).status(),200);
  assert.equal(await rows.count(),10);
  assert.equal(await page.locator('.apps b').first().innerText(),'12');
  console.log('profile',new URL(page.url()).pathname);
  assert.equal(await page.locator('.career tbody tr').count(),2);
  await page.locator('.filters select').first().selectOption('2025/26');
  await rows.nth(2).waitFor({state:'detached'});
  assert.equal(await rows.count(),2);
  assert.equal(await page.locator('.apps').count(),0);
  assert.match(await rows.first().innerText(),/West City/);
  await page.reload();
  await rows.nth(9).waitFor();
  await page.goto(origin+'/admin');
  await page.waitForURL(url=>url.pathname!=='/admin');
  assert.equal(await page.locator('.sc-panel').count(),0);
  if(process.env.SWOOSH_QA_LOGIN){
    assert.equal(new URL(page.url()).pathname,'/login');
    await page.locator('input[type=email]').fill(process.env.SWOOSH_QA_LOGIN);
    await page.locator('input[type=password]').fill(process.env.SWOOSH_QA_PASSWORD);
    await page.locator('button[type=submit]').click();
    await page.getByRole('button',{name:'Logout'}).first().waitFor();
    try{
      await page.goto(origin+'/admin');
      const summary=page.waitForResponse(r=>r.url()===stage+'/rest/v1/rpc/manage_football_seasons'&&r.request().method()==='POST');
      await page.getByRole('button',{name:/Seasons & competitions/i}).first().click();
      await page.locator('.sc-panel fieldset').waitFor();
      assert.equal(await page.locator('.sc-panel fieldset .sc-entry').count(),3);
      const data=await (await summary).json();
      assert.equal(Number(data.summary.find(row=>row.tournament==='ft:qa27')?.appearances),12);
      assert.ok(!data.summary.some(row=>row.tournament==='ft:qa26'));
      await page.locator('.history-review').waitFor();
      if(rc)assert.match(await page.locator('.history-review small').first().innerText(),/Staging/i);
      console.log('Staging Admin opened all competitions');
      if(process.env.SWOOSH_MAPPING_TEST==='1'){
        const panel=page.locator('.history-review');
        const keeper=panel.locator('.sc-entry').filter({hasText:'qa-keeper'});
        const select=keeper.locator('select');
        await select.waitFor();
        assert.equal(await select.inputValue(),'');
        const value=await select.locator('option').filter({hasText:'DemoKeeper'}).getAttribute('value');
        await select.selectOption(value);
        await keeper.getByText('เลือกชั่วคราว').waitFor();
        await panel.getByText(/ดูผลก่อนนำเข้า/).click();
        await panel.getByText(/เพิ่ม 2 แถว/).waitFor();
        await panel.getByText('ยืนยันนำเข้าใน Staging').click();
        await panel.getByText(/นำเข้าแล้ว 2 แถว/).waitFor();
        try {
          const guest=await browser.newContext();
          try{
            const profile=async()=>guest.request.post(stage+'/rest/v1/rpc/player_football_profile',{
              headers:{apikey:key},data:{player_id:value}
            });
            const response=await profile();
            assert.equal(response.status(),200);
            const body=await response.json();
            assert.equal(body.games.length,2);
            assert.ok(body.games.every(g=>g.saves===3&&g.rating===8));
            assert.doesNotMatch(JSON.stringify(body),/qa-keeper|qa-forward|person|ft_sheet/);
            console.log('Guest sees two rated matches without FT IDs');
          }finally{await guest.close();}
        }finally{
          await panel.getByText('ย้อนกลับรอบล่าสุด').click();
          await panel.getByText('ยืนยันย้อนกลับ').click();
          await panel.getByText(/ย้อนกลับแล้ว 2 แถว/).waitFor();
        }
        await select.waitFor();
        console.log('Staging review, confirm and undo passed');
      }
    }finally{
      await page.getByRole('button',{name:'Logout'}).first().click();
      await page.getByRole('button',{name:'Logout'}).first().waitFor({state:'detached'});
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Staging squad, 10 latest, 2 historical, refresh and anonymous admin redirect passed');
}finally{await browser.close();}
