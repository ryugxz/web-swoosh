import { readFile, open, unlink } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { citext } from '@electric-sql/pglite/contrib/citext';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

// Embedded PostgreSQL only. Never read project URLs, Supabase tokens or production dumps.
const directory = fileURLToPath(new URL('../.dev-db/', import.meta.url));
const stubs = `
  create role anon;
  create role authenticated;
  create role supabase_auth_admin;
  create role service_role;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema auth to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean);
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(text) returns text[] language sql immutable as $$
    select trim_array(string_to_array($1, '/'), 1)
  $$;
`;

const fixtures = `
  insert into public.players (first_name,last_name,nickname,shirt_number,position) values
    ('Demo','Keeper','DemoKeeper',1,'GK'),
    ('Demo','Mid','DemoMid',8,'CAM'),
    ('Demo','Striker','DemoStriker',9,'ST');
  grant select on public.players, public.player_stats to anon, authenticated;
`;

async function migration(name) {
  return readFile(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), 'utf8');
}

// Only the data model and publishing RPC are relevant locally. Do not run any
// Vault, scheduling, HTTP or token commands from the hosted match migrations.
function matchData(sql) {
  const tables = sql.indexOf('create table public.club_games');
  const scheduler = sql.indexOf('-- A service-only token');
  const publish = sql.indexOf('create function public.publish_club_reports');
  if (!(tables >= 0 && tables < scheduler && scheduler < publish)) {
    throw new Error('Review the local match_feed allowlist before bootstrapping.');
  }
  return sql.slice(tables, scheduler) + sql.slice(publish);
}

const steps = [
  ['local-stubs', () => stubs],
  ['20260722_v2_schema_and_policies'],
  ['20261221171027_roster_and_profile_access'],
  ['20261221175227_firebase_roster_import'],
  ['20261222210000_temporary_admin_login_gate'],
  ['20261223020000_match_feed', async name => matchData(await migration(name))],
  ['20261223025829_club_honours'],
  ['20261223110000_ea_archive'],
  ['20261223165500_match_lineups'],
  ['20261227030000_football'],
  ['20261227040000_admin_seasons'],
  ['20261227050000_player_profile'],
  ['20261227060000_fixture_crests'],
  ['20261227070000_appearance_side'],
  ['20261227110000_profile_access'],
  ['20261227120000_club_scope'],
  ['20261227133921_football_ingest'],
  ['20261228015040_competition_calendar'],
  ['20261228120000_ft_archive_queue'],
  ['20261229050000_unified_stats'],
  ['20261229060000_auto_players'],
  ['20261230030000_club_news'],
  ['20261230040000_news_media'],
  ['20261230140000_club_tv'],
  ['20261230143000_tv_segments'],
  ['20261230210000_former_players'],
  // Local sync needs the roster lookup even when no shirts have been registered.
  ['20261227010000_local_registration', () => `
    create table public.club_registration (tournament text primary key, roster jsonb not null);
    alter table public.club_registration enable row level security;
    revoke all on public.club_registration from public,anon,authenticated;
    grant select on public.club_registration to service_role;
  `],
  ['local-players', () => fixtures],
];

export async function localSchema() {
  const files=[];
  for (const [name,load=migration] of steps) {
    if (name==='local-stubs') continue;
    const sql=await load(name);
    if (/\b(?:pg_cron|pg_net|club_scheduler|queue_club_sync)\b|\b(?:cron|net|vault)\s*\.|https?:\/\//i.test(sql)) {
      throw Error('Hosted SQL in '+name);
    }
    files.push({name,sql});
  }
  return files;
}

async function bootstrap(db,selected=steps) {
  await db.transaction(async tx => {
    await tx.exec(`create schema if not exists dev_local;
      create table if not exists dev_local.applied (name text primary key);`);
    const { rows } = await tx.query('select name from dev_local.applied');
    const applied = new Set(rows.map(row => row.name));
    for (const [name, load = migration] of selected) {
      if (applied.has(name)) continue;
      const sql = await load(name);
      if (/\b(?:pg_cron|pg_net|club_scheduler|queue_club_sync)\b|\b(?:cron|net|vault)\s*\./i.test(sql)) {
        throw new Error(`Hosted-only SQL in ${name}`);
      }
      await tx.exec(sql);
      await tx.query('insert into dev_local.applied(name) values ($1)', [name]);
    }
  });
}

