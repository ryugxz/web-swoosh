import {NavLink} from 'react-router-dom';
import '../styles/former.css';

export default function SquadTabs(){
  return <nav className="squad-tabs" aria-label="Squad">
    <NavLink end to="/squad">Current squad</NavLink>
    <NavLink to="/squad/former">Former Players</NavLink>
  </nav>;
}
