import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createServer} from 'vite';
import {clubId} from '../src/services/fixtures.js';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';

const origin='http://127.0.0.1:5293';
const server=await createServer({server:{host:'127.0.0.1',port:5293,hmr:false,strictPort:true}});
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
  const fail=false, integrated=process.argv.includes('--integrated');
  let offline=false;
  const players=Array.from({length:14},(_,i)=>({id:String(i+1),name:'Demo '+i,nickname:'Demo '+i,position:i===0?'GK':'ST',shirt_number:i+1,is_active:true,status:'active',roster_group:'official'}));
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin!==origin)return route.abort();
    const path=url.pathname;
    if(path==='/__season_demo'){
      const {action,input}=req.postDataJSON();
      if(offline&&action==='news')return route.fulfill({status:503,json:{}});
      if(action==='news'&&input?.action==='list')return route.fulfill({json:[{title:'เตรียมทีมก่อนพบ North United',body:'บทความจำลองสำหรับตรวจหน้าเว็บ',id:'demo',cover:'captains'},...integrated?[{id:'more',title:'ข่าวสโมสร',cover:'keeper'},{id:'report',title:'สรุปผลการแข่งขัน',game:1,cup:'B',cover:'midfield'}]:[]]});
      if(action==='tv'&&input?.action==='list')return route.fulfill({json:[{id:'demo',title:'Highlights · North United',category:'Highlights',cup:'B',game:1,video:'demo0000001'}]});
      if(action==='eaPlayers')return fail?route.fulfill({status:503,json:{}}):route.fulfill({json:[
        {game:1,slot:1,name:'Demo',kickoff:'2026-01-01',opponent:'Northport'},
      ]});
      return route.fulfill({json:action==='progress'?{games:[],groups:{}}:action?[]:
        {defaults:{season:'2026/27'},seasons:['2026/27'],competitions:[],summary:[]}});
    }
    if(!path.startsWith('/__dev_db/'))return route.continue();
    if(path.endsWith('/rpc/ft_calendar'))return route.fulfill({json:[{
      id:'B',title:'Demo League',season:'2026/27',fixtures:[{matchId:1,kickOff:'2026-12-20T14:00:00Z',
        team:[{_id:clubId,name:'Swoosh'},{_id:'demo-away',name:'North United'}],fullTime:[0,1]},...integrated?[{matchId:2,kickOff:new Date(Date.now()+172800000).toISOString(),
        team:[{_id:'demo-away',name:'North United'},{_id:clubId,name:'Swoosh'}]}]:[]]
    }]});
    if(path.endsWith('/token'))return route.fulfill({json:{user,access_token:'demo',refresh_token:'demo',expires_in:3600,token_type:'bearer'}});
    if(path.endsWith('/logout'))return route.fulfill({status:204});
    if(req.method()==='HEAD')return route.fulfill({status:200,headers:{'content-range':'0-2/3'}});
    if(req.method()!=='GET'){errors.push('unexpected write');return route.abort();}
    const table=path.split('/').pop();
    const content={players: url.searchParams.has("id")?players[0]:players,profiles:url.searchParams.has('id')?[user]:members,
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
  const preview=process.argv.includes('--preview');
  const dir=process.argv.includes('--integrated')?'club-preview/phase13-integrated':preview?'club-preview/phase13-design':'club-preview/phase13';
  mkdirSync(dir,{recursive:true});
  const homeOnly=integrated&&process.argv.includes('--home-only');
  const resume=process.argv.includes('--admin-only');
  const data=resume?JSON.parse(readFileSync(dir+'/results.json','utf8')).filter(r=>!r.name.startsWith('Admin-')):[];
  const previous=homeOnly?JSON.parse(readFileSync(dir+'/results.json','utf8')):[];
  async function capture(name,width){
    await page.waitForTimeout(240);
    if(integrated&&name==='Home'&&await page.locator('.rail .ticket:visible').count()!==2)throw Error('แสดงคู่แข่งไม่ครบ '+width);
    if(preview){
      if(!await page.locator('style[data-design]').count()){
        const style=await page.addStyleTag({path:'project/phase13/preview.css'});
        await style.evaluate(el=>el.dataset.design='true');
      }
      await page.evaluate(()=>{
        const desk=document.querySelector('.office-content .news-desk');
        if(!desk||desk.querySelector('.draft-guide,.news-entry,form'))return;
        const note=document.createElement('p');
        note.className='draft-guide';
        note.textContent=desk.querySelector('a[href="/news"]')?'ยังไม่มีข่าว · เขียนข่าวสโมสรหรือเลือกนัดที่จบแล้วเพื่อเริ่มร่างรายงานผลการแข่งขัน':'ยังไม่มีวิดีโอ · เลือกคลิปสาธารณะที่อนุญาตให้เผยแพร่แล้ว';
        desk.append(note);
      });
    }
    const info=await page.evaluate(()=>{
      const controls=[...document.querySelectorAll('button,a,input,select')].filter(el=>el.getBoundingClientRect().width>0);
      const small=controls.filter(el=>el.getBoundingClientRect().height<32);
      return {overflow:document.documentElement.scrollWidth-innerWidth,small:small.length,examples:small.slice(0,4).map(el=>el.innerText.slice(0,22)),heading:document.querySelector('h1')?.innerText||'',failed:document.body.innerText.includes('Could not load this section.')};
    });
    data.push({name,width,...info});
    if(info.overflow||info.failed)console.log(name,width,info.overflow,info.failed);
    await page.screenshot({path:dir+'/'+name+'-'+width+'.jpg',quality:78,fullPage:true});
    if(!homeOnly)writeFileSync(dir+'/results.json',JSON.stringify(data));
  }
  const widths=[390,1280,320,768];
  if(!resume)for(const [name,path] of Object.entries({Home:'/',News:'/news',Article:'/news/demo',TV:'/tv',Squad:'/squad',Former:'/squad/former',Player:'/player/1',Matches:'/matches',Centre:'/matches/1?cup=B',...integrated?{Upcoming:'/matches/2?cup=B'}:{},Statistics:'/statistics',Login:'/login',Forgot:'/forgot-password',Missing:'/missing'})){
    if(homeOnly&&name!=='Home')continue;
    await go(path);
    await page.locator('.dock').waitFor();
    await page.waitForLoadState('networkidle');
    if(name==='Upcoming')await page.locator('.mc-clock').waitFor();
    if(name==='Home'){
      if(integrated){
        await page.locator('.lead-story').waitFor();
        await page.locator('.rail .ticket .home-score').nth(1).waitFor();
        if(await page.locator('.feed-press a[href="/news/demo"]').count())throw Error('ข่าวซ้ำ');
      }
      await page.keyboard.press('Tab');
      await page.getByRole('button',{name:'Matches',exact:true}).click();
      await page.keyboard.press('Escape');
      if(await page.locator('.drop').count())throw Error('Escape');
    }
    for(const width of widths){
      await page.setViewportSize({width,height:844});
      await capture(name,width);
    }
  }
  if(integrated&&!resume){
    offline=true;
    await go('/');
    const retry=page.locator('.feed-notice[role=alert] button');
    await retry.waitFor();
    offline=false;
    await retry.click();
    await page.locator('.lead-story').waitFor();
  }
  if(homeOnly){
    data.push(...previous.filter(r=>r.name!=='Home'));
  }else{
  await go('/login');await login();
  await page.locator('.office-links').first().waitFor();
  const nav=page.locator('#office-nav button');
  for(const width of widths){
    await page.setViewportSize({width,height:844});
    for(let i=0;i<await nav.count();i++){
      if(width<1051)await button('เมนูผู้ดูแล').click();
      const title=await nav.nth(i).textContent();
      await nav.nth(i).click();
      await page.locator('.office h1').filter({hasText:title}).waitFor();
      await capture('Admin-'+i,width);
    }
  }
  }
  if(data.length!==(integrated?104:100))throw Error('เก็บภาพไม่ครบ');
  if(homeOnly)writeFileSync(dir+'/results.json',JSON.stringify(data));
  let template=readFileSync('scripts/phase13-review.html','utf8');
  if(integrated)template=template.replace(/<section><h2>[\s\S]*?<\/section>/,'').replace('13 หน้า','14 หน้า').replace('100 ภาพ','104 ภาพ').replace('Screen <i>archive','Dev <i>review');
  writeFileSync(dir+'/index.html',template.replace('src="Admin-9-390.jpg"','src="../phase13/Admin-9-390.jpg"').replace('Screen <i>archive',preview?'Design <i>preview':'Screen <i>archive').replace('DATA_HERE',()=>JSON.stringify(data).replaceAll('<','\\u003c')));
  console.log(data.length,errors.slice(0,3));
  if(errors.length||data.some(d=>d.overflow||d.failed))throw Error('ตรวจพบข้อผิดพลาด');
}finally{await browser.close();await server.close();}
