import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { openArchive, collect, record, latest, flush, status } from './ea-collector.mjs';
import { archiveInput } from '../supabase/functions/sync-matches/sync.mjs';
import { openDevDb } from './dev-db.mjs';

const game = id => ({
  matchId: String(id), timestamp: 1800000000+id,
  clubs: {671277:{score:2,matchType:5},22:{score:1,matchType:5}},
  players: {671277:{privateID:{playername:'Demo',privateField:'private',rating:8}}},
  aggregate: {671277:{goals:2,privateField:'private'}},
});
const ten = n => Array.from({length:10},(_,i)=>game(n+i));

test('lost response after database commit retries safely from SQLite to Dev SQL',async t=>{
  const db=archive(t);
  const dev=await openDevDb('memory://');
  t.after(()=>dev.close());
  await dev.exec('alter role service_role bypassrls; set role service_role');
  record(db,ten(1),'2025-12-01T10:00:00Z');
  record(db,ten(3),'2025-12-01T10:15:00Z');
  let lost=true;
  const send=async (_,options)=>{
    const input=archiveInput(JSON.parse(options.body),true);
    const {rows:[{result}]}=await dev.query('select public.archive_ea_games($1,$2,$3,$4,$5) as result',
      [JSON.stringify(input.games),input.rejected_count,input.origin,input.collected_at,input.failure]);
    if(lost){lost=false;throw Error('Disconnected');}
    return Response.json({ea:'archived',...result});
  };
  await assert.rejects(flush(db,config,send),/Disconnected/);
  assert.equal(status(db).queued,2);
  await flush(db,config,send);
  assert.equal(status(db).queued,0);
  assert.equal((await dev.query('select count(*)::int as n from public.club_games')).rows[0].n,12);
});
const config = { SWOOSH_EA_ENDPOINT: 'https://demo.supabase.co/functions/v1/sync-matches', SWOOSH_EA_TOKEN:'local-test-only' };
function archive(t) {
  const path=mkdtempSync(join(tmpdir(),'swoosh-fixtures-'));
  const db=openArchive(path);
  t.after(()=>db.close());
  return db;
}

test('Windows collector requests ten friendlies, keeps only sanitised unique games across restarts',async t=>{
  const path = mkdtempSync(join(tmpdir(),'swoosh-fixtures-'));
  const first = openArchive(path);
  try {
    const r = await collect(first, async (url,options)=>{
      const q = new URL(url).searchParams;
      assert.equal(q.get('clubIds'),'671277');
      assert.equal(q.get('maxResultCount'),'10');
      assert.equal(q.get('matchType'),'friendlyMatch');
      assert.equal(options.redirect,'error');
      return Response.json(ten(1));
    });
    assert.equal(r.added,10);
    assert.equal(r.gap,false);
  } finally {first.close()}
  const db=openArchive(path);
  t.after(()=>db.close());
  assert.equal(record(db,ten(3)).added,2);
  assert.equal(record(db,ten(3)).added,0);
  assert.equal(status(db).archived,12);
  assert.equal(latest(db).length,10);
  assert.ok(!JSON.stringify(latest(db)).includes('private'));
  assert.equal(record(db,ten(20)).gap,true);
});

test('bad EA responses and unsuitable games do not advance the last success',async t=>{
  const db=archive(t);
  const at='2026-12-10T00:00:00.000Z';
  record(db,[game(1)],at);
  const league=game(2); league.clubs[22].matchType=1;
  const foreign=game(3); delete foreign.clubs[671277];
  for (const raw of [[league,foreign,null], [{}], {...game(1)}, [...ten(2),game(20)]]) {
    assert.equal(record(db,raw).success,false);
  }
  assert.equal((await collect(db,async()=>new Response('',{status:403}))).success,false);
  assert.equal(status(db).lastSuccess,at);
  assert.equal(status(db).lastNew,at);
  assert.equal(status(db).archived,1);
});

test('offline queue is chronological and resumes on next run after failures',async t=>{
  const db=archive(t);
  const poll = n => '2026-12-10T00:0'+n+':00.000Z';
  record(db,[game(1),{}],poll(1));
  record(db,[{},{}],poll(2));
  record(db,[],poll(3));
  assert.equal(await flush(db,{}),'local-only');
  await assert.rejects(flush(db,{...config,SWOOSH_EA_ENDPOINT:'https://example.invalid'}), /invalid/);
  await assert.rejects(flush(db,config,async()=>new Response('',{status:503})),/refused/);
  assert.equal(status(db).queued,3);
  const sent=[];
  await flush(db,config,async(url,opts)=>{
    assert.equal(url,config.SWOOSH_EA_ENDPOINT);
    assert.equal(opts.headers['x-collector-token'],config.SWOOSH_EA_TOKEN);
    assert.equal(opts.redirect,'error');
    assert.ok(!opts.body.includes('private'));
    sent.push(JSON.parse(opts.body));
    const batch=sent.at(-1);
    return Response.json({ea:'archived',added:batch.games?.length ?? 0,duplicates:0,rejected:batch.localRejected});
  });
  assert.deepEqual(sent.map(p=>p.collectedAt),[poll(1),poll(2),poll(3)]);
  assert.equal(sent[0].localRejected,1);
  assert.deepEqual(sent[1],{failure:true,collectedAt:poll(2),localRejected:2});
  assert.deepEqual(sent[2].games,[]);
  assert.equal(status(db).queued,0);
});

test('production, ambiguous replies and partial acceptance leave the queue untouched',async t=>{
  const db=archive(t);
  record(db,ten(1));
  for (const ref of ['nsdzplvxseckcempxzzi','sfzosreaccefwgedrpoe']) {
    await assert.rejects(flush(db,{...config,SWOOSH_EA_ENDPOINT:config.SWOOSH_EA_ENDPOINT.replace('demo',ref)},()=>assert.fail()),/invalid/);
  }
  for (const ack of [{},{ok:true},{ea:'archived',added:9,duplicates:0,rejected:1}]) {
    await assert.rejects(flush(db,config,async()=>Response.json(ack)),/acknowledged/);
    assert.equal(status(db).queued,1);
  }
});
