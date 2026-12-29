import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cleanGame } from '../supabase/functions/sync-matches/logic.mjs';

const eaUrl = 'https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10';

// Keep only fields required by the server. Never archive the original payload or EA account IDs.
export function sanitize(raw) {
  try {
    if (!/^\d+$/.test(String(raw?.timestamp)) || !Number(raw.timestamp)) return null;
    const game = cleanGame(raw);
    if (!game) return null;
    const safe = { matchId: game.id, timestamp: Number(raw.timestamp), clubs: {}, players: {}, aggregate: {} };
    const scalar = obj => Object.fromEntries(Object.entries(obj).filter(([,v]) =>
      typeof v === 'number' || (typeof v === 'string' && v.length <= 128)));
    for (const [id, team] of Object.entries(game.game.clubs)) {
      if (!/^\d+$/.test(id)) return null;
      safe.clubs[id] = { score: team.score, matchType: '5' };
      safe.players[id] = team.players.map(scalar).filter(p => typeof p.playername === 'string' && p.playername.trim());
      safe.aggregate[id] = scalar(team.totals);
    }
    return safe.players['671277'].length ? safe : null;
  } catch {
    return null;
  }
}

export function openArchive(dir) {
  mkdirSync(dir, {recursive:true});
  const db = new DatabaseSync(join(dir,'archive.sqlite'));
  db.exec(`
    pragma busy_timeout=5000;
    create table if not exists games(id text primary key, kickoff integer not null, payload text not null);
    create table if not exists polls(
      seq integer primary key, at text not null, ids text, added integer, rejected integer, gap integer,
      pending integer default 1, attempts integer default 0
    );
    create index if not exists queue on polls(pending,seq);
  `);
  return db;
}

export function record(db, raw, at = new Date().toISOString(), newSince = null) {
  if(newSince!==null && (!Number.isSafeInteger(newSince)||newSince<=0))throw Error('Invalid collection boundary');
  const entries = Array.isArray(raw) && raw.length<=10 ? raw.map(sanitize) : null;
  const games = entries?.filter(Boolean) ?? [];
  const success = !!entries && (games.length>0 || entries.length===0);
  const ids = success ? [...new Set(games.map(g=>g.matchId))].sort() : null;
  const rejected = entries ? entries.length-games.length : 0;
  db.exec('begin immediate');
  try {
    // Delta delivery keeps the full window separately for local gap detection.
    const prev = newSince===null
      ? db.prepare("select ids from polls where ids is not null and ids!='[]' order by seq desc limit 1").get()
      : db.prepare('select ids from dev_window where start=?').get(newSince);
    if(newSince!==null && !prev)throw Error('Isolated archive required');
    const gap = ids?.length===10 && !!prev?.ids && !JSON.parse(prev.ids).some(id=>ids.includes(id));
    const insert = db.prepare('insert into games values(?,?,?) on conflict(id) do nothing');
    const fresh=[];
    for (const g of games) {
      if(newSince!==null && g.timestamp<newSince)continue;
      if(insert.run(g.matchId, g.timestamp, JSON.stringify(g)).changes)fresh.push(g.matchId);
    }
    const added=fresh.length;
    if(newSince!==null && ids?.length)db.prepare('update dev_window set ids=? where start=?').run(JSON.stringify(ids),newSince);
    // Coalesce unchanged unsent observations while offline. Keep the full local run history.
    const key = ids && JSON.stringify(newSince===null ? ids : fresh.sort());
    db.prepare(`update polls set pending=0 where seq=(select max(seq) from polls)
      and ids is ? and pending=1 and attempts=0 and added=0 and rejected=0 and gap=0`).run(key);
    db.prepare('insert into polls(at,ids,added,rejected,gap) values(?,?,?,?,?)')
      .run(at,key,added,rejected,Number(gap));
    db.exec('commit');
    return {success,added,rejected,gap};
  } catch (e) {
    db.exec('rollback');
    throw e;
  }
}

