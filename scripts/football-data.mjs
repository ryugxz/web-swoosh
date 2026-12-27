import {count,rated,goalConflict} from '../supabase/functions/sync-matches/profile.mjs';
export {count,rated,goalConflict};
import { clubId, hasScore } from '../src/services/fixtures.js';

export function seasonFor(game) {
  const end = /^(?:EAFC|FIFA)([0-9]{2})$/.exec(game)?.[1];
  return end ? (1999 + Number(end)) + '/' + end : null;
}

async function readFT(path) {
  const response=await fetch('https://api.ftleagues.com/api/'+path,{
    signal:AbortSignal.timeout(15000),redirect:'error'
  });
  if (!response.ok) throw Error('FT unavailable');
  return response.json();
}

// Read each calendar once. Only verified Swoosh fixtures reach the stats stage.
export async function syncFootball(db,{read=readFT,reviewFor}={}) {
  const jobs=[];
  const summary=await discover(db,read,(id,games,version)=>jobs.push(...games
    .filter(hasScore).map(game=>({id,game,version}))));
  const stats={saved:0,pending:0,failed:0};
  for (const {id,game,version} of jobs) {
    try {
      if (!/^[a-zA-Z0-9_-]+$/.test(game._id ?? '')) throw Error('Invalid lineup id');
      const lineup=await read('lineups/'+game._id);
      if (!lineup || !('home' in lineup || 'away' in lineup)) throw Error('Unexpected lineup');
      // A failed optional provider must not block a valid FT appearance.
      let selected;
      const squad=lineup[game.team[0]._id===clubId?'home':'away'];
      const hasFT=[...(squad?.xI??[]),...(squad?.sub??[])].some(p=>rated(p.rawData?.matchRating));
      if(reviewFor&&!hasFT){
        try{selected=await reviewFor(id,game);}
        catch{stats.reviewFailures=(stats.reviewFailures??0)+1;}
      }
      const result=await replaceStats(db,id,game,lineup,selected?.review,selected?.links,version);
      if(result.held)(stats.held??=[]).push({tournament:id,match:game.matchId});
      stats.saved+=result.saved;
      stats.pending+=result.pending;
    } catch {
      stats.failed++;
    }
  }
  return {...summary,stats};
}

export async function discover(db, read, onSaved=()=>{}) {
  const started = (await db.query('select clock_timestamp()::text as t')).rows[0].t;
  const catalogue = await read('tournaments');
  if (!Array.isArray(catalogue) || !catalogue.length) throw Error('FT catalogue unavailable');
  const result = { imported:0, ignored:0, failed:[], stale:0 };
  for (const item of catalogue) {
    try {
      if (!/^[a-zA-Z0-9_-]+$/.test(item?._id ?? '') || !item.fullName?.trim()) throw Error('Invalid FT tournament');
      const rows = await read('tournaments/fixtures/' + item._id);
      if (!Array.isArray(rows)) throw Error('Invalid calendar');
      const games = rows.filter(m => m.team?.some(team => team?._id === clubId));
      if (!games.length) { result.ignored++; continue; }
      const season = seasonFor(item.comp?.game);
      const id = 'ft:' + item._id;
      const changed = await db.transaction(async tx => {
        if (season) await tx.query('insert into football.seasons values ($1,$2) on conflict do nothing',
          [season,Number(season.slice(0,4))]);
        const saved = await tx.query(`insert into football.tournaments as t
          (id,title,game,ft_status,suggested,checked_at) values ($1,$2,$3,$4,$5,$6)
          on conflict(id) do update set title=excluded.title,game=excluded.game,
          ft_status=excluded.ft_status,suggested=coalesce(excluded.suggested,t.suggested),checked_at=excluded.checked_at
          where t.checked_at<=excluded.checked_at returning id`,
        [id,item.fullName.trim(),item.comp?.game ?? null,item.comp?.status ?? null,season,started]);
        if (!saved.rows.length) return false;
        const seen = new Set();
        for (const m of games) {
          const key = Number(m.matchId);
          if (!Number.isSafeInteger(key) || seen.has(key) || m.team.length!==2 ||
              !m.team.every(t=>t?._id) || (m.fullTime!=null && !hasScore(m) &&
              !(Array.isArray(m.fullTime) && m.fullTime.every(v=>v==null)))) throw Error('Invalid FT fixture');
          seen.add(key);
          const [home,away] = hasScore(m) ? m.fullTime : [null,null];
          await tx.query(`insert into football.fixtures(tournament,match_id,home,away,kickoff,home_goals,away_goals,home_name,away_name,home_logo,away_logo)
            values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict(tournament,match_id) do update set
            home_logo=excluded.home_logo,away_logo=excluded.away_logo,
            home_name=excluded.home_name,away_name=excluded.away_name,
            home=excluded.home,away=excluded.away,kickoff=excluded.kickoff,
            home_goals=excluded.home_goals,away_goals=excluded.away_goals`,
          [id,key,m.team[0]._id,m.team[1]._id,m.kickOff || null,home,away,
            ...m.team.map(t=>typeof t.name==='string'?t.name.trim().slice(0,100):null),
            ...m.team.map(t=>typeof t.logo==='string'?t.logo.trim().slice(0,255):null)]);
        }
        return true;
      });
      if (changed) {result.imported++;onSaved(id,games,started);}
      else result.stale++;
    } catch (error) {
      result.failed.push({id:item?._id,reason:error.code ?? 'unavailable'});
    }
  }
  return result;
}

