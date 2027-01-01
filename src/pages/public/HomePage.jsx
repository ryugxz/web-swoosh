import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {Link} from 'react-router-dom';
import {newsQuery} from '../../repositories/news';
import {StoryCover} from './StoryMedia';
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
  const {data:stories=[]}=useQuery(newsQuery);
  const [slide,setSlide]=useState(0);
  const count=Math.min(stories.length,3);
  const index=slide<count?slide:0;
  const lead=stories[index];
  const current = import.meta.env.DEV || !players || campaign.every(([id, number]) =>
    players?.some(player => player.id === id && player.shirt_number === number)
  );
  return (
    <>
      <div className="match-lead">
      {lead?<div className="lead-slides"><Link className="lead-story" to={'/news/'+lead.id}>
        <StoryCover story={lead}/>
        <span className="fc-kicker">{lead.game?'Match report':'Club news'} · SWOOSH</span>
        <h1>{lead.title}</h1>
        <p>{lead.body?.split('\n')[0]}</p>
        <span className="fc-action">อ่านข่าว ↗</span>
      </Link>{count>1&&<div className="story-switch"><span aria-live="polite">{index+1} / {count}</span>
          <button aria-label="ข่าวก่อนหน้า" onClick={()=>setSlide((index+count-1)%count)}>←</button>
          <button aria-label="ข่าวถัดไป" onClick={()=>setSlide((index+1)%count)}>→</button></div>}</div>:<section className={current ? "fc-hero" : "fc-hero fc-crest-hero"}>
        <div>
          <h1><i>The</i><br />SWOOSH</h1>
          <p>Elegance &nbsp; · &nbsp; Power &nbsp; · &nbsp; Glory</p>
        </div>
      </section>}
      <HomeMatches />
      </div>
      <HomeMedia />
      <SquadSection />
      <KitSection />
      <HonoursSection />
      <LeagueSection />
      <ConnectSection />
    </>
  );
}
