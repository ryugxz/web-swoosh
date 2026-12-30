import ArrowUpRight from '../../components/ArrowUpRight.jsx'
import PlayerRail from '../../components/ui/PlayerRail';
import { useQuery } from '@tanstack/react-query';
import { playerFootballProfile } from '../../repositories/seasonsRepository';
import PlayerStatistics from '../../components/PlayerStatistics';
import { useState } from 'react';
import { portraitSheet } from '../../utils/portraitSheets';
import { useParams, Link } from 'react-router-dom';
import { useSquad } from '../../hooks/queries/usePlayerQueries';
import PlayerPortrait from '../../components/ui/PlayerPortrait';
import ShirtBack from '../../components/ui/ShirtBack';
import { calculateAge, formatDate } from '../../utils/dateHelpers';
import { getPositionGroup } from '../../utils/playerPosition';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorState from '../../components/ui/ErrorState';
import '../../styles/player.css';

const positions = { GK: 'Goalkeeper', DEF: 'Defender', MID: 'Midfielder', FWD: 'Forward' };

function StatisticsSection({player}) {
  const {data,isLoading,isError,refetch}=useQuery({
    queryKey:['football-profile',player.id],
    queryFn:()=>playerFootballProfile(player.id),
    retry:1,
    gcTime:0,
  });
  if (isLoading) return <LoadingSpinner message="Loading statistics…" />;
  if (isError) return <ErrorState message="Unable to load statistics." onRetry={()=>refetch()} />;
  return data?.games?.length ? <PlayerStatistics player={player} data={data}/> : null;
}

function Profile({ player, players }) {
  const [failed, setFailed] = useState(false);
  const hasBack = !failed && portraitSheet(player);
  const role = positions[getPositionGroup(player.position)] || player.position;
  const facts = [
    ['Full name', [player.first_name, player.last_name].filter(Boolean).join(' ') || player.name],
    ['Birthday', player.birth_date && formatDate(player.birth_date) + ' (' + calculateAge(player.birth_date) + ')'],
    ['Birthplace', [player.birth_province, player.country].filter(Boolean).join(', ')],
    ['Profile', [player.height && player.height + ' cm', player.weight && player.weight + ' kg'].filter(Boolean).join(' / ')],
    ['Foot', player.foot], ['Position', player.position], ['Squad number', player.shirt_number],
    ['Roster', player.roster_group === 'spare' ? 'Reserve' : 'First team'],
  ];
  return (
    <article className="player-view">
      <div className="player-stage">
        <PlayerRail players={players} player={player} Anchor={Link} link={p => ({to: "/player/" + p.id})} squad={{to:"/squad"}} />
        <div className="player-digit" aria-hidden="true">{player.shirt_number ?? player.position}</div>
        <div className="player-id">
          <p className="fc-kicker">Swoosh FC &nbsp; / &nbsp; {role}</p>
          <h1>{player.name}</h1>
          <div className="player-links">
            <Link className="fc-action" to="/#kit-section">Club kit <span><ArrowUpRight/></span></Link>
            {/^https:\/\/(www\.)?instagram\.com\//i.test(player.instagram) && (
              <a href={player.instagram} target="_blank" rel="noopener noreferrer">Instagram <ArrowUpRight/></a>
            )}
          </div>
        </div>
        <div className="player-figure">
          {hasBack
            ? <ShirtBack player={player} eager onImageError={() => setFailed(true)} />
            : <PlayerPortrait player={player} eager />}
        </div>
      </div>
      <dl className="player-facts">
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value === '' || value == null ? '—' : value}</dd></div>)}
      </dl>
    </article>
  );
}

export default function PlayerProfilePage() {
  const { id } = useParams();
  const { data: players = [], isLoading, isError } = useSquad();
  if (isLoading) return <LoadingSpinner message="Loading profile..." />;
  if (isError) return <ErrorState message="Unable to load the squad." />;
  const player = players.find(p => p.id === id || p.firebase_id === id);
  if (!player) return <ErrorState message="Player not found." />;
  return (
    <>
      <div className="player-toolbar">
        <Link to="/squad" className="fc-textlink">← Full squad</Link>
      </div>
      <Profile key={player.id} player={player} players={players} />
      {(import.meta.env.DEV || import.meta.env.VITE_FOOTBALL_PROFILES==='true') &&
        <StatisticsSection key={'stats-'+player.id} player={player}/>}
    </>
  );
}
