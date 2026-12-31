import ArrowUpRight from '../components/ArrowUpRight.jsx'
import ShirtBack from '../components/ui/ShirtBack';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSquad } from '../hooks/queries/usePlayerQueries';
import { getPositionGroup } from '../utils/playerPosition';
import PlayerPortrait from '../components/ui/PlayerPortrait';
import SquadTabs from '../components/SquadTabs';

const positions = { GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' };
const filters = { All: 'All', GK: 'Goalkeepers', DEF: 'Defenders', MID: 'Midfielders', FWD: 'Forwards', spare: 'Reserves' };

function PlayerCard({ player, full }) {
  const { id, name, position, shirt_number, roster_group } = player;
  return (
    <Link className="fc-card" to={'/player/' + id}>
      <PlayerPortrait player={player} />
      {full && <ShirtBack player={player} />}
      <span className="fc-caption">
        <span className="fc-kicker">
          {shirt_number != null && <b>#{shirt_number} &nbsp; / &nbsp;</b>}
          {positions[getPositionGroup(position)] || position}
          {roster_group === 'spare' && ' · Reserve'}
        </span>
        <strong>{name} <span aria-hidden="true"><ArrowUpRight/></span></strong>
      </span>
    </Link>
  );
}

export default function SquadSection({ full = false }) {
  const { data: players = [], isLoading, isError, refetch } = useSquad();
  const [filter, setFilter] = useState('All');
  const [start, setStart] = useState(0);
  const team = players.filter(p => p.roster_group === 'official');
  const list = full
    ? players.filter(p => filter === 'All' || (filter === 'spare' ? p.roster_group === filter : getPositionGroup(p.position) === filter))
    : team.slice(start).concat(team.slice(0, start)).slice(0, 3);
  const Heading = full ? 'h1' : 'h2';
  return (
    <section id="squad-section" className="fc-section">
      <div className="fc-title">
        <Heading>{full ? 'Full squad' : 'First team'}</Heading>
        {full ? <Link className="fc-textlink" to="/#squad-section">← First team</Link> :
          <Link className="fc-textlink" to="/squad">Full squad <ArrowUpRight/></Link>}
      </div>
      {full && <SquadTabs/>}
      {full && <div className="fc-filters">
        {Object.entries(filters).map(([key, title]) =>
          <button key={key} aria-pressed={filter === key} onClick={() => setFilter(key)}>{title}</button>)}
      </div>}
      {isLoading ? <p>Loading squad…</p> : isError ? <button onClick={() => refetch()}>Unable to load squad · Retry</button> :
        !list.length ? <p>No players in this group.</p> : full ?
        [...new Set([...Object.keys(positions), ...list.map(p => getPositionGroup(p.position))])].map(group => {
          const members = list.filter(p => getPositionGroup(p.position) === group);
          return members.length ? <section key={group} className="fc-unit">
            <h2>{filters[group] || group || 'Other'}</h2>
            <div className="fc-grid fc-all">
              {members.map(player => <PlayerCard key={player.id} full player={player} />)}
            </div>
          </section> : null;
        }) : <div className="fc-grid">
          {list.map(player => <PlayerCard key={player.id} full={full} player={player} />)}
        </div>}
      {!full && team.length > 3 && <div className="fc-pager">
        <button aria-label="Previous players" onClick={() => setStart((start + team.length - 3) % team.length)}>←</button>
        <button aria-label="Next players" onClick={() => setStart((start + 3) % team.length)}>→</button>
      </div>}
    </section>
  );
}
