import {setTimeout as pause} from 'node:timers/promises';

export async function get(path){
  for(let attempt=0;attempt<2;attempt++){
    try{
      const r=await fetch('https://api.ftleagues.com/api/'+path,{redirect:'error',signal:AbortSignal.timeout(12000)});
      if(r.status===429) throw Error('rate limited');
      if(r.ok)return await r.json();
    } catch(e){if(e.message==='rate limited')throw e;}
    await pause(800);
  }
  return null;
}
export async function pool(items,fn){
  const queue=[...items];
  await Promise.all(Array.from({length:3},async()=>{
    while(queue.length){await fn(queue.shift());await pause(120);}
  }));
}
export const valid=id=>typeof id==='string'&&/^[\w-]+$/.test(id);
