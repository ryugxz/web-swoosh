import HomeMedia from '../../sections/HomeMedia';
import HomeMatches from '../../sections/HomeMatches';
import { useSquad } from '../../hooks/queries/usePlayerQueries';
import SquadSection from '../../sections/SquadSection';
import KitSection from '../../sections/KitSection';
import HonoursSection from '../../sections/HonoursSection';
import LeagueSection from '../../sections/LeagueSection';
import ConnectSection from '../../sections/ConnectSection';

// Dev uses synthetic player IDs. Keep the shirt check for the live roster.
const campaign = [
  ['99f1dd91-4df2-4f36-ac8d-86432f462ba6', 24],
  ['87149a7c-244f-4b76-83cb-8d0681cb5922', 23],
  ['a65d4f54-ddc7-4a59-b8e3-b22084bf0c7e', 4],
];

export default function HomePage() {
  const { data: players } = useSquad();
  const current = import.meta.env.DEV || !players || campaign.every(([id, number]) =>
    players?.some(player => player.id === id && player.shirt_number === number)
  );
  return (
    <>
      <section className={current ? "fc-hero" : "fc-hero fc-crest-hero"}>
        <div>
          <h1><i>The</i><br />SWOOSH</h1>
          <p>Elegance &nbsp; · &nbsp; Power &nbsp; · &nbsp; Glory</p>
        </div>
      </section>
      <HomeMatches />
      <HomeMedia />
      <KitSection />
      <SquadSection />
      <HonoursSection />
      <LeagueSection />
      <ConnectSection />
    </>
  );
}
