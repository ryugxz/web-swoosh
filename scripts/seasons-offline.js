import scopeSchema from '../supabase/migrations/20261227120000_club_scope.sql?raw';
import accessSchema from '../supabase/migrations/20261227110000_profile_access.sql?raw';
import sideSchema from '../supabase/migrations/20261227070000_appearance_side.sql?raw';
import crestSchema from '../supabase/migrations/20261227060000_fixture_crests.sql?raw';
import { PGlite } from '@electric-sql/pglite';
import { initSeasons,executeSeasons } from './seasons-fixture.mjs';
import schema from '../supabase/migrations/20261227030000_football.sql?raw';
import adminSchema from '../supabase/migrations/20261227040000_admin_seasons.sql?raw';
import profileSchema from '../supabase/migrations/20261227050000_player_profile.sql?raw';
import { initPlayerDemo,readPlayerDemo } from './player-demo.mjs';
import { useQuery } from '@tanstack/react-query';


async function unpack(id){
  const binary=atob(document.getElementById(id).textContent);
  const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
async function prepare(){
  const db=new PGlite('idb://swoosh-seasons-demo-023-v1',{
    pgliteWasmModule:await WebAssembly.compile(await unpack('postgres')),
    initdbWasmModule:await WebAssembly.compile(await unpack('initdb')),
    fsBundle:new Blob([await unpack('bundle')])
  });
  // Mirror only the dependencies needed by the football migrations. No external auth.
  await db.waitReady;
  const existing=await db.query("select to_regclass('football.tournaments') as present");
  if(!existing.rows[0].present) await db.transaction(async tx=>{
  await tx.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users(id uuid primary key,email text);
    create table public.profiles(id uuid primary key,role text,status text);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create function public.is_admin() returns boolean language sql security definer set search_path='' as $$
      select exists (select 1 from public.profiles where id=auth.uid() and role='admin' and status='active')
    $$;
    create function auth.seed_profile() returns trigger language plpgsql as $$
      begin insert into public.profiles(id) values(new.id);return new;end $$;
    create trigger seed after insert on auth.users for each row execute function auth.seed_profile();
    create table public.players(id uuid primary key default gen_random_uuid(),nickname text,is_active boolean default true);
    insert into public.players(nickname) values('DemoMid');
  `);
  await tx.exec(schema);
  await tx.exec(adminSchema);
  });
  if (!(await db.query("select to_regprocedure('public.player_football_profile(uuid)') as profile")).rows[0].profile){
    await db.transaction(async tx=>{
      await tx.exec(profileSchema);
      await tx.exec("insert into public.players(nickname) values('DemoKeeper'),('DemoStriker')");
    });
  }
  if (!(await db.query("select 1 from information_schema.columns where table_schema='football' and table_name='fixtures' and column_name='home_logo'")).rows.length)
    await db.transaction(tx=>tx.exec(crestSchema));
  if (!(await db.query("select 1 from information_schema.columns where table_schema='football' and table_name='appearances' and column_name='played_home'")).rows.length)
    await db.transaction(tx=>tx.exec(sideSchema));
  if ((await db.query("select has_table_privilege('anon','public.football_player_matches','select') as direct")).rows[0].direct)
    await db.transaction(tx=>tx.exec(accessSchema));
  if(!(await db.query("select to_regclass('football.swoosh_appearances') as present")).rows[0].present)
    await db.transaction(tx=>tx.exec(scopeSchema));
  await initSeasons(db);
  await initPlayerDemo(db);
  await db.exec('checkpoint');
  await db.syncToFs();
  return db;
}
const ready=prepare();
ready.catch(error=>console.error(error.message));
export async function playerFootballProfile(id){
  return readPlayerDemo(await ready,id);
}
export function useSquad(){
  return useQuery({queryKey:['demo-squad'],retry:false,queryFn:async()=>{
    const db=await ready;
    const {rows}=await db.query('select id,nickname as name from public.players where is_active order by nickname');
    return rows.map(p=>({...p,roster_group:'official',...{
      DemoMid:{shirt_number:8,position:'CAM',secondary_position:'CM'},
      DemoKeeper:{shirt_number:1,position:'GK'},
      DemoStriker:{shirt_number:9,position:'ST'}
    }[p.name]}));
  }});
}
export async function manageSeasons(command={}){
  const db=await ready;
  try {
    const result=await executeSeasons(db,command);
    if(command.action && (command.action!=='history'||command.operation)){
      await db.exec('checkpoint');
      await db.syncToFs();
    }
    return result;
  } catch(error) {
    if(error.code==='23505') throw Error('มีฤดูกาลหรือรายการนี้แล้ว',{cause:error});
    if(error.code==='22023') throw Error('ตรวจสอบฤดูกาลและรายการที่เลือกอีกครั้ง',{cause:error});
    throw error;
  }
}
