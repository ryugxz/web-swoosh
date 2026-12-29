import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {openRelease03Fixture,localSchema} from './dev-db.mjs';
import {initSeasons,executeSeasons} from './seasons-fixture.mjs';
import {initPlayerDemo,readPlayerDemo} from './player-demo.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {seedEaDemo} from './ea-link-demo.mjs';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';
import {archiveInput} from '../supabase/functions/sync-matches/sync.mjs';
import {sanitize} from './ea-collector.mjs';

test('admin JSON import derives the same private ID from raw rosters only',()=>{
  const raw=demoGames();
  const ids=(games,automatic=false)=>archiveInput({games,collectedAt:'2026-01-23'},automatic,new Date('2026-01-24'))
    .games.map(g=>g.game.clubs['671277'].players[0].identityKey);
  const expected=ids(raw.map(sanitize),true);
  assert(expected[0]&&expected[0]===expected[1]);
  assert.deepEqual(ids(raw),expected);
  assert.deepEqual(ids(raw.map(sanitize)),[undefined,undefined]);
  for(const game of raw)game.players['671277']['311000008'].identityKey='f'.repeat(64);
  assert.deepEqual(ids(raw),expected);
});

test('upgrade existing reports, pause and restore Release 03.1 without losing decisions', async t=>{
  const db=await openRelease03Fixture();
  t.after(()=>db.close());
  await initSeasons(db);
  await initPlayerDemo(db);
  await initCalendar(db);
  await seedEaDemo(db);
  const one=async sql=>(await db.query(sql)).rows[0];
  const {player}=await one("select player from football.identities where person='demo-8'");
  const profile=()=>readPlayerDemo(db,player);
  const review=input=>executeSeasons(db,{action:'eaPlayers',input});
  const counts=()=>one(`select (select count(*) from public.club_games) games,
    (select count(*) from public.club_reports) reports,(select count(*) from football.appearances) appearances`);
  await db.exec(`update football.fixtures set ft_sheet='{"entries":[{"name":"Demo Eight","role":"start","person":"demo-8"}]}'
    where tournament='ft:A' and match_id=2`);
  const original=await profile();
  const baseline=await counts();
  const upgrades=(await localSchema()).filter(s=>s.name.startsWith('20261229'));
  assert.equal(upgrades.length,2);
  for(const step of upgrades)await db.exec(step.sql);
  const auto=(await review({})).find(r=>r.automatic);
  assert.equal(auto.player,player);
  const remove={...auto,action:'remove'};
  await review(remove);
  await review({...auto,action:'confirm'});
  const active=await profile();
  assert.equal(active.games.find(g=>g.match_id===2&&g.tournament==='ft:A').goals,1);
  const {definition}=await one("select pg_get_functiondef('public.player_football_profile(uuid)'::regprocedure) definition");
  await db.exec(await readFile(new URL('./phase0312-pause.sql',import.meta.url),'utf8'));
  await db.exec("update public.club_sync set status='done' where id=1");
  await assert.rejects(review({}),{code:'42501'});
  assert.deepEqual(await profile(),original);
  assert.deepEqual(await counts(),baseline);
  assert.equal((await one('select player from football.ea_links')).player,player);
  assert.equal((await one("select tgenabled from pg_trigger where tgname='auto_players'")).tgenabled,'D');
  await db.transaction(async tx=>{
    await tx.exec(definition);
    await tx.exec(`grant execute on function public.review_ea_players(jsonb) to authenticated;
      alter table public.club_sync enable trigger auto_players;
      select football.refresh_ea_auto()`);
  });
  assert.deepEqual(await profile(),active);
  assert.equal((await review({})).find(r=>r.match===2&&r.reusable).automatic,false);
  assert.deepEqual(await counts(),baseline);
});
