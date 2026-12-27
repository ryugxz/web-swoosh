import test from 'node:test';
import assert from 'node:assert/strict';
import {archiveInput,prepareReviews} from '../supabase/functions/sync-matches/sync.mjs';
import {base, fixtures, detail, extra} from '../project/football/sample.mjs';
import {openDevDb} from './dev-db.mjs';
import {sanitize} from './ea-collector.mjs';

const time='2024-01-01T00:00:00Z';
const input=archiveInput({games:base.map(sanitize),collectedAt:time},true);
test('local sync can read an empty registration roster without hosted scheduling', async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  const {rows}=await db.query("select roster from public.club_registration where tournament=$1",['demo']);
  assert.deepEqual(rows,[]);
  const access=await db.query(`select relrowsecurity as rls,
    has_table_privilege('service_role',oid,'SELECT') as reader,
    has_table_privilege('authenticated',oid,'SELECT') as member
    from pg_class where oid='public.club_registration'::regclass`);
  assert.deepEqual(access.rows,[{rls:true,reader:true,member:false}]);
});
test('collector and manual input validation',()=>{
  assert.equal(input.games.length,4);
  assert.equal(archiveInput({games:[null,{},extra],localRejected:2,collectedAt:time},true).rejected_count,4);
  assert.throws(()=>archiveInput({games:Array(11).fill(extra)},false));
  assert.throws(()=>archiveInput({games:[],localRejected:11,collectedAt:time},true));
  assert.equal(archiveInput({games:[{...extra,clubs:{}}],collectedAt:time},true).failure,true);
  assert.equal(archiveInput({games:[] ,collectedAt:time},true).failure,false);
});

test('all FT fixtures are visible, failed lookup can retry, invalid overrides are held', async ()=>{
  const params={fixtures,games:input.games,detail};
  const rows=await prepareReviews(params);
  assert.equal(rows.length,5);
  assert.deepEqual(rows.map(r=>r.selected),['1',undefined,undefined,undefined,undefined]);
  assert.equal(rows[1].candidates.length,2);
  const failed=await prepareReviews({...params,detail:async()=>{throw Error('offline')}});
  assert.equal(failed[0].fixture.issue,'detail');
  const manual=await prepareReviews({...params,edit:{ft_id:103,choice:'4'}});
  assert.deepEqual(manual[2].report.score,[0,3]);
  const changed=await prepareReviews({...params,fixtures:[{...fixtures[2],fullTime:[1,0]}],
    old:[{...manual[2],ft_id:103}]});
  assert.equal(changed[0].choice,'hold');
  assert.equal(changed[0].report,undefined);
});

test('collector to archive and FT publication: failure preserves games, FT correction hides old report',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  // FT can publish scores before any EA games have been collected.
  const ftOnly=await prepareReviews({fixtures,games:[],detail});
  await db.exec("update club_sync set started_at=now(), status='running'");
  await db.query("select publish_club_reports($1,started_at,'{}') from club_sync",[JSON.stringify(ftOnly)]);
  const reviews=(await db.query('select ft_id, fixture from club_review order by ft_id')).rows;
  assert.equal(reviews.length,fixtures.length);
  for (const [index,row] of reviews.entries()) {
    assert.equal(Number(row.ft_id),fixtures[index].matchId);
    assert.deepEqual(row.fixture.score,fixtures[index].fullTime);
  }
  assert.equal((await db.query('select * from club_reports')).rows.length,0);
  await db.query('select archive_ea_games($1,0,$2,$3,false)',[JSON.stringify(input.games),input.origin,time]);
  await db.exec("update club_sync set status='failed'");
  const games=(await db.query('select * from club_games')).rows;
  assert.equal(games.length,4);
  for(const corrected of [false,true]){
    const ft=corrected?[{...fixtures[0],fullTime:[0,3]},...fixtures.slice(1)]:fixtures;
    const old=(await db.query('select * from club_review')).rows;
    const batch=await prepareReviews({fixtures:ft,old,games,detail});
    await db.exec("update club_sync set started_at=now(), status='running'");
    await db.query("select publish_club_reports($1,started_at,'{}') from club_sync",[JSON.stringify(batch)]);
    assert.equal((await db.query('select * from club_review')).rows.length,5);
    assert.equal((await db.query('select * from club_reports')).rows.length,corrected?0:1);
  }
});
