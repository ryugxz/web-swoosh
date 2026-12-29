// Fixed synthetic matches only. The same account changes its display name.
export function demoGames(){
  return ['Demo Eight','Demo Renamed'].map((playername,i)=>({
    matchId:String(31102+i),timestamp:Date.parse('2026-01-'+(20+i*2)+'T14:00:00Z')/1000,
    clubs:{671277:{score:1-i,matchType:5},22:{score:0,matchType:5}},
    players:{671277:{311000008:{playername,goals:1-i,assists:0,rating:7+i}},
      22:{311000009:{playername:'Demo Rival',goals:0}}}
  }));
}
