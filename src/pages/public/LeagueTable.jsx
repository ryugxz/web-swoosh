import { ClubBadge } from '../../components/MatchParts';
import { clubId } from '../../services/fixtures';
import { standingRows } from '../../services/standings';
import '../../styles/standings.css';

const columns = {played:'P',w:'W',d:'D',l:'L',gf:'GF',ga:'GA',gd:'GD',points:'Pts'};
const labels = {w:'Win', d:'Draw', l:'Loss'};

function Rank({row}) {
  const change = row.previousRank - row.rank;
  const direction = change > 0 ? 'up' : change < 0 ? 'down' : change === 0 ? 'same' : 'unknown';
  const description = {up:'Rank up',down:'Rank down',same:'Unchanged',unknown:'No comparison'}[direction];
  const title = row.previousRank ? description+' · Previous position '+row.previousRank : description;
  return <span className="league-rank">{row.rank}
    <span role="img" aria-label={title} title={title} data-move={direction}/>
  </span>;
}

export default function LeagueTable({ calendar, league, updated, subset }) {
  const full = standingRows(calendar, league, updated);
  const rows = subset ? full.slice(subset.start, subset.start + subset.rows.length) : full;
  if (!rows.length) return <p role="status">No standings available for this selection.</p>;
  return <section className="league">
    <h2>{league.tnm.fullName} <i>{league.season}</i></h2>
    {subset && <p>{subset.final?'Final':'Latest'} standings · {rows[0].rank}–{rows.at(-1).rank}</p>}
    <div className="league-table" tabIndex={subset?0:undefined}>
      <table className={subset?'mp-standings':undefined} aria-label={league.tnm.fullName+' standings'}>
        <thead><tr>
          <th scope="col">Pos</th><th scope="col">Team</th>
          {Object.entries(columns).map(([key,label])=><th scope="col" data-stat={key} key={label}>{label}</th>)}
          <th scope="col">Form</th><th scope="col">Next</th>
        </tr></thead>
        <tbody>{rows.map(row=><tr key={row.rank} data-own={row.club?._id===clubId}>
          <td><Rank row={row}/></td>
          <th scope="row"><span className="league-club">
            <span className="mt-team"><ClubBadge team={row.club}/></span>
            {row.club?.name || 'TBC'}
          </span></th>
          {Object.keys(columns).map(k=><td key={k} data-stat={k}>{k==='gd' && row.gd>0 ? '+' : ''}{row[k]??'—'}</td>)}
          <td>{row.form?.length ? <span className="league-form" role="img"
            aria-label={row.form.map(r=>labels[r]).join(', ')}>
            {row.form.map((r,i)=><span key={i} title={labels[r]} data-result={r}/>)}
          </span> : '—'}</td>
          <td>{row.next ? <span className="mt-team" role="img"
            aria-label={row.next.name || row.next.abb || 'TBC'} title={row.next.name || row.next.abb || 'TBC'}>
            <ClubBadge key={row.next._id} team={row.next}/>
          </span> : '—'}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="league-key">
      <span><span data-move="up"/> Rank up</span>
      <span><span data-move="down"/> Rank down</span>
      <span><span data-move="same"/> Unchanged</span>
      <span>— No comparison</span>
      <span>Compared with the start of the latest matchday (ICT)</span>
    </div>
    <div className="league-key league-details">
      <span>Pts · Points</span><span>P · Played</span><span>GF · Goals for</span>
      <span>GA · Goals against</span><span>GD · Goal difference</span>
      {Object.entries(labels).map(([r,label])=><span key={r}><span data-result={r}/> {label}</span>)}
      <span>Latest on the right →</span>
    </div>
  </section>;
}
