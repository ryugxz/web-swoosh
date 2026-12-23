import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDevDb } from './dev-db.mjs';

const at = minute => new Date(Date.UTC(2025, 0, 1, 0, minute)).toISOString();
const batch = (start, n = 10) => Array.from({length:n}, (_, i) => ({
  id: String(start + i), kickoff: at(start + i), game: { clubs: {} },
}));

test('EA archive on isolated PGlite', async t => {
  const db = await openDevDb('memory://');
  t.after(() => db.close());
  // The dev stub role has no privileges by default. Match hosted semantics here only.
  await db.exec('alter role service_role bypassrls; set role service_role');
  const one = async (sql, args) => (await db.query(sql, args)).rows[0];
  const ingest = async (games, minute, origin = 'windows', failed = false, rejected = 0) =>
    (await one('select public.archive_ea_games($1,$2,$3,$4,$5) as status',
      [JSON.stringify(games), rejected, origin, at(minute), failed])).status;

  await t.test('two overlapping windows, repeated file and out-of-order payload', async () => {
    const first = await ingest(batch(1), 15);
    assert.equal(first.added, 10);
    assert.equal(first.gap, false);
    const next = await ingest(batch(3), 30);
    assert.deepEqual([next.added,next.duplicates,next.archived,next.gap], [2,8,12,false]);
    const repeated = await ingest(batch(3), 31, 'json');
    assert.deepEqual([repeated.added,repeated.duplicates,repeated.archived], [0,10,12]);
    assert.ok(repeated.imported_at);
    assert.equal(repeated.new_at, next.new_at);
    assert.equal(repeated.checked_at, next.checked_at);
    const late = await ingest(batch(20), 10);
    assert.equal(late.checked_at, next.checked_at);
    assert.equal(late.last_attempt_at, next.last_attempt_at);
    assert.equal(late.archived, 22);
    assert.equal(late.gap, false);
  });

  await t.test('failed fetch, invalid-only response, empty window and gap acknowledgement', async () => {
    const failed = await ingest([], 45, 'windows', true);
    assert.equal(failed.failed, true);
    assert.equal(new Date(failed.checked_at).toISOString(), at(30));
    const manual = await ingest(batch(50,1), 46, 'json', false, 2);
    assert.equal(manual.failed, true);
    assert.equal(manual.rejected, 2);
    assert.equal(manual.new_source, 'json');
    const rejected = await ingest([], 50, 'windows', false, 1);
    assert.equal(rejected.checked_at, failed.checked_at);
    const empty = await ingest([], 60);
    assert.equal(empty.failed, false);
    assert.equal(empty.new_at, manual.new_at);
    assert.equal(new Date(empty.checked_at).toISOString(), at(60));
    const gap = await ingest(batch(40), 75);
    assert.equal(gap.gap, true);
    assert.equal((await ingest(batch(41), 90)).gap, true);
    await db.query('select public.ack_ea_gap()');
    assert.equal((await one('select gap from public.club_ea_status')).gap, false);
  });

  await t.test('invalid batches roll back and FT failures preserve last good FT timestamp', async () => {
    const counts = () => one(`select (select count(*) from public.club_games) games,
      (select count(*) from private.club_ea_runs) runs, archived from public.club_ea_status`);
    const before = await counts();
    assert.equal(before.games, before.archived);
    await assert.rejects(ingest(batch(100,11), 100), {code:'22023'});
    await assert.rejects(ingest([...batch(100,1),{id:'101'}], 100), {code:'23502'});
    assert.deepEqual(await counts(), before);
    await db.exec(`update public.club_sync set status='done', finished_at=now();
      update public.club_sync set status='failed', finished_at=now()+interval '1 hour'`);
    const ft = await one('select ft_success_at < finished_at as preserved from public.club_sync');
    assert.equal(ft.preserved, true);
    assert.deepEqual(await counts(), before);
  });

  await t.test('only service role ingests and acknowledges, only active admins can read status', async () => {
    const denied = {code:'42501'};
    await db.exec('reset role; set role anon');
    await assert.rejects(one('select * from public.club_ea_status'), denied);
    await assert.rejects(ingest([], 101), denied);
    await db.exec('reset role');
    const {id} = await one("insert into auth.users(id,email) values(gen_random_uuid(),'ea@example.invalid') returning id");
    await one("select set_config('request.jwt.claim.sub',$1,false)",[id]);
    for (const [role,status,allowed] of [['member','active',false],['admin','inactive',false],['admin','active',true]]) {
      await db.query('update public.profiles set role=$1,status=$2 where id=$3',[role,status,id]);
      await db.exec('set role authenticated');
      assert.equal(Boolean(await one('select * from public.club_ea_status')), allowed);
      await assert.rejects(one('select * from private.club_ea_runs'), denied);
      await assert.rejects(ingest([], 102), denied);
      await assert.rejects(one('select public.ack_ea_gap()'), denied);
      await assert.rejects(db.exec('update public.club_ea_status set gap=false'), denied);
      await db.exec('reset role');
    }
  });
});
