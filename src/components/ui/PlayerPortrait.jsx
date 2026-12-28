import { useRef } from 'react';
import { printChest } from '../../utils/printChest';
import fallback from '../../assets/images/player-portrait-stats.png';
import { portraitSheet, sheetStyle } from '../../utils/portraitSheets';

// Chest centres in the original artwork, as percentages of one portrait.
const chest = { 5:[39,55], 6:[36,58.5], 22:[48,57] };

export default function PlayerPortrait({ player, eager = false }) {
  const print = useRef(null);
  const shot = portraitSheet(player);
  const style = shot ? sheetStyle(shot) : undefined;
  const changed = shot && shot.number != null && shot.number !== player.shirt_number;
  const patch = changed && chest[shot.number];
  // Keep the previous crop for unmapped artwork until its print is located.
  if (changed && !patch) {
    const zoom = 2.08;
    style.width = shot.cols * zoom * 100 + '%';
    style.height = (shot.cols === 3 ? 1 : 2) * zoom * 100 + '%';
    style.left = (0.5 - (shot.x + 0.5) * zoom) * 100 + '%';
    style.top = -shot.y * zoom * 100 + '%';
  }
  return (
    <span className="fc-portrait">
      <img alt={player.name} loading={eager ? 'eager' : 'lazy'}
        src={shot ? shot.image : player.photo_url || fallback}
        style={style} onLoad={event => {
          if (patch && print.current) printChest(print.current,event.currentTarget,shot,patch,player.shirt_number);
        }} key={patch ? shot.number+'-'+player.shirt_number : 'original'} onError={event => {
          const img = event.currentTarget;
          if (img.getAttribute('src') === fallback) return;
          img.removeAttribute('style');
          img.src = fallback;
        }} />
      {patch && <canvas ref={print} aria-hidden="true" className="fc-shirt-print"
        width="192" height="150" style={{left:patch[0]+'%',top:patch[1]+'%'}}/>}
    </span>
  );
}