// Rehearse Release 03.1 with reports already present before both migrations.
export async function openRelease03Fixture() {
  const db=new PGlite('memory://',{extensions:{citext,pgcrypto}});
  const end=steps.findIndex(([name])=>name==='20261228120000_ft_archive_queue');
  if(end<0)throw Error('Review baseline');
  try{
    await bootstrap(db,[...steps.slice(0,end+1),...steps.filter(([name])=>
      name==='20261227010000_local_registration'||name==='local-players')]);
    return db;
  }catch(error){await db.close();throw error;}
}

// Isolated Release 01 model for upgrade tests. Never accept a database URL.
export async function openRelease01Fixture() {
  const db=new PGlite('memory://',{extensions:{citext,pgcrypto}});
  const end=steps.findIndex(([name])=>name==='20261223025829_club_honours');
  if(end<0)throw Error('Review baseline');
  try{
    await bootstrap(db,steps.slice(0,end+1));
    await db.exec(fixtures);
    return db;
  }catch(error){await db.close();throw error;}
}

export async function openDevDb(location = directory) {
  const db = new PGlite(location, { extensions: { citext, pgcrypto } });
  try {
    await bootstrap(db);
    return db;
  } catch (error) {
    await db.close();
    throw error;
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const lock = directory.slice(0,-1) + '.lock.local';
  const handle = await open(lock,'wx');
  try { await run(); } finally {
    await handle.close();
    await unlink(lock);
  }
}

// Exercise local policies only. Roll back the identity and title even if a check fails.
async function checkHonours(db) {
  await db.exec('begin');
  try {
    const { rows: [{ id }] } = await db.query(
      "insert into auth.users(id,email) values(gen_random_uuid(),'phase00@example.invalid') returning id"
    );
    const insert = "insert into public.club_honours(name,edition,type) values ('Phase 00 test','QA','cup') returning id";
    const expectRejected = async (code) => {
      await db.exec('savepoint policy_check');
      await assert.rejects(db.query(insert), { code });
      await db.exec('rollback to policy_check');
    };
    await db.exec('set local role anon');
    await db.query('select id from public.club_honours');
    await expectRejected('42501');
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
    for (const [role, status] of [['member','active'],['admin','inactive'],['admin','active']]) {
      await db.query('update public.profiles set role=$1,status=$2 where id=$3', [role,status,id]);
      await db.exec('set local role authenticated');
      if (role === 'admin' && status === 'active') {
        const { rows: [title] } = await db.query(insert);
        await expectRejected('23505');
        assert.equal((await db.query("update public.club_honours set type='league' where id=$1 returning type", [title.id])).rows[0].type, 'league');
        assert.equal((await db.query('delete from public.club_honours where id=$1 returning id',[title.id])).rows.length,1);
      } else {
        await expectRejected('42501');
      }
      await db.exec('reset role');
    }
  } finally {
    await db.exec('rollback');
  }
  console.log('Local honours policies OK: anon, member, inactive admin, active admin and duplicates');
}

async function run() {
  const db = await openDevDb();
  try {
    if (process.argv.includes('--snapshot')) {
      await db.exec('set role anon');
      const rows = async sql => (await db.query(sql)).rows;
      console.log(JSON.stringify({
        players: await rows('select * from public.players where is_active order by shirt_number'),
        club_reports: await rows('select ft_id,report from public.club_reports'),
        club_lineups: await rows('select ft_id,kickoff,teams,sides from public.club_lineups'),
        club_honours: await rows('select id,name,edition,type from public.club_honours order by created_at desc'),
      }));
      return;
    }
    const check = async () => (await db.query(`
      select (select count(*) from public.players) as players,
             (select count(*) from public.player_stats) as player_stats,
             (select count(*) from public.club_honours) as honours,
             (select count(*) from public.club_reports) as reports,
             (select count(*) from dev_local.applied) as steps
    `)).rows[0];
    const before = await check();
    await bootstrap(db);
    await checkHonours(db);
    const after = await check();
    if (JSON.stringify(before) !== JSON.stringify(after)) throw new Error('Repeated setup changed local data');
    console.log('Local PGlite (.dev-db), repeat setup OK', after);
  } finally {
    await db.close();
  }
}
