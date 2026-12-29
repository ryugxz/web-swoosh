import test from 'node:test';
import assert from 'node:assert/strict';
import {openDevDb} from './dev-db.mjs';
import {initSeasons,executeSeasons} from './seasons-fixture.mjs';
import {initPlayerDemo,readPlayerDemo} from './player-demo.mjs';
import {initCalendar} from './calendar-demo.mjs';
import {mkdirSync,mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {demoFT} from './football-demo.mjs';
import {openArchive,record,latest,flush,status} from './ea-collector.mjs';
import {archiveInput} from '../supabase/functions/sync-matches/sync.mjs';
import {buildReview} from '../supabase/functions/sync-matches/logic.mjs';
import {demoGames} from '../supabase/functions/verify-ea-staging/demo.mjs';

test('SQLite to Dev profile preserves a renamed account without exposing it in exports or reports',async t=>{
  mkdirSync(join('node_modules','.cache'),{recursive:true});
  const local=openArchive(mkdtempSync(join('node_modules','.cache','qa311-')));
  t.after(()=>local.close());
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  await initSeasons(db);
  await initPlayerDemo(db);
  await initCalendar(db);
  await db.exec("alter role service_role bypassrls; set role service_role");
  const config={SWOOSH_EA_ENDPOINT:'https://demo.supabase.co/functions/v1/sync-matches',SWOOSH_EA_TOKEN:'synthetic'};
  const send=async (_,options)=>{
    const payload=JSON.parse(options.body);
    assert(!JSON.stringify(payload).includes('311000008'));
    const input=archiveInput(payload,true);
    assert(!archiveInput(payload,false).games[0].game.clubs['671277'].players[0].identityKey);
    const {rows:[{result}]}=await db.query('select public.archive_ea_games($1,$2,$3,$4,$5) as result',
      [JSON.stringify(input.games),input.rejected_count,input.origin,input.collected_at,input.failure]);
    return Response.json({ea:'archived',...result});
  };
  for(const raw of demoGames()){
    record(local,[raw]);
    await flush(local,config,send);
  }
  assert.equal(status(local).queued,0);
  assert(!JSON.stringify(latest(local)).includes('identityKey'));
  await db.exec('reset role');
  const {rows:games}=await db.query('select * from public.club_games order by kickoff');
  for(const ft of demoFT().calendars.A.slice(1)){
    ft.team[0].eaClubId=671277;
    ft.team[1].eaClubId=22;
    const {selected,report}=buildReview(ft,games);
    assert(report&&!JSON.stringify(report).includes('identityKey'));
    await db.query('insert into public.club_reports values ($1,$2,$3)',[ft.matchId,selected,report]);
  }
  await db.exec(`update football.appearances set role='start' where tournament='ft:A' and match_id=3;
    update football.fixtures set ft_sheet='{"entries":[{"name":"Demo Eight","role":"start","person":"demo-8"}]}'
      where tournament='ft:A' and match_id in (2,3);
    update public.club_sync set status='done' where id=1;`);
  const rows=await executeSeasons(db,{action:'eaPlayers',input:{}});
  assert.equal(rows.length,2);
  assert(rows.every(r=>r.automatic&&r.player===rows[0].player));
  assert(rows.some(r=>r.name==='Demo Renamed'));
  const profile=await readPlayerDemo(db,rows[0].player);
  assert(!JSON.stringify(profile).includes('identityKey'));
  assert.deepEqual(profile.games.filter(g=>g.tournament==='ft:A'&&g.match_id>=2)
    .map(g=>[g.match_id,g.goals,g.rating]),[[3,0,8],[2,1,7]]);
});
