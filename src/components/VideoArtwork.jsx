import {ClubBadge} from './MatchParts';
import cover from '../assets/images/roster/hero.webp';
import inside from '../../project/home-media/kit-26.png';
import portraits from '../assets/images/roster/team-2.webp';

export default function VideoArtwork({item,calendar}){
  const game=item.game&&calendar.find(m=>m.matchId===item.game&&m.cupId===item.cup);
  const interview=item.category==='Interviews',behind=item.category==='Behind the scenes';
  const label=interview?'Interview':behind?'Inside':item.category;
  const badge=i=>game?.team?.[i]&&<ClubBadge team={game.team[i]} key={game.team[i].logo}/>;
  return <span className="film-art" data-kind={label} aria-hidden="true">
    <img alt="" loading="lazy" className={!item.picture&&interview?'film-face':''}
      src={item.picture||(interview?portraits:behind?inside:cover)}/>
    <span className="film-band">{badge(0)}{label}{badge(1)}</span>
  </span>;
}
