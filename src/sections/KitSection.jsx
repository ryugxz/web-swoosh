import Arrow from '../components/ArrowUpRight';
import crest from '../assets/images/logo-swoosh.png';

export default function KitSection(){
  return (<section id="kit-section"><div className="kit-photo" role="img" aria-label="ผู้เล่นหมายเลข 6, 9 และ 14 ในชุดเหย้า SWOOSH สีดำทอง"/>
      <div className="kit-copy">
        <img src={crest} alt=""/>
        <h2>SWOOSH <span>Home Kit</span></h2>
        <p>2026/2027</p>
      </div>
      <a className="fc-action" target="_blank" rel="noopener noreferrer" href="https://www.facebook.com/profile.php?id=61557700601275">Kit enquiries <Arrow/></a>
    </section>);
}
