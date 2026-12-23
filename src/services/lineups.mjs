const key=p=>p.playername.trim().toLowerCase();

export function matchLineups(match, row, stats) {
  if (!row || String(match.matchId)!==String(row.ft_id) ||
      Date.parse(match.kickOff)!==Date.parse(row.kickoff) ||
      !match.team.every((t,i)=>t?._id && t._id===row.teams?.[i])) return [];
  return row.sides.map((side,i)=>{
    if (!side) return null;
    const ea=stats?.squads?.[i] ?? [];
    const ft=[...side.starters,...side.subs];
    function enrich(p){
      const candidates=ea.filter(other=>key(other)===key(p));
      const exact=candidates.length===1 && ft.filter(other=>key(other)===key(p)).length===1
        ? candidates[0] : null;
      return {...exact,...p,number:p.number ?? exact?.number,pos:p.pos || exact?.pos};
    }
    return {...side,starters:side.starters.map(enrich),subs:side.subs.map(enrich)};
  });
}

// EA serializes some totals as strings. Sum recorded players only when every value exists.
export function recordedTotals(stats){
  const numeric=v=>typeof v==='number' ? Number.isFinite(v) : typeof v==='string' && /^\d+$/.test(v);
  return stats.squads.map((players,i)=>{
    const values={};
    for(const key of ['shots','assists','passattempts','passesmade','tackleattempts','tacklesmade','saves','redcards']){
      const n=stats.totals?.[i]?.[key];
      if(numeric(n)) values[key]=Number(n);
      else if(players.length && players.every(p=>numeric(p[key]))) values[key]=players.reduce((s,p)=>s+Number(p[key]),0);
    }
    return values;
  });
}
