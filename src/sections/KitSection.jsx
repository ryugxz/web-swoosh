import ArrowUpRight from '../components/ArrowUpRight.jsx'
import { useState } from 'react';
import home from '../assets/images/kit-jersey-swoosh.jpg';
import heritage from '../assets/images/long-sleeved-shirt-swoosh.jpg';

const showHeritage = false;
const kits = [
  { name: 'Home Kit', color: 'Onyx & Gold', image: home },
  showHeritage && { name: 'Heritage', color: 'Black & Ivory', image: heritage },
].filter(Boolean);

export default function KitSection() {
  const [kit, setKit] = useState(kits[0]);
  return (
    <section className="fc-section fc-kit" id="kit-section">
      <img src={kit.image} alt={kit.name} loading="lazy" />
      <div>
        <span className="fc-kicker">Official collection &nbsp; / &nbsp; 26–27</span>
        <h2>{kit.name}</h2><p>{kit.color}</p>
        {kits.length > 1 && <div className="fc-filters">{kits.map(item =>
          <button key={item.name} aria-pressed={item === kit} onClick={() => setKit(item)}>{item.name}</button>
        )}</div>}
        <a className="fc-action mt-6" href="https://www.facebook.com/profile.php?id=61557700601275" target="_blank" rel="noopener noreferrer">Kit enquiries <span><ArrowUpRight/></span></a>
      </div>
    </section>
  );
}
