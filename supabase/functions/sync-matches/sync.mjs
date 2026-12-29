import { buildReview, cleanGame, resolveDuplicates } from './logic.mjs';

// Both the upload route and the local test harness use the same input boundary.
export function archiveInput(input, automatic, now = new Date()) {
  const failure = automatic && input.failure === true;
  const at = automatic ? new Date(input.collectedAt) : now;
  if (automatic && (typeof input.collectedAt !== 'string' || !Number.isFinite(at.getTime()) || at.getTime()>now.getTime()+60000)) {
    throw Error('Invalid collection time');
  }
  const raw = failure ? [] : input.games;
  const dropped=automatic ? input.localRejected ?? 0 : 0;
  if (!Number.isInteger(dropped) || dropped<0 || !Array.isArray(raw) || raw.length+dropped>10 || (!automatic && !raw.length)) throw Error('Invalid batch');
  const games = raw.map(inputGame=>{
    const game=cleanGame(inputGame);
    const rows=inputGame?.players?.['671277'];
    if (game && automatic && Array.isArray(rows) && rows.length===game.game.clubs['671277'].players.length) {
      rows.forEach((row,i)=>{
        if (typeof row.identityKey==='string' && /^[a-f0-9]{64}$/.test(row.identityKey))
          game.game.clubs['671277'].players[i].identityKey=row.identityKey;
      });
    }
    return game;
  }).filter(Boolean);
  const invalid = raw.length>0 && games.length===0;
  return { games, rejected_count:dropped+raw.length-games.length, origin:automatic?'windows':'json',
    collected_at:at.toISOString(), failure:failure || (automatic && invalid) };
}

export async function prepareReviews({fixtures,games,old=[],edit={},registration={},rosters=new Map(),detail}) {
  const priorById=new Map(old.map(row=>[String(row.ft_id),row]));
  const batch=[];
  let changed=false;
  for (const ft of fixtures) {
    const prior=priorById.get(String(ft.matchId));
    const editing=edit.ft_id!=null && String(edit.ft_id)===String(ft.matchId);
    const start=Date.parse(ft.kickOff);
    const relevant=games.filter(g=>Math.abs(Date.parse(g.kickoff)-start)<=5400000);
    const teams=ft.team.map(t=>t?._id);
    const sameTeams=prior?.fixture?.ids?.length===2 && teams.every((id,i)=>id && id===prior.fixture.ids[i].club);
    let ids=sameTeams ? prior.fixture.ids : null;
    let choice=prior?.choice ?? null;
    // A manual score override does not transfer to changed opponents, kick-off or result.
    if (choice && choice!=='hold' && (!sameTeams || Date.parse(prior.fixture.kickoff)!==start ||
        JSON.stringify(prior.fixture.score)!==JSON.stringify(ft.fullTime))) choice='hold';
    if (editing) choice=edit.choice || null;
    if (relevant.length && !ids) {
      try {
        const data=await detail(ft.matchId);
        if (data.team.length===2 && data.team.every((t,i)=>t?.eaClubId && t._id===teams[i])) {
          ids=data.team.map(t=>({club:t._id,ea:t.eaClubId}));
        }
      } catch { /* Keep the fixture visible and retry details on the next run. */ }
    }
    let row;
    if (ids && Number.isFinite(start)) {
      const team=ft.team.map((t,i)=>({...t,eaClubId:ids[i].ea}));
      row=buildReview({...ft,team},relevant,choice,rosters.get(ft.cupId)??registration);
      row.fixture.ids=ids;
    } else {
      row={id:ft.matchId, fixture:{kickoff:ft.kickOff || null,score:ft.fullTime,names:ft.team.map(t=>t?.name || 'TBC'),
        issue:relevant.length?'detail':null}, choice, candidates:[]};
    }
    if (editing) {
      if (choice && choice!=='hold' && !row.selected) throw Error('Invalid selection');
      changed=true;
    }
    batch.push(row);
  }
  if (edit.ft_id!=null && !changed) throw Error('Fixture missing');
  return resolveDuplicates(batch);
}
