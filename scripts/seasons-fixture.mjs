import {historyCommand} from './history-import.mjs';
import { demoFT, demoSync } from './football-demo.mjs';
const admin='00000000-0000-4000-8000-000000000023';
export async function initSeasons(db) {
  const exists=await db.query('select id from auth.users where id=$1',[admin]);
  if (exists.rows.length) return;
  await demoSync(db,demoFT());
  await db.transaction(async tx=>{
    await tx.query("insert into auth.users(id,email) values($1,'demo-seasons@example.invalid')",[admin]);
    await tx.query("update public.profiles set role='admin',status='active' where id=$1",[admin]);
  });
}

export async function executeSeasons(db,command={},id=admin) {
  return db.transaction(async tx=>{
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)",[id]);
    if(command.action==='history') return historyCommand(tx,command);
    await tx.exec('set local role authenticated');
    if(command.action==='eaPlayers')return (await tx.query('select public.review_ea_players($1) as result',[command.input??{}])).rows[0].result;
    if(command.action==='progress')return (await tx.query('select public.ft_archive_progress() as result')).rows[0].result;
    return (await tx.query('select public.manage_football_seasons($1::jsonb) as result',[JSON.stringify(command)])).rows[0].result;
  });
}

