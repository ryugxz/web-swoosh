import {DatabaseSync} from 'node:sqlite';
import {join} from 'node:path';
import {mkdirSync} from 'node:fs';
import {collect,deliverQueue,openArchive,status} from './ea-collector.mjs';

const targets={
  staging:'https://sfchwssxxhxhaiccmxtk.supabase.co/functions/v1/collect-ea',
  production:'https://nsdzplvxseckcempxzzi.supabase.co/functions/v1/collect-ea'
};

export async function cycle({directory,target,start,token,read,send=fetch}){
  if(!Object.hasOwn(targets,target)||!Number.isSafeInteger(start)||start<1||start>Date.now()/1000||
     !/^[a-f0-9]{64}$/.test(token??'')||(target==='staging'&&typeof read!=='function'))throw Error('Invalid configuration');
  mkdirSync(directory,{recursive:true});
  const lock=new DatabaseSync(join(directory,'worker.sqlite'));
  let db;
  try{
    lock.exec('pragma busy_timeout=0; begin immediate');
    db=openArchive(directory);
    db.exec('create table if not exists dev_window(start integer primary key,ids text,target text not null)');
    const prior=db.prepare('select start,target from dev_window').get();
    if(!prior){
      if(status(db).archived||status(db).lastAttempt)throw Error('Pre-existing queue');
      db.prepare('insert into dev_window(start,target) values(?,?)').run(start,target);
    }else if(prior.start!==start||prior.target!==target)throw Error('Queue mismatch');
    const result=await collect(db,read,undefined,start);
    let http=null,reason=null;
    try{
      await deliverQueue(db,async(payload,signal,missed)=>{
        const response=await send(targets[target],{method:'POST',signal,redirect:'error',
          headers:{'Content-Type':'application/json','x-collector-token':token},
          body:JSON.stringify({...payload,missed})});
        http=response.status;
        return response;
      });
    }catch{reason='upload';}
    const state=status(db);
    return {...state,http,reason:reason??(!result.success?'source':state.queued?'backlog':null),added:result.added,rejected:result.rejected};
  }finally{
    try{db?.close();}finally{lock.close();}
  }
}

async function main(){
  const target=process.argv[2];
  const start=Number(process.env.EA_START);
  const token=process.env.EA_DEVICE;
  delete process.env.EA_DEVICE;
  if(!Object.hasOwn(targets,target))throw Error();
  const directory=join(process.env.LOCALAPPDATA,'Swoosh','EA0316',target,'queue');
  let read;
  if(target==='staging'){
    const {demoGames}=await import('../supabase/functions/verify-ea-staging/demo.mjs');
    read=async()=>Response.json(demoGames());
  }
  const result=await cycle({directory,target,start,token,read});
  console.log(JSON.stringify(result));
  if(result.reason)process.exitCode=2;
}
if(import.meta.main)main().catch(()=>{console.log('{"reason":"runtime"}');process.exitCode=1;});
