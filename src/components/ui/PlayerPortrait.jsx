import fallback from '../../assets/images/player-portrait-stats.png';
import { portraitSheet, sheetStyle } from '../../utils/portraitSheets';

export default function PlayerPortrait({ player, eager = false }) {
  const shot = portraitSheet(player);
  const style = shot ? sheetStyle(shot) : undefined;
  // Keep the portrait, but frame the face above the old printed number.
  if (shot && shot.number != null && shot.number !== player.shirt_number) {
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
        style={style} onError={event => {
          const img = event.currentTarget;
          if (img.getAttribute('src') === fallback) return;
          img.removeAttribute('style');
          img.src = fallback;
        }} />
    </span>
  );
}
