import assert from 'node:assert/strict';
import test from 'node:test';
import { openDevDb } from './dev-db.mjs';
import { seasonFor, discover, replaceStats } from './football-data.mjs';
import { demoFT, demoSync } from './football-demo.mjs';

test('02.2 · Dev migration, discovery, overrides, stats and access',async t=>{
  const db=await openDevDb('memory://');
  t.after(()=>db.close());
  const rows=async sql=>(await db.query(sql)).rows;
  const run=sql=>db.exec(sql);
  const demo=demoFT();
  const totals=()=>rows(`select season,count(*)::int apps,count(rating)::int rated,
    avg(rating)::float rating,sum(goals)::int goals from public.football_player_matches group by season order by season`);
  const expected=[{season:'2025/26',apps:2,rated:1,rating:8,goals:2}];
  assert.equal(seasonFor('FIFA23'),'2022/23');
  assert.equal(seasonFor('EAFC27'),'2026/27');
  assert.equal(seasonFor('other'),null);
  assert.deepEqual(await demoSync(db,demo),{imported:3,ignored:1,failed:[],stale:0,stats:{saved:3,pending:1,failed:0}});
  assert.deepEqual(await totals(),expected);
  await demoSync(db,demo);
  assert.deepEqual(await totals(),expected);
  assert.deepEqual(await rows("select id,season,club_status from football.calendar where ft_status='ONGOING' order by id"),[
    {id:'ft:B',season:'2026/27',club_status:'all_reported'},
    {id:'ft:C',season:null,club_status:'scheduled'}]);
  const [{id:admin}]=await rows("insert into auth.users(id,email) values(gen_random_uuid(),'football@example.invalid') returning id");
  const [{player}]=await rows('select player from football.identities');
  await run('set role anon');
  await assert.rejects(totals(),{code:'42501'});
  assert.equal((await db.query('select public.player_football_profile($1) is not null ok',[player])).rows[0].ok,true);
  await assert.rejects(rows('select * from football.identities'),{code:'42501'});
  await run('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[admin]);
  const setOverride="update football.tournaments set override_season='2025/26',hidden=true where id='ft:B' returning id";
  for(const [role,status] of [['member','active'],['admin','inactive'],['admin','active']]){
    await db.query('update public.profiles set role=$1,status=$2 where id=$3',[role,status,admin]);
    await run('set role authenticated');
    const allowed=role==='admin' && status==='active';
    assert.equal((await rows(setOverride)).length,allowed?1:0);
    assert.equal((await rows('select * from football.identities')).length,allowed?1:0);
    await run('reset role');
  }
  await run(`set role authenticated;
    insert into football.tournaments (id,title,override_season) values ('manual:tel','Demo TEL','2026/27');
    insert into football.profile_defaults(season,tournament) values ('2026/27','manual:tel')`);
  await assert.rejects(run("update football.profile_defaults set tournament='ft:A'"),{code:'23503'});
  await assert.rejects(run("insert into football.tournaments(id,title) values ('ft:fake','Fake')"),{code:'42501'});
  await run('reset role');
  demo.catalogue[1].fullName='Renamed';
  await discover(db,demo.read);
  assert.deepEqual(await rows("select title,season,hidden from football.tournaments where id='ft:B'"),
    [{title:'Renamed',season:'2025/26',hidden:true}]);
  assert.equal((await rows("select * from football.audit where actor is not null")).length>=3,true);
  const game=demo.calendars.B[0];
  const review={selected:'game-1',report:{id:1,teams:game.team.map(x=>x._id),score:[0,1],eaScore:[0,1],
    kickoff:game.kickOff,squads:[[{playername:'Demo',rating:'7',goals:'0',shots:'1'}],[]]}};
  const links=[{index:0,game:'game-1',name:'Demo',player,admin}];
  await replaceStats(db,'ft:B',game,{home:null},review,links);
  assert.deepEqual(await totals(),expected);
  await run("update football.tournaments set hidden=false,override_season=null where id='ft:B'");
  assert.deepEqual(await totals(),[...expected,{season:'2026/27',apps:1,rated:1,rating:7,goals:0}]);
  await assert.rejects(run("update football.fixtures set ea='game-1',source='EA' where tournament='ft:A' and match_id=1"),{code:'23505'});
  await replaceStats(db,'ft:B',game,demo.lineups[0],review,links);
  assert.deepEqual(await rows("select source,shots from public.football_player_matches where tournament='ft:B'"),[{source:'FT',shots:null}]);
  const old={...game};
  game.fullTime=[1,1];
  await discover(db,demo.read);
  assert.deepEqual(await totals(),expected);
  await assert.rejects(replaceStats(db,'ft:B',old,demo.lineups[0]),/Stale/);
  demo.calendars.A.push(demo.calendars.A[0]);
  assert.equal((await discover(db,demo.read)).failed[0].id,'A');
  assert.deepEqual(await totals(),expected);
  await run('delete from football.identities');
  assert.deepEqual(await totals(),[]);
});
