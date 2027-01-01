import {TrophyRoom} from '../sections/HonoursSection';
import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ROUTES } from '../constants';
import LoadingSpinner from '../components/ui/LoadingSpinner';

import MainLayout from '../layouts/MainLayout';
import AdminLayout from '../layouts/AdminLayout';
import PublicRoute from './PublicRoute';
import AdminRoute from './AdminRoute';
import { previewDatabase } from '../lib/supabase';

import SquadSection from '../sections/SquadSection';
import HomePage from '../pages/public/HomePage';
import PlayerProfilePage from '../pages/public/PlayerProfilePage';

const MatchesPage = lazy(() => import('../pages/public/MatchesPage'));
const NewsPage = lazy(() => import('../pages/public/NewsPage'));
const TvPage = lazy(() => import('../pages/public/TvPage'));
const TvDesk = lazy(() => import('../pages/admin/components/TvDesk'));
const FormerDesk = lazy(() => import('../pages/admin/components/FormerDesk'));
const FormerPlayers = lazy(() => import('../pages/public/FormerPlayers'));
const NewsDesk = lazy(() => import('../pages/admin/components/NewsDesk'));
const SeasonStatistics = lazy(() => import('../pages/public/SeasonStatistics'));
const ResultReview = import.meta.env.DEV ? lazy(() => import('../../project/football/ResultReview')) : null;
const NotFoundPage = lazy(() => import('../pages/public/NotFoundPage'));
const LoginPage = lazy(() => import('../pages/public/LoginPage'));
const ForgotPasswordPage = lazy(() => import('../pages/public/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('../pages/public/ResetPasswordPage'));
const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'));


function AppRouter() {
  return (
    <Suspense fallback={<LoadingSpinner />} >
      <Routes>
        {/* Public Routes with MainLayout */}
        <Route element={<MainLayout />}>
          <Route element={<PublicRoute />}>
            <Route path={ROUTES.HOME} element={<HomePage />} />
            <Route path="/matches/:matchId?" element={<MatchesPage />} />
            <Route path="/news/:id?" element={<NewsPage />} />
            <Route path="/tv" element={<TvPage />} />
            {import.meta.env.DEV && previewDatabase && <Route path="/demo/tv-desk" element={<TvDesk demo/>}/>}
            {import.meta.env.DEV && previewDatabase && <Route path="/demo/news-desk" element={<NewsDesk demo/>}/>}
            <Route path="/statistics" element={<SeasonStatistics />} />
            {import.meta.env.DEV && <Route path="/matches/demo-result" element={<ResultReview />} />}
            <Route path="/honours" element={<TrophyRoom/>} />
            <Route path="/squad" element={<SquadSection full />} />
            <Route path="/squad/former" element={<FormerPlayers />} />
            {import.meta.env.DEV && previewDatabase && <Route path="/demo/former-desk" element={<FormerDesk demo/>}/>}
            <Route path={ROUTES.PLAYER_PROFILE} element={<PlayerProfilePage />} />
            <Route path={ROUTES.LOGIN} element={<LoginPage />} />
            <Route path={ROUTES.REGISTER} element={<Navigate to="/#kit-section" replace />} />
            <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />

          </Route>

          {/* Admin account routes */}
          <Route element={<AdminRoute />}>
            <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />
            <Route path={ROUTES.PROFILE} element={<Navigate to={ROUTES.ADMIN} replace />} />
          </Route>
          
          {/* 404 Catch All */}
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Admin Routes with AdminLayout */}
        <Route element={<AdminLayout />}>
          <Route element={<AdminRoute />}>
            <Route path={ROUTES.ADMIN} element={<AdminDashboardPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

export default AppRouter;