const same = (a,b) => JSON.stringify(a)===JSON.stringify(b);

// Called separately after the score commits. A failed lineup must not suppress FT results.
// review comes from prepareReviews; links are per-game admin confirmations by squad index.
export async function replaceStats(db,id,m,lineup,review=null,links=[],version=null) {
  const side = m.team.findIndex(t=>t._id===clubId);
  const squad = lineup?.[side===0?'home':'away'];
  if (side<0 || !hasScore(m) || !lineup || (squad!=null && !Array.isArray(squad.xI))) throw Error('Incomplete FT snapshot');
  const entries = [...(squad?.xI ?? []).map(p=>({...p,role:'start'})),
    ...(squad?.sub ?? []).map(p=>({...p,role:rated(p.rawData?.matchRating)?'sub_on':'pending'}))];
  const held=goalConflict(squad,m.fullTime[side]);
  const ft = held || entries.some(p=>rated(p.rawData?.matchRating));
  const ids = m.team.map(t=>t._id);
  const report = review?.report;
  const ea = !ft && review?.selected && String(report?.id)===String(m.matchId) &&
    same(report.teams,ids) && same(report.score,m.fullTime) && same(report.eaScore,m.fullTime) &&
    Date.parse(report.kickoff)===Date.parse(m.kickOff) ? review.selected : null;
  if (!ft && review?.selected && !ea) throw Error('EA review mismatch');
  return db.transaction(async tx=>{
    const key=[id,m.matchId];
    if (version && !(await tx.query('select id from football.tournaments where id=$1 and checked_at=$2 for share',
      [id,version])).rows.length) throw Error('Stale import');
    const saved=(await tx.query(`select * from football.fixtures
      where tournament=$1 and match_id=$2 for update`,key)).rows[0];
    if (!saved || !same([saved.home,saved.away],ids) || !same([saved.home_goals,saved.away_goals],m.fullTime)
        || (saved.kickoff || m.kickOff) && Date.parse(saved.kickoff)!==Date.parse(m.kickOff)) throw Error('Stale fixture');
    const players=new Map();
    let pending=0;
    for (const p of entries) {
      const person=p.player?._id;
      const player=person && (await tx.query('select player from football.identities where person=$1 for share',[person])).rows[0]?.player;
      if (!player) {pending++;continue;}
      if (players.has(player)) throw Error('Duplicate identity');
      players.set(player,{person,role:p.role,pos:p.position,stats:ft&&!held?p.rawData:null});
    }
    if (ea) {
      const linked=new Set(), used=new Set();
      for (const link of links) {
        const data=report.squads[side][link.index];
        if (!data || linked.has(link.player) || used.has(link.index) || !Number.isInteger(link.index) ||
            link.game!==ea || !link.name || link.name!==data.playername ||
            !(await tx.query("select 1 from public.profiles where id=$1 and role='admin' and status='active'",[link.admin])).rows.length)
          throw Error('Unconfirmed EA player');
        linked.add(link.player);
        used.add(link.index);
        const prev=players.get(link.player);
        players.set(link.player,{...prev,admin:link.admin,role:prev?.role==='start'?'start':'played',
          stats:{...data,matchRating:data.rating,passes:data.passattempts,completed:data.passesmade,
            tackles:data.tackleattempts,won:data.tacklesmade,redCards:data.redcards}});
      }
    }
    // A score correction has already invalidated stale data in the fixture trigger.
    if(!ft && !(ea && links.length) && (!entries.length || saved.source))
      return {saved:0,pending};
    await tx.query('delete from football.appearances where tournament=$1 and match_id=$2 and played_home=$3',[...key,side===0]);
    await tx.query('update football.fixtures set source=$3,ea=$4 where tournament=$1 and match_id=$2',
      [...key,ft?'FT':ea && links.length?'EA':null,ea && links.length?ea:null]);
    for (const [player,p] of players) {
      const s=p.stats ?? {};
      await tx.query(`insert into football.appearances
        (tournament,match_id,player,person,confirmed_by,role,position,rating,goals,assists,shots,passes,completed,tackles,won,saves,red_cards,played_home)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
      [...key,player,p.person??null,p.admin??null,p.role,/^[A-Z]{1,5}$/.test(p.pos)?p.pos:null,
        rated(s.matchRating),...[s.goals,s.assists,s.shots,s.passes,s.completed,s.tackles,s.won,s.saves,s.redCards].map(count),side===0]);
    }
    return {saved:players.size,pending,...(held?{held}: {})};
  });
}
