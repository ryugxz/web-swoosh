import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { useSquad } from '../hooks/queries/usePlayerQueries';
import { playerFootballProfile } from '../repositories/seasonsRepository';
import { leaderMetrics, playerLeaders } from '../services/playerLeaders';

// Limit concurrent profile RPCs on cold loads while retaining per-player cache and retry.
const waiting = [];
let available = 3;
async function loadProfile(id) {
  if (available > 0) available--;
  else await new Promise(resolve=>waiting.push(resolve));
  try {
    return await playerFootballProfile(id);
  } finally {
    if (waiting.length) waiting.shift()();
    else available++;
  }
}

function Rankings({stats, profiles}) {
  const [selected,setSelected] = useState('appearances');
  const boards = playerLeaders(profiles,stats);
  const active = boards[selected].rows.length ? selected : 'appearances';
  const {rows,matches} = boards[active];
  if (!rows.length) return <p role="status">No player records for this selection.</p>;
  return <>
    <div className="leader-metrics" role="group" aria-label="Rank players by">
      {Object.entries(leaderMetrics).map(([key,label])=>
        <button key={key} disabled={!boards[key].rows.length} aria-pressed={key===active}
          onClick={()=>setSelected(key)}>{label}</button>)}
    </div>
    <ol aria-label={leaderMetrics[active]}>
      {rows.map(({player,value,rank})=><li key={player.id} value={rank}>
        <Link to={'/player/'+player.id}>
          <span>{rank}</span>
          <span>{player.shirt_number!=null ? '#'+player.shirt_number : '—'}</span>
          <strong>{player.name}</strong>
          <span>{player.position}</span>
          <b>{value}</b>
        </Link>
      </li>)}
    </ol>
    <p role="status">{leaderMetrics[active]} recorded in {matches.size} of {stats.total.played} matches.
      {!boards.goals.rows.length && !boards.assists.rows.length && ' Only appearances are available.'}</p>
  </>;
}

export default function PlayerLeaders({stats}) {
  const squad = useSquad();
  const players = squad.data ?? [];
  const queries = useQueries({queries:players.map(player=>({
    queryKey:['football-profile',player.id],
    queryFn:()=>loadProfile(player.id),
    staleTime:60000,
    retry:1,
  }))});
  const failed = queries.filter(q=>q.isError);
  function retry() {
    if (squad.isError) squad.refetch();
    failed.forEach(q=>q.refetch());
  }
  return <article className="season-leaders">
    <h2>Player <i>leaders</i></h2>
    {squad.isError || failed.length ?
      <p role="alert">Player stats unavailable. <button onClick={retry}>Retry</button></p> :
      squad.isPending || queries.some(q=>q.isPending) ? <p role="status">Loading player stats…</p> :
      <Rankings stats={stats} profiles={players.map((player,i)=>({player,games:queries[i].data?.games ?? []}))}/>}
  </article>;
}
