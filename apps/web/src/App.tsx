import type { MeDto } from '@deadlinehero/shared';
import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Aurora from './components/bits/Aurora';
import { useFx } from './lib/fx';
import { usePageEntry, useTiltCards } from './lib/motion';
import { useAuth } from './lib/auth';
import { OfflineBanner } from './lib/offline';
import { ShopThemeSync } from './lib/shop-theme';
import { AchievementWatcher } from './components/Achievements';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage, ResetPasswordPage } from './pages/PasswordResetPages';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ShopPage } from './pages/ShopPage';
import { TeamPage } from './pages/TeamPage';
import { t } from './lib/i18n';

function Loading() {
  return (
    <div role="status" className="flex min-h-screen items-center justify-center font-display text-gold">
      {t('Se aprind torțele…')}
    </div>
  );
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { state } = useAuth();
  if (state.status === 'loading') return <Loading />;
  if (state.status === 'authenticated') return <Navigate to="/" replace />;
  return children;
}

function Protected({ children }: { children: (user: MeDto) => ReactNode }) {
  const { state } = useAuth();
  if (state.status === 'loading') return <Loading />;
  if (state.status === 'anonymous') return <Navigate to="/autentificare" replace />;
  return children(state.user);
}

/** Aurora roșie din spatele panourilor de sticlă, intrarea animată a paginilor și cardurile înclinate. */
function Backdrop() {
  const { pathname } = useLocation();
  const { settings } = useFx();
  const { state } = useAuth();
  // Și după încărcarea sesiunii: la prima afișare pagina apare abia când autentificarea s-a lămurit.
  usePageEntry(`${pathname}:${state.status}`);
  useTiltCards();
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10">
      <Aurora
        colorStops={settings.theme === 'light' ? ['#f3c1cb', '#e07a8f', '#f3c1cb'] : ['#3a0612', '#a3162f', '#5a0a1e']}
        amplitude={1.2}
        blend={0.6}
        speed={0.6}
        layers={2}
        opacity={settings.theme === 'light' ? 0.5 : 0.85}
        lightMode={settings.theme === 'light'}
        paused={settings.calm}
      />
    </div>
  );
}

export function App() {
  return (
    <>
    <Backdrop />
    <ShopThemeSync />
    <AchievementWatcher />
    <OfflineBanner />
    <Routes>
      <Route path="/" element={<Protected>{(user) => <HomePage initialUser={user} />}</Protected>} />
      <Route path="/istoric" element={<Protected>{() => <HistoryPage />}</Protected>} />
      <Route path="/echipa" element={<Protected>{(user) => <TeamPage initialUser={user} />}</Protected>} />
      <Route path="/magazin" element={<Protected>{(user) => <ShopPage initialUser={user} />}</Protected>} />
      <Route path="/profil" element={<Protected>{(user) => <ProfilePage initialUser={user} />}</Protected>} />
      <Route path="/parola-uitata" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
      <Route path="/resetare-parola" element={<ResetPasswordPage />} />
      <Route path="/autentificare" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="/inregistrare" element={<GuestOnly><RegisterPage /></GuestOnly>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </>
  );
}
