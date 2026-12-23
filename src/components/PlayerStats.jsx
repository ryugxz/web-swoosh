import { useState } from 'react';
import { useSquad } from '../hooks/queries/usePlayerQueries';
import { ordered } from '../services/matchStats';
import PlayerPortrait from './ui/PlayerPortrait';
import '../styles/player-stats.css';

const columns = ['Player','Position','Rating','Goals','Assists','Shots','Passes','Tackles','Saves'];
const sortOptions = { pos:'By position', rating:'Highest rating', goals:'Most goals', assists:'Most assists' };

function numeric(value) {
  if (value == null || String(value).trim()==='' || !Number.isFinite(Number(value))) return null;
  return Number(value);
}

function fraction(made,attempts) {
  if (numeric(made)===null && numeric(attempts)===null) return '—';
  return (numeric(made) ?? '—')+'/'+(numeric(attempts) ?? '—');
}

function identity(p, lineup, squad) {
  const name = p.playername.toLowerCase();
  const registered = lineup.filter(row=>row.playername?.toLowerCase()===name);
  const ft = registered.length===1 ? registered[0] : null;
  const members = squad.filter(row=>row.name?.toLowerCase()===name);
  const member = members.length===1 ? members[0] : null;
  const number = ft?.number ?? p.number;
  const portrait = member?.photo_url ? {...member, shirt_number:number} :
    {name:p.playername, photo_url:ft?.photo || p.photo};
  return {number,portrait};
}

export default function PlayerStats({players,team,lineup=[]}) {
  const {data:squad=[]} = useSquad();
  const [sort,setSort] = useState('pos');
  const rows = ordered(players);
  if (sort!=='pos') rows.sort((a,b)=>(numeric(b[sort]) ?? -1)-(numeric(a[sort]) ?? -1));
  return <section className="mc-player-stats">
    <div className="ps-heading">
      <div><small className="fc-kicker">{team} · EA Clubs</small><h2>Player <i>stats</i></h2></div>
      <select aria-label="Sort player stats" value={sort} onChange={e=>setSort(e.target.value)}>
        {Object.entries(sortOptions).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </div>
    <table aria-label="Player stats">
      <thead><tr>{columns.map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{rows.map(p=>{
        const {number,portrait} = identity(p,lineup,squad);
        const rating = numeric(p.rating);
        const values = [p.pos || '—',rating===null?'—':<b className={rating>=8?'ps-high':''}>{rating.toFixed(2)}</b>,
          numeric(p.goals),numeric(p.assists),numeric(p.shots),fraction(p.passesmade,p.passattempts),
          fraction(p.tacklesmade,p.tackleattempts),numeric(p.saves)];
        return <tr key={p.playername}>
          <th scope="row"><div className="ps-name">
            <span aria-hidden="true"><PlayerPortrait player={portrait}/></span>
            <i>{number ?? '—'}</i>{p.playername}
          </div></th>
          {values.map((value,i)=><td data-label={columns[i+1]} key={columns[i+1]}>{value ?? '—'}</td>)}
        </tr>;
      })}</tbody>
    </table>
  </section>;
}
