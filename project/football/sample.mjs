// Synthetic teams and games for the dev-only review page and integration tests.
const start = Date.parse('2026-12-23T14:00:00Z');
const minute = n=>new Date(start+n*60000).toISOString();
const names=['North Athletic','East City','West United','South Rangers','Union FC'];
export const fixtures=names.map((name,i)=>({
  matchId:101+i,kickOff:minute(30*i),fullTime:[[2,0],[1,1],[0,3],[3,2],[]][i],
  team:[{name:'Swoosh',_id:'swoosh',eaClubId:'671277'},{name,_id:'opponent'+i,eaClubId:String(300+i)}],
}));
export function sample(matchId,i,offset,score=fixtures[i].fullTime){
  return {matchId,timestamp:Date.parse(minute(30*i+offset))/1000,
    clubs:{671277:{score:score[0],matchType:5},[300+i]:{score:score[1],matchType:5}},
    players:{671277:[{playername:'DemoMid',pos:'midfielder',rating:'7.0'}]}};
}
export const base=[sample(1,0,3),sample(2,1,-4),sample(3,1,4),sample(4,2,5,[3,1])];
export const extra=sample(5,3,2);
export const detail=async id=>fixtures.find(ft=>ft.matchId===id);
export const observed=minute(120);
export const offline=minute(78);
