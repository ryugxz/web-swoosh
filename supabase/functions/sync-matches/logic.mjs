import { createHash } from 'node:crypto';
const club = '671277';
const stats = ['shots','passesmade','passattempts','tacklesmade','tackleattempts','saves','assists','redcards','goals'];
const pick = (row, fields) => Object.fromEntries(fields.filter(k=>['string','number'].includes(typeof row?.[k])).map(k=>[k,row[k]]));

export function cleanGame(g) {
  if (!g || !/^\d+$/.test(String(g.timestamp)) || !Number.isFinite(new Date(Number(g.timestamp)*1000).getTime()) ||
      !['number','string'].includes(typeof g.matchId) || (typeof g.matchId==='number' && !Number.isSafeInteger(g.matchId))) return null;
  const ids = Object.keys(g.clubs ?? {});
  if (ids.length!==2 || !ids.includes(club) || !/^\d+$/.test(g.matchId) ||
      !Number.isFinite(+g.timestamp) || !g.players?.[club] ||
      ids.some(id=>!/^\d+$/.test(id) || !/^\d+$/.test(g.clubs[id]?.score) || String(g.clubs[id].matchType)!=='5')) return null;
  const clubs = {};
  for (const id of ids) {
    const roster = g.players[id] ?? {};
    const players = Object.entries(roster).map(([key,p])=>{
      const row = pick(p,[...stats,'playername','pos','rating']);
      // Array indices from old collectors are not account identifiers.
      if (id===club && !Array.isArray(roster) && /^[1-9]\d{0,24}$/.test(key)) {
        row.identityKey=createHash('sha256').update('swoosh:ea:common-gen5:'+key).digest('hex');
      }
      return row;
    }).filter(p=>typeof p.playername==='string' && p.playername.trim());
    clubs[id] = {
      score:Number(g.clubs[id].score),
      totals:pick(g.aggregate?.[id] ?? {},stats),
      players
    };
  }
  if (!clubs[club].players.length) return null;
  return {id:String(g.matchId),kickoff:new Date(g.timestamp*1000).toISOString(),game:{clubs}};
}

export function buildReview(ft,games,choice,registration={}) {
  const ids=ft.team.map(t=>String(t.eaClubId));
  const score=ft.fullTime;
  const final=Array.isArray(score) && score.length===2 && score.every(n=>Number.isInteger(n)&&n>=0);
  const kickoff=new Date(ft.kickOff).toISOString();
  const candidates=games.filter(g=>ids.every(id=>Object.hasOwn(g.game.clubs,id)))
    .map(g=>({id:g.id,kickoff:g.kickoff,score:ids.map(id=>g.game.clubs[id].score),
      delta:Math.abs(Date.parse(g.kickoff)-Date.parse(kickoff))}))
    .filter(g=>g.delta<=90*60000).sort((a,b)=>a.delta-b.delta);
  const exact=candidates.filter(g=>final && g.score.every((n,i)=>n===score[i]));
  const suggested=exact.length && exact[0].delta!==exact[1]?.delta ? exact[0].id : null;
  const selected=final && choice!=='hold' ? (choice || suggested) : null;
  const row={id:ft.matchId,fixture:{kickoff,score,names:ft.team.map(t=>t.name)},candidates,suggested,choice};
  if (!selected || !candidates.some(g=>g.id===selected)) return row;
  const {clubs}=games.find(g=>g.id===selected).game;
  const squads=ids.map((id,i)=>clubs[id].players.map(p=>{
    const details=registration[ft.team[i]._id]?.[p.playername.toLowerCase()];
    return {...pick(p,[...stats,'playername','pos','rating']),number:details?.number,photo:details?.photo};
  }));
  return {...row,selected,report:{id:ft.matchId,kickoff,score,teams:ft.team.map(t=>t._id),
    squads,eaScore:ids.map(id=>clubs[id].score),totals:ids.map(id=>clubs[id].totals)}};
}

export function resolveDuplicates(rows) {
  const seen=new Map();
  for (const row of rows.filter(r=>r.selected).sort((a,b)=>Number(!!b.choice)-Number(!!a.choice))) {
    const existing=seen.get(row.selected);
    if (!existing) { seen.set(row.selected,row); continue; }
    if (row.choice) throw Error('Game already assigned');
    if (!existing.choice) { delete existing.selected; delete existing.report; }
    delete row.selected;
    delete row.report;
  }
  return rows;
}
