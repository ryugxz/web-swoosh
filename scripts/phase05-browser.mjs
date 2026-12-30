import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {clubId} from '../src/services/fixtures.js';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';

const origin='http://127.0.0.1:5235';
const server=await createServer({server:{host:'127.0.0.1',port:5235,strictPort:true}});
await server.listen();
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(30000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const user={id:crypto.randomUUID(),email:'office@example.invalid',display_name:'Demo',role:'admin',status:'active'};
  const members=[user,{...user,id:crypto.randomUUID(),display_name:'Reserve',status:'suspended'}];
  let fail=false;
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    const path=url.pathname;
    if(path==='/__season_demo'){
      const {action}=req.postDataJSON();
      if(action==='eaPlayers')return fail?route.fulfill({status:503,json:{}}):route.fulfill({json:[
        {game:1,slot:1,name:'Demo',kickoff:'2026-01-01',opponent:'Northport'},
      ]});
      return route.fulfill({json:action==='progress'?{games:[],groups:{}}:action?[]:
        {defaults:{season:'2026/27'},seasons:['2026/27'],competitions:[],summary:[]}});
    }
    if(!path.startsWith('/__dev_db/'))return route.continue();
    if(path.endsWith('/rpc/ft_calendar'))return route.fulfill({json:[{
      id:'B',title:'Demo League',season:'2026/27',fixtures:[{matchId:1,kickOff:'2026-12-20T14:00:00Z',
        team:[{_id:clubId,name:'Swoosh'},{_id:'demo-away',name:'North United'}],fullTime:[0,1]}]
    }]});
    if(path.endsWith('/token'))return route.fulfill({json:{user,access_token:'demo',refresh_token:'demo',expires_in:3600,token_type:'bearer'}});
    if(path.endsWith('/logout'))return route.fulfill({status:204});
    if(req.method()==='HEAD')return route.fulfill({status:200,headers:{'content-range':'0-2/3'}});
    if(req.method()!=='GET'){errors.push('unexpected write');return route.abort();}
    const table=path.split('/').pop();
    const content={profiles:url.searchParams.has('id')?[user]:members,
      club_sync:{status:'done',ft_success_at:'2026-01-01T10:00Z'},club_ea_status:[]};
    return route.fulfill({json:content[table]??[]});
  });
  const go=path=>page.goto(origin+path);
  const button=name=>page.getByRole('button',{name,exact:true});
  const login=async()=>{
    await page.getByLabel('Email',{exact:true}).fill(user.email);
    await page.getByLabel('Password',{exact:true}).fill('demo-test-only');
    await page.locator('form button[type=submit]').click();
  };
  await go('/admin?tab=users');
  await page.waitForURL(origin+'/login');
  await login();
  await page.locator('.office-links').first().waitFor();
  assert.deepEqual(await page.locator('.office-metrics strong').allTextContents(),['3','0','1']);
  fail=true;
  await page.locator('.office-content header button').click();
  await page.getByText(/โหลดรายการไม่ได้/).waitFor();
  fail=false;
  await page.locator('.office-links button').first().click();
  await page.locator('.ea-review').waitFor();
  assert(await page.locator('.office-content > header + .match-sync .ea-review').isVisible());
  await page.goBack();
  await page.locator('.office-overview').waitFor();
  const nav=page.locator('#office-nav button');
  assert.equal(await nav.count(),10);
  for(const width of [1440,390,320]){
    await page.setViewportSize({width,height:940});
    if(width<1051){
      await button('เมนูผู้ดูแล').click();
      if(width===390)await page.locator('.office aside').screenshot({path:'club-preview/office-menu.png'});
      await page.keyboard.press('Escape');
      assert.equal(await nav.first().isVisible(),false);
    }
    for(const i of [1,2,3,4,5,6,7,8,9,0]){
      if(width<1051)await button('เมนูผู้ดูแล').click();
      const title=await nav.nth(i).textContent();
      await nav.nth(i).click();
      await page.locator('.office h1').filter({hasText:title}).waitFor();
      await page.locator('.office-content>header + *').first().waitFor();
      await page.waitForFunction(()=>!document.querySelector('.office-content header button:disabled'));
      assert.equal(await page.getByText('Could not load this section.').count(),0,title);
      if(i===9){
        await button('+ เขียนข่าว').waitFor();
        await button('สร้างร่างจากผลแข่ง').click();
        await page.getByLabel('นัดที่จบแล้ว').selectOption({index:1});
        await button('สร้างพาดหัวและเนื้อหา').click();
        assert.match(await page.getByLabel('เนื้อหา').inputValue(),/0–1/);
        assert.equal(await page.getByLabel('ลิงก์เต็มเกม').count(),0);
        if(width===1440)await page.screenshot({path:'club-preview/news06-guide.png',fullPage:true});
        await button('ดูตัวอย่าง').click();
        await page.locator('article.news-read').waitFor();
        if(width===1440)await page.screenshot({path:'club-preview/news06-preview.png',fullPage:true});
        await button('ยกเลิก').click();
      }
      if(i===1){
        await button('+ Add player').click();
        await page.locator('.office form').first().waitFor();
        await button('Close form').click();
      }
      if(i===7){
        assert(await page.getByLabel('Member role Demo').isDisabled());
        assert(await page.getByLabel('Member status Demo').isDisabled());
        assert(await page.getByText('ระงับสิทธิ์',{exact:true}).isVisible());
        await page.getByLabel('Member status Reserve').selectOption('active');
        await button('Cancel').click();
        assert.equal(await page.getByLabel('Member status Reserve').inputValue(),'suspended');
        if(width===1440)await page.locator('.office').screenshot({path:'club-preview/office-access.png'});
        await page.getByLabel('Find member').fill('Reserve');
        assert.equal(await page.locator('.office-access').count(),1);
        await page.getByLabel('Find member').clear();
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+title);
    }
    if(width!==320)await page.screenshot({path:'club-preview/office-'+width+'.png',fullPage:true});
    console.log(width,'ten menus and forms OK');
  }
  await page.setViewportSize({width:1440,height:900});
  await go('/admin?tab=users');
  await page.getByLabel('Find member').waitFor();
  await button('Logout').click();
  await page.locator('.office').waitFor({state:'detached'});
  await go('/admin?tab=users');
  await page.waitForURL(origin+'/login');
  for(const [role,status] of [['admin','suspended'],['admin','inactive'],['member','active']]){
    Object.assign(user,{role,status});
    await login();
    await page.getByText(/เข้าสู่ระบบไม่ได้/).waitFor();
    assert.equal(await page.locator('.office').count(),0);
    await go('/login');
  }
  assert.deepEqual(errors,[]);
  console.log('deep link and logout OK');
}finally{await browser.close();await server.close();}
