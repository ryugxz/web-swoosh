import { clubId } from './fixtures.js';

const date = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',day:'2-digit',month:'short',year:'2-digit'});

export function playerGames(games) {
  return games.flatMap(g=>{
    const team=g.club_id===undefined?clubId:g.club_id;
    if (!team || (g.home===team)===(g.away===team) || g.home_goals==null || g.away_goals==null) return [];
    const home=g.home===team;
    const scored=home?g.home_goals:g.away_goals;
    const conceded=home?g.away_goals:g.home_goals;
    return [{...g,key:g.tournament+'/'+g.match_id,scored,conceded,
      result:scored===conceded?'D':scored>conceded?'W':'L',
      team,teamName:team===clubId?'SWOOSH FC':(home?g.home_name:g.away_name)||'—',
      teamLogo:home?g.home_logo:g.away_logo,opponentId:home?g.away:g.home,
      opponentLogo:home?g.away_logo:g.home_logo,
      opponent:(home?g.away_name:g.home_name)||'—',
      date:g.kickoff?date.format(new Date(g.kickoff)):'—',
      contributions:g.goals!=null&&g.assists!=null?g.goals+g.assists:null}];
  });
}

export function metric(rows,key) {
  const values=rows.map(r=>r[key]).filter(Number.isFinite);
  const total=values.length?values.reduce((n,v)=>n+v,0):null;
  return {total,count:values.length,average:total==null?null:(Math.round(total*100/values.length)/100).toFixed(2)};
}

export function rate(rows,made,attempts) {
  const pairs=rows.filter(r=>Number.isFinite(r[made])&&Number.isFinite(r[attempts]));
  const n=metric(pairs,made).total,d=metric(pairs,attempts).total;
  return {made:n,total:d,percent:d?Math.round(100*n/d):null,count:pairs.length};
}

export function initialSelection({seasons,competitions,defaults},games,active){
  const season=seasons.includes(defaults?.season)?defaults.season:
    seasons.includes(active)?active:
    seasons.find(s=>games.some(g=>g.season===s))||seasons[0]||'';
  const tournament=competitions.find(c=>c.season===season&&c.id===defaults?.tournament)?.id||'';
  return {season,tournament};
}
