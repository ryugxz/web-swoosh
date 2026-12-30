import ArrowUpRight from '../components/ArrowUpRight.jsx'
const leagues = [
  ['FIFA Thailand', 'FTLeagues', 'https://ftleagues.com/'],
  ['TEL', 'Thailand EAFC League', 'https://www.telsuperleague.com/'],
];

export default function LeagueSection() {
  return (
    <section id="league-section" className="fc-section fc-leagues">
      <div className="fc-title"><h2>Competitions</h2><span className="fc-kicker">Leagues &amp; Cups</span></div>
      {leagues.map(([name, description, url], i) => (
        <a key={url} href={url} target="_blank" rel="noopener noreferrer">
          <small>0{i+1}</small><strong>{name}</strong><span>{description}</span><b aria-hidden="true"><ArrowUpRight/></b>
        </a>
      ))}
    </section>
  );
}
