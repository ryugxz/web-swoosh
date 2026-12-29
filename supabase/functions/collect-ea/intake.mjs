import {archiveInput} from '../sync-matches/sync.mjs';

export function intake(body,start,now=new Date()){
  if(!body||!Number.isSafeInteger(start)||start<=0||
     Object.keys(body).some(k=>!['collectedAt','games','failure','localRejected','missed'].includes(k))||
     typeof body.missed!=='boolean'||(body.failure===true?body.games!==undefined:!Array.isArray(body.games)))throw Error('Invalid envelope');
  const input=archiveInput(body,true,now);
  if(Date.parse(input.collected_at)<start*1000||input.games.length!==(body.games?.length??0)||
    input.games.some(g=>Date.parse(g.kickoff)<start*1000||Date.parse(g.kickoff)>now.getTime()+60000)||
    new Set(input.games.map(g=>g.id)).size!==input.games.length)throw Error('Invalid window');
  return input;
}
