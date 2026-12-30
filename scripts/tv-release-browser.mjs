import assert from 'node:assert/strict';
import {chromium} from '../node_modules/.cache/swoosh-audit/node_modules/playwright-core/index.mjs';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';

const server=createServer(async(req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const asset=/^\/assets\/[\w.-]+$/.test(path);
  const types={js:'text/javascript',css:'text/css',webp:'image/webp',png:'image/png'};
  try{
    const data=await readFile(asset?'dist'+path:'dist/index.html');
    res.writeHead(200,{'Content-Type':asset?types[path.split('.').pop()]||'application/octet-stream':'text/html'});
    res.end(data);
  }catch{res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const calls=[];
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.pathname.includes('/rpc/'))return route.fulfill({json:[],headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}});
    if(url.origin!==origin)return route.abort();
    calls.push(url.pathname);
    return route.continue();
  });
  for(const width of [375,1440]){
    await page.setViewportSize({width,height:880});
    await page.goto(origin+'/tv');
    await page.getByText('ยังไม่มีวิดีโอที่เผยแพร่').waitFor();
    assert.equal(await page.locator('#videos,.tv-library,video,iframe').count(),0);
    assert.ok(await page.locator('#live').isVisible());
    await page.goto(origin+'/news');
    await page.getByText('ยังไม่มีข่าวในหมวดนี้').waitFor();
    assert.equal(await page.locator('.news-lead,.highlights').count(),0);
  }
  assert.equal(calls.some(path=>path.includes('/highlights/')||path.includes('moments-review')),false);
  assert.deepEqual(errors,[]);
  console.log('PASS empty news and TV, 375 and 1440');
}finally{await browser.close();server.close();}