export async function collect(db, request=fetch, at, newSince) {
  let data;
  try {
    const res = await request(eaUrl,{redirect:'error',signal:AbortSignal.timeout(15000),headers:{Accept:'application/json'}});
    if (res.ok && Number(res.headers.get('content-length'))<=3000000) {
      const body = await res.text();
      if (Buffer.byteLength(body)<=3000000) data = JSON.parse(body);
    }
  } catch { /* Record the failure without saving response bodies or credentials. */ }
  return record(db,data,at,newSince);
}

export function status(db) {
  return db.prepare(`select
    (select count(*) from games) archived,
    (select count(*) from polls where pending=1) queued,
    (select at from polls order by seq desc limit 1) lastAttempt,
    (select at from polls where ids is not null order by seq desc limit 1) lastSuccess,
    (select at from polls where added>0 order by seq desc limit 1) lastNew,
    (select at from polls where gap=1 order by seq desc limit 1) lastGap`).get();
}

export function latest(db) {
  // Manual exports do not need the private cross-match identifier.
  return db.prepare('select payload from games order by kickoff desc,id limit 10').all()
    .map(r=>JSON.parse(r.payload,(key,value)=>key==='identityKey'?undefined:value));
}

export async function flush(db, {SWOOSH_EA_ENDPOINT: endpoint, SWOOSH_EA_TOKEN: token}, request=fetch) {
  if (!endpoint && !token) return 'local-only';
  const ref = /^https:\/\/([a-z0-9]+)\.supabase\.co\/functions\/v1\/sync-matches$/.exec(endpoint)?.[1];
  if (!ref || ['nsdzplvxseckcempxzzi','sfzosreaccefwgedrpoe'].includes(ref) || !token?.trim()) {
    throw Error('Collector configuration incomplete or invalid');
  }
  return deliverQueue(db,(body,signal)=>request(endpoint,{
    method:'POST',redirect:'error',signal,
    headers:{'Content-Type':'application/json','x-collector-token':token},body:JSON.stringify(body)
  }));
}

export async function deliverQueue(db,send){
  const game = db.prepare('select payload from games where id=?');
  const deadline = Date.now()+90000;
  for (const row of db.prepare('select seq,at,ids,rejected,gap from polls where pending=1 order by seq limit 30').all()) {
    if (Date.now()>=deadline) break;
    const payload = row.ids ? {games:JSON.parse(row.ids).map(id=>JSON.parse(game.get(id).payload))} : {failure:true};
    db.prepare('update polls set attempts=attempts+1 where seq=?').run(row.seq);
    const response=await send({...payload,collectedAt:row.at,localRejected:row.rejected},
      AbortSignal.timeout(25000),Boolean(row.gap));
    if (!response.ok) throw Error('Upload refused');
    const ack = await response.json();
    if (ack?.ea !== 'archived' || ack.error ||
        ![ack.added,ack.duplicates,ack.rejected].every(n=>Number.isSafeInteger(n) && n>=0) ||
        ack.added + ack.duplicates !== (payload.games?.length ?? 0) ||
        ack.rejected !== row.rejected) throw Error('Upload not acknowledged');
    db.prepare('update polls set pending=0 where seq=?').run(row.seq);
  }
  return 'configured';
}

async function main() {
  const action = process.argv[2];
  if (action && !['--local-only','--dev-sync','--status','--flush','--export-latest'].includes(action)) throw Error('Unknown action');
  if (!process.env.LOCALAPPDATA) throw Error('Missing user data directory');
  const db = openArchive(join(process.env.LOCALAPPDATA,'Swoosh','EA'));
  try {
    if (action==='--export-latest') return console.log(JSON.stringify(latest(db)));
    if (action==='--status') return console.log(JSON.stringify(status(db)));
    const result = action==='--flush' ? null : await collect(db);
    const upload = ['--dev-sync','--flush'].includes(action) ? await flush(db, process.env) : 'local-only';
    console.log(JSON.stringify({result,upload,...status(db)}));
    if (result && !result.success) process.exitCode=2;
    if (['--dev-sync','--flush'].includes(action) && upload==='local-only') process.exitCode=3;
  } finally {
    db.close();
  }
}

if (import.meta.main) main().catch(()=>{
  console.error('Collector failed. Check local storage and upload settings. Unacknowledged polls remain queued.');
  process.exitCode=1;
});
