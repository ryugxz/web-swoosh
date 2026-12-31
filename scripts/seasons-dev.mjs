import { initCalendar } from './calendar-demo.mjs';
import { initNews, newsCommand } from './news-demo.mjs';
import { initFormer, formerCommand } from './former-demo.mjs';
import {studioCommands} from './replay-studio.mjs';
import { openDevDb } from './dev-db.mjs';
import { initSeasons, executeSeasons } from './seasons-fixture.mjs';
import { initPlayerDemo, readPlayerDemo } from './player-demo.mjs';
export { initSeasons, executeSeasons };
import { mkdir, open, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Dedicated synthetic database only. Never open the main dev DB or a Supabase URL.
export function installSeasons(server) {
  let instance;
  // Keep the QA server independent of a running or interrupted default preview.
  const port=server.config.server.port;
  const profile=Number.isInteger(port)&&port!==5173?'profile-'+port:'profile';
  const root=fileURLToPath(new URL('../node_modules/.cache/swoosh-seasons/'+profile+'/',import.meta.url));
  const lock=root+'session.lock';
  async function start(){
    await mkdir(root,{recursive:true});
    const handle=await open(lock,'wx');
    try {
      const db=await openDevDb(root+'db');
      try {
        await initSeasons(db);
        await initPlayerDemo(db);
        await initCalendar(db);
        await initNews(db);
        await initFormer(db);
        const {seedAutoDemo}=await import('./ea-link-demo.mjs');
        await db.transaction(seedAutoDemo);
      } catch (error) { await db.close(); throw error; }
      return db;
    } catch (error) {
      await unlink(lock);
      throw error;
    } finally {await handle.close();}
  }
  server.httpServer?.once('close',async()=>{
    if (!instance) return;
    const db=await instance.catch(()=>null);
    if(db){await db.close();await unlink(lock);}
  });
  const connect=()=>instance??=start().catch(error=>{instance=null;throw error;});
  registerSeasonRoutes(server,connect);
}

export function registerSeasonRoutes(server,connect){
  const studio=studioCommands();
  server.middlewares.use('/__dev_db/rest/v1/rpc/ft_calendar',async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    try{
      const db=await connect();
      const {rows}=await db.query('select public.ft_calendar() cups');
      res.end(JSON.stringify(rows[0].cups));
    }catch{res.statusCode=503;res.end('{}');}
  });
  server.middlewares.use('/__dev_db/rest/v1/players',async(req,res,next)=>{
    if(req.method!=='GET') return next();
    res.setHeader('Content-Type','application/json');
    try{
      const db=await connect();
      const squad=await db.transaction(async tx=>{
        await tx.exec('set local role anon');
        return (await tx.query('select * from public.players where is_active order by shirt_number')).rows;
      });
      res.end(JSON.stringify(squad));
    }catch{res.statusCode=503;res.end('{}');}
  });
  server.middlewares.use('/__season_demo',async(req,res)=>{
    res.setHeader('Content-Type','application/json');
    res.setHeader('Cache-Control','no-store');
    const host='127.0.0.1:'+req.socket.localPort;
    if(req.socket.remoteAddress!=='127.0.0.1'||req.headers.host!==host||
       req.headers.origin!=='http://'+host||req.method!=='POST'||
       req.headers['content-type']!=='application/json'||req.headers['sec-fetch-site']!=='same-origin'){
      res.statusCode=403;
      return res.end('{}');
    }
    try{
      let body='';
      req.setEncoding('utf8');
      for await(const chunk of req){
        body+=chunk;
        if(body.length>180000) throw Error('Large command');
      }
      const cmd=JSON.parse(body);
      if(cmd.action==='news-local'){
        const {localEditor}=await import('./news-local-ai.mjs');
        return res.end(JSON.stringify(await localEditor(cmd.input)));
      }
      if(body.length>2048 && !['news','tv'].includes(cmd.action))throw Error('Large command');
      const db=await connect();
      if(cmd.action==='studio'){
        if(cmd.input.op!=='media'||cmd.input.editor===true)await newsCommand(db,{action:'editor'});
        return res.end(JSON.stringify(await studio(db,cmd.input)));
      }
      if(cmd.action==='news')return res.end(JSON.stringify(await newsCommand(db,cmd.input)));
      if(cmd.action==='tv')return res.end(JSON.stringify(await newsCommand(db,cmd.input,undefined,true)));
      if(cmd.action==='former')return res.end(JSON.stringify(await formerCommand(db,cmd.input)));
      res.end(JSON.stringify(cmd.action==='profile'
        ? await readPlayerDemo(db,cmd.player)
        : await executeSeasons(db,cmd)));
    }catch(error){
      res.statusCode=400;
      res.end(JSON.stringify({code:error.code??'error'}));
    }
  });
}
