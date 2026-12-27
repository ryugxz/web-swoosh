const key=p=>p.playername.trim().toLowerCase();

export function matchLineups(match, row, stats) {
  if (!row || String(match.matchId)!==String(row.ft_id) ||
      Date.parse(match.kickOff)!==Date.parse(row.kickoff) ||
      !match.team.every((t,i)=>t?._id && t._id===row.teams?.[i])) return [];
  return row.sides.map((side,i)=>{
    if (!side) return null;
    const scored=match.fullTime?.length===2 && match.fullTime.every((n,j)=>Number.isInteger(n) && n>=0 && n===side.score?.[j]);
    const primary=scored && side.starters.concat(side.subs).some(p=>p.ftStats?.rating>0);
    const ea=primary ? [] : stats?.squads?.[i] ?? [];
    const ft=[...side.starters,...side.subs];
    function enrich(p){
      const candidates=ea.filter(other=>key(other)===key(p));
      const exact=candidates.length===1 && ft.filter(other=>key(other)===key(p)).length===1
        ? candidates[0] : null;
      return {...exact,...p,...(primary ? p.ftStats : {}),number:p.number ?? exact?.number,pos:p.pos || exact?.pos};
    }
    return {...side,primary,starters:side.starters.map(enrich),subs:side.subs.map(enrich)};
  });
}

// Select a single source per side. Never add FT and EA records for the same team.
export function selectStats(lineups,ea,clubIndex) {
  if (!lineups.some(s=>s?.primary)) return ea;
  const sources=[0,1].map(i=>lineups[i]?.primary ? 'FT Leagues' : ea?.squads[i]?.length ? 'EA Clubs' : null);
  const squads=sources.map((source,i)=>{
    const side=lineups[i];
    if (source!=='FT Leagues') return ea?.squads[i] ?? [];
    return [...side.starters,...side.subs].filter(p=>p.ftStats?.rating>0);
  });
  return {sources,squads,players:squads[clubIndex] ?? [],source:sources[clubIndex],
    eaScore:sources.includes('EA Clubs') ? ea?.eaScore : null,
    totals:sources.map((s,i)=>s==='EA Clubs' ? ea?.totals?.[i] : null)};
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

export function numeric(value) {
  if (value == null || String(value).trim()==='' || !Number.isFinite(Number(value))) return null;
  return Number(value);
}

export function statPair(p,passing) {
  if (p.ftStats) {
    const count=passing ? p.passes : p.tackles;
    const percent=passing ? p.passAccuracy : p.tackleSuccessRate;
    return [count,percent==null ? null : percent+'%'].filter(v=>v!=null).join(' · ') || '—';
  }
  const [made,attempts]=passing ? [p.passesmade,p.passattempts] : [p.tacklesmade,p.tackleattempts];
  if (numeric(made)===null && numeric(attempts)===null) return '—';
  return (numeric(made) ?? '—')+'/'+(numeric(attempts) ?? '—');
}
