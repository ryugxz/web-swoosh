import { useEffect, useState } from 'react';
import '../styles/countdown.css';

export default function Countdown({ start }) {
  const [now, setNow] = useState(Date.now);
  const remaining = Math.ceil((start - now) / 1000);
  const active = remaining > 0;
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  if (!active) return <p className="fc-kicker">{Number.isFinite(start) ? 'Awaiting result' : 'Kick-off to be confirmed'}</p>;
  const units = [Math.floor(remaining/86400), Math.floor(remaining/3600)%24, Math.floor(remaining/60)%60, remaining%60];
  return <div className="mc-clock" role="timer" aria-label="Time to kick-off">
    {['Days','Hours','Mins','Secs'].map((label,i) => <span key={label}>
      {String(units[i]).padStart(2,'0')}<small>{label}</small>
    </span>)}
  </div>;
}
