import { useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import '../styles/club.css';

export default function MainLayout() {
  const { pathname, hash, key } = useLocation();
  useLayoutEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    else window.scrollTo(0, 0);
  }, [pathname, hash, key]);

  return (
    <div className="App bg-swoosh-black min-h-screen">
      <Navbar />
      <main><Outlet /></main>
      <Footer />
    </div>
  );
}
