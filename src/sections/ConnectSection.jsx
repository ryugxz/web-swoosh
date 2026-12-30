import ArrowUpRight from '../components/ArrowUpRight.jsx'
export default function ConnectSection() {
  return (
    <section id="connect-section" className="fc-section fc-connect">
      <div><span className="fc-kicker">Connect</span><h2>Join <i>The Swoosh</i></h2>
        <p>ติดตามข่าวสโมสรและไฮไลต์การแข่งขัน หรือมาคุยกับทีมบน Discord</p>
      </div>
      <div>
        <a href="https://www.facebook.com/profile.php?id=61557700601275" target="_blank" rel="noopener noreferrer">Facebook <span><ArrowUpRight/></span></a>
        <a href="https://discord.gg/82gJ2W9pp" target="_blank" rel="noopener noreferrer">Discord <span><ArrowUpRight/></span></a>
      </div>
    </section>
  );
}
