import { useState } from 'react';
import PlayerPortrait from './PlayerPortrait';
import './playerRail.css';

export default function PlayerRail({ players, player, link, squad, Anchor = 'a' }) {
  const [copy, setCopy] = useState('');
  const index = players.indexOf(player);
  function step(delta) {
    if (players.length < 2) return null;
    const target = players[(index + delta + players.length) % players.length];
    const label = delta < 0 ? 'Previous' : 'Next';
    return <Anchor {...link(target)} aria-label={label + ' player · ' + target.name}>
      <span className="rail-preview"><PlayerPortrait player={target}/>{target.name}</span>
      <span aria-hidden="true">{delta < 0 ? '←' : '→'}</span>
    </Anchor>;
  }
  async function share() {
    try {
      if (navigator.share) await navigator.share({title: player.name, url: location.href});
      else {
        await navigator.clipboard.writeText(location.href);
        setCopy('Copied');
      }
    } catch (error) {
      if (error.name !== 'AbortError') window.prompt('Copy link', location.href);
    }
  }
  return <nav className="player-rail" aria-label="Player navigation">
    {step(-1)}
    <button onClick={share} aria-live="polite">{copy || 'Share'}</button>
    <Anchor {...squad}>Squad</Anchor>
    {step(1)}
  </nav>;
}
