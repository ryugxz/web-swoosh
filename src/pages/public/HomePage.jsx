import { ClubBadge } from '../../components/MatchParts';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { featuredMatch, currentSeason, matchLink, fixturesQuery, format, hasScore } from '../../services/fixtures';
import { useSquad } from '../../hooks/queries/usePlayerQueries';
import SquadSection from '../../sections/SquadSection';
import KitSection from '../../sections/KitSection';
import HonoursSection from '../../sections/HonoursSection';
import LeagueSection from '../../sections/LeagueSection';
import ConnectSection from '../../sections/ConnectSection';

function NextMatch() {
  const { data = [], dataUpdatedAt, isError, isLoading } = useQuery(fixturesQuery);
  const { match, label } = featuredMatch(data, dataUpdatedAt);
  return (
    <div className="fc-fixture">
      <span className="fc-kicker">{label}</span>
      {match ? <Link className="fc-game" to={matchLink(match)}>
        <strong>
          <span><ClubBadge key={match.team[0]?._id} team={match.team[0]}/>{match.team[0]?.name || 'TBC'}</span>
          <i>{hasScore(match) ? match.fullTime.join(' – ') : 'vs'}</i>
          <span><ClubBadge key={match.team[1]?._id} team={match.team[1]}/>{match.team[1]?.name || 'TBC'}</span>
        </strong>
        {Number.isFinite(Date.parse(match.kickOff)) ?
          <time dateTime={match.kickOff}>{format(match.kickOff, {
            day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit',
          })} ICT</time> : <span>Kick-off TBC</span>}
      </Link> : <span>{isLoading ? 'Loading…' : isError ? 'Schedule unavailable' : 'No fixtures announced'}</span>}
      <Link className="fc-textlink" to="/matches">All matches ↗︎</Link>
    </div>
  );
}

// Dev uses synthetic player IDs. Keep the shirt check for the live roster.
const campaign = [
  ['99f1dd91-4df2-4f36-ac8d-86432f462ba6', 24],
  ['87149a7c-244f-4b76-83cb-8d0681cb5922', 23],
  ['a65d4f54-ddc7-4a59-b8e3-b22084bf0c7e', 4],
];

export default function HomePage() {
  const season=currentSeason(useQuery(fixturesQuery).data??[]);
  const { data: players } = useSquad();
  const current = import.meta.env.DEV || !players || campaign.every(([id, number]) =>
    players?.some(player => player.id === id && player.shirt_number === number)
  );
  return (
    <>
      <section className={current ? "fc-hero" : "fc-hero fc-crest-hero"}>
        <div>
          <span className="fc-kicker">EA FC Clubs {season && ' / Season '+season}</span>
          <h1><i>The</i><br />SWOOSH</h1>
          <p>Elegance &nbsp; · &nbsp; Power &nbsp; · &nbsp; Glory</p>
          <Link className="fc-action" to="/#squad-section">Meet the squad <span>→</span></Link>
        </div>
      </section>
      <NextMatch />
      <SquadSection />
      <KitSection />
      <HonoursSection />
      <LeagueSection />
      <ConnectSection />
    </>
  );
}
