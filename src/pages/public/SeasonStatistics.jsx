import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import CompetitionOptions from '../../components/CompetitionOptions';
import PlayerLeaders from '../../components/PlayerLeaders';
import { fixturesQuery } from '../../services/fixtures';
import { seasonStats } from '../../services/seasonStats';
import '../../styles/season-stats.css';

function Record({label, stats}) {
  const {played,wins,draws,losses,gf,ga,gd} = stats;
  return <tr>
    <th scope="row">{label}</th>
    <td>{played}</td><td>{wins}</td><td>{draws}</td><td>{losses}</td>
    <td>{gf}</td><td>{ga}</td><td>{gd>0 ? '+'+gd : gd}</td>
  </tr>;
}

function TeamRecord({stats}) {
  const {total,home,away,form} = stats;
  if (!total.played) return <p role="status">No completed matches for this selection.</p>;
  return <>
    <dl className="season-summary">
      <div><dt>Matches</dt><dd>{total.played}</dd></div>
      <div><dt>Win rate</dt><dd>{total.winRate}%</dd></div>
      <div><dt>Goals scored</dt><dd>{total.gf}</dd></div>
      <div><dt>Conceded</dt><dd>{total.ga}</dd></div>
      <div><dt>Clean sheets</dt><dd>{total.cleanSheets}</dd></div>
      <div><dt>Form · Latest on right</dt>
        <dd className="season-form">{form.length ? form.map((r,i)=>
          <span key={i} data-result={r}>{r}</span>) : '—'}</dd>
      </div>
    </dl>
    <div className="season-columns">
    <article>
    <h2 id="venue-stats">Home <i>&amp; Away</i></h2>
    <table aria-labelledby="venue-stats">
      <thead><tr>{['Venue','P','W','D','L','GF','GA','GD'].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
      <tbody><Record label="Home" stats={home}/><Record label="Away" stats={away}/></tbody>
      <tfoot><Record label="Total" stats={total}/></tfoot>
    </table>
    <p>GF · Goals for · GA · Goals against · GD · Goal difference</p>
    </article>
    <PlayerLeaders stats={stats}/>
    </div>
  </>;
}

export default function SeasonStatistics() {
  const [params,setParams] = useSearchParams();
  const {data=[],isLoading,isError,refetch} = useQuery(fixturesQuery);
  const stats = seasonStats(data,params.get('season'),params.get('cup'));
  const {season,seasons,cup,choices} = stats;
  return <section className="season-stats">
    <header><small>SWOOSH FC / FIRST TEAM</small><h1>Season <i>Statistics</i></h1></header>
    <div className="season-body">
      {isLoading ? <p role="status">Loading statistics…</p> :
        isError ? <p role="alert">Statistics unavailable. <button onClick={()=>refetch()}>Retry</button></p> :
        !season ? <p role="status">No seasons available.</p> : <>
          <div className="season-controls">
            <h2>Team record</h2>
            <select aria-label="Competition" value={cup} onChange={e=>setParams(e.target.value ? {season,cup:e.target.value} : {season})}>
              <option value="">All competitions</option>
              <CompetitionOptions calendar={choices} cups={choices.map(m=>({id:m.cupId,title:m.tnm.fullName}))}/>
            </select>
            <select aria-label="Season" value={season} onChange={e=>setParams({season:e.target.value})}>
              {seasons.map(s=><option key={s}>{s}</option>)}
            </select>
          </div>
          <TeamRecord stats={stats}/>
        </>}
    </div>
  </section>;
}
