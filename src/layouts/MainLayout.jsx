import { useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import '../styles/club.css';

export default function MainLayout() {
  const { pathname, hash, key, state } = useLocation();
  useLayoutEffect(() => {
    if(pathname==='/matches' && state?.keepScroll)return;
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({behavior});
    else window.scrollTo({top:0,behavior});
  }, [pathname, hash, key, state]);

  return (
    <div className="App bg-swoosh-black min-h-screen">
      <Navbar />
      <main><Outlet /></main>
      <Footer />
    </div>
  );
}
