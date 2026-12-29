// Isolated worker: only synthetic fixtures and IPC. The parent owns the QA session.
import {devCollector} from './ea-windows-dev.mjs';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';
import {once} from 'node:events';

const [run,step]=process.argv.slice(2);
const [first,second]=demoGames();
const start=first.timestamp-900;
const c=devCollector(start,run);
const windows={
  crash:[first],
  recover:[second,first],
  repeat:[first,second],
  // Older fixtures are outside the collection boundary. Only the gap flag is sent.
  gap:Array.from({length:10},(_,i)=>({...first,matchId:String(31900+i),timestamp:start-3600}))
};
try{
  const result=await c.tick(new Date().toISOString(),windows[step],async(payload,missed)=>{
    const reply=once(process,'message');
    process.send({payload,missed});
    const [response]=await reply;
    if(step==='crash'&&response.added===1)process.exit(73);
    return Response.json(response);
  });
  if(!result.delivered||result.queued!==0||result.archived!==2)throw Error('Incomplete Dev queue');
}finally{
  c.close();
  process.disconnect();
}
