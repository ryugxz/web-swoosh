import fallback from '../../assets/images/player-portrait-stats.png';
import { portraitSheet, sheetStyle } from '../../utils/portraitSheets';

export default function PlayerPortrait({ player, eager = false }) {
  const shot = portraitSheet(player);
  const useKit = shot && shot.number === player.shirt_number;
  const style = useKit ? sheetStyle(shot) : undefined;
  return (
    <span className="fc-portrait">
      <img alt={player.name} loading={eager ? 'eager' : 'lazy'}
        src={useKit ? shot.image : player.photo_url || fallback}
        style={style} onError={event => {
          const img = event.currentTarget;
          if (img.getAttribute('src') === fallback) return;
          img.removeAttribute('style');
          img.src = fallback;
        }} />
    </span>
  );
}
