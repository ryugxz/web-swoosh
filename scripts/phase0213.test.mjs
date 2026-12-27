import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openRelease01Fixture,localSchema} from './dev-db.mjs';

const read=path=>readFile(new URL(path,import.meta.url),'utf8');

test('02.13 · upgrade populated Release 01, abort cleanly and retry with anonymous access checks',async t=>{
  const names=JSON.parse(await read('./release02.json'));
  const files=(await localSchema()).filter(f=>names.includes(f.name));
  assert.equal(names.length,11);
  assert.deepEqual(files.map(f=>f.name),names);
  for(const {name,sql} of files)assert.equal(sql,await read('../supabase/migrations/'+name+'.sql'));
  const db=await openRelease01Fixture();
  t.after(()=>db.close());
  await db.exec(`
    insert into public.club_games values('qa-legacy',now(),'{}');
    insert into public.club_reports values(213,'qa-legacy','{"id":213}');
    update public.club_sync set status='done',finished_at=now() where id=1;`);
  const snapshot=async()=> (await db.query(`select
    (select jsonb_agg(g order by id) from public.club_games g) games,
    (select jsonb_agg(r order by ft_id) from public.club_reports r) reports,
    (select jsonb_agg(p order by id) from public.players p) players,
    (select jsonb_agg(h order by id) from public.club_honours h) honours`)).rows[0];
  const before=await snapshot();
  const upgrade=abort=>db.transaction(async tx=>{
    for(const file of files)await tx.exec(file.sql);
    if(abort)throw Error('Simulated stop before commit');
  });
  await assert.rejects(upgrade(true),/Simulated stop/);
  assert.deepEqual(await snapshot(),before);
  assert.deepEqual((await db.query("select to_regnamespace('football') f,to_regclass('public.club_ea_status') e,to_regclass('public.club_lineups') l")).rows,[{f:null,e:null,l:null}]);
  await upgrade(false);
  assert.deepEqual(await snapshot(),before);
  assert.equal((await db.query('select finished_at=ft_success_at ok from public.club_sync')).rows[0].ok,true);
  assert.equal(Number((await db.query('select archived from public.club_ea_status')).rows[0].archived),1);
  await db.exec(await read('./phase027-demo.sql'));
  const check=await read('./phase0213-preflight.sql');
  const setup=await read('./phase0213-staging-only.sql');
  assert.equal((await db.query(check)).rows[0].baseline,false);
  await assert.rejects(db.exec(setup),/Expected isolated/);
  await db.exec("insert into football.tournaments(id,title,game,suggested) values('ft:qa25','Demo Cup','EAFC25',null)");
  await db.exec(setup);
  const [ready]=(await db.query(check)).rows;
  assert.ok(Object.values(ready).every(value=>value===true));
  await assert.rejects(db.exec(setup),/Expected isolated/);
  await db.exec('set role anon');
  await assert.rejects(db.query('select * from public.club_registration'),{code:'42501'});
  assert.equal((await db.query('select ft_id from public.club_reports')).rows.length,1);
  assert.equal((await db.query("select jsonb_array_length(public.player_football_profile(id)->'games') n from public.players where nickname='DemoMid'")).rows[0].n,14);
  for(const sql of ["select public.review_football_ft('{}')","select public.receive_football_ft('{}')",
    'select * from football.identities','select * from public.football_player_matches'])
    await assert.rejects(db.query(sql),{code:'42501'});
});
