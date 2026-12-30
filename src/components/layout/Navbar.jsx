import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { ROUTES } from '../../constants';
import logo from '../../assets/images/logo-swoosh.png';

const links = [
  ['Home', '/'], ['News', '/news'], ['SWOOSH TV','/tv'], ['Squad', '/squad'], ['Matches', '/matches'], ['Statistics', '/statistics'],
  ['Competitions', '/#league-section'],
  ['Club Kit', '/#kit-section'], ['Connect', '/#connect-section'],
];

export default function Navbar() {
  const { loading, isAdmin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  return (
    <header className="fc-header" onKeyDown={e => { if (e.key === 'Escape') setOpen(false); }}>
      <button className="fc-menu" aria-expanded={open} aria-label="Menu" aria-controls="club-nav" onClick={() => setOpen(!open)}>{open ? '×' : '☰'}</button>
      <Link className="fc-brand" to="/" onClick={() => setOpen(false)}>
        <span><img src={logo} alt="" /></span>
        <strong>SWOOSH<small>Football Club</small></strong>
      </Link>
      <nav id="club-nav" className={open ? 'is-open' : ''} onClick={() => setOpen(false)}>
        {links.map(([name, url]) => <Link key={url} to={url} aria-current={pathname + hash === url || (url==='/news' && pathname.startsWith('/news/')) ? 'page' : undefined}>{name}</Link>)}
        {isAdmin && <button onClick={() => logout()}>Logout</button>}
      </nav>
      {loading ? <span className="fc-account" /> : <Link className="fc-account" onClick={() => setOpen(false)} to={isAdmin ? ROUTES.ADMIN : ROUTES.LOGIN}>
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>
        </svg>
        <span>{isAdmin ? 'Dashboard' : 'Admin login'}</span>
      </Link>}
    </header>
  );
}
