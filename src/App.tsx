import { MotionConfig } from 'motion/react';
import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { Toaster } from 'sonner';
import { AppShell } from '@/components/common/AppShell';
import { Button, ButtonLink } from '@/components/common/Button';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { EmptyState } from '@/components/common/States';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { DataProvider } from '@/context/DataContext';
import { Login, Signup } from '@/pages/auth/AuthPages';
import { Home } from '@/pages/dashboard/Home';
import { Notifications } from '@/pages/dashboard/Notifications';
import { Cashback, Deals, OfferDetail } from '@/pages/deals/Deals';
import { History } from '@/pages/history/History';
import { Splash } from '@/pages/onboarding/Splash';
import { Welcome } from '@/pages/onboarding/Welcome';
import { Pay } from '@/pages/payments/Pay';
import { AutoSave } from '@/pages/pockets/AutoSave';
import { EditGoal, NewGoal } from '@/pages/pockets/GoalEditor';
import { PocketDetail } from '@/pages/pockets/PocketDetail';
import { Pockets } from '@/pages/pockets/Pockets';
import { About, Help } from '@/pages/profile/Info';
import { Membership } from '@/pages/profile/Membership';
import { Profile } from '@/pages/profile/Profile';
import { SettingsPage } from '@/pages/profile/SettingsPage';
import { Challenges } from '@/pages/rewards/Challenges';
import { CoinHistory } from '@/pages/rewards/CoinHistory';
import { Rewards } from '@/pages/rewards/Rewards';

// Customers never download the administrator interface.
const AdminApp = lazy(() => import('@/pages/admin/AdminApp'));

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AuthProvider>
          <Gate />
        </AuthProvider>
      </ErrorBoundary>
      <Toaster position="bottom-center" offset={24} mobileOffset={{ bottom: 84, left: 16, right: 16 }} />
    </MotionConfig>
  );
}

const SPLASH_MS = 1400;
const seenSplash = () => {
  try {
    return sessionStorage.getItem('dp-splash') === 'seen';
  } catch {
    return true;
  }
};

/** Shows the splash while the session loads, for a moment on the first visit of a browser session. */
function Gate() {
  const { status, retry } = useAuth();
  const [waiting, setWaiting] = useState(() => !seenSplash());
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem('dp-splash', 'seen');
      } catch {
        // Without storage the splash simply shows again next time.
      }
      setWaiting(false);
    }, SPLASH_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  if (waiting) return <Splash />;
  if (status === 'loading') return <div role="status" className="min-h-dvh"><span className="sr-only">Loading DreamPocket</span></div>;
  if (status === 'unreachable') {
    return (
      <main className="mx-auto grid min-h-dvh max-w-2xl content-center px-5">
        <EmptyState object="lifebuoy" title="DreamPocket could not be reached" action={<Button onClick={retry}>Try again</Button>}>Check your connection. If you are running it yourself, make sure the API has started.</EmptyState>
      </main>
    );
  }
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<VisitorsOnly />}>
          <Route path="/welcome" element={<Welcome />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        </Route>
        <Route element={<SignedIn />}>
          <Route element={<AppShell />}>
            <Route path="/home" element={<Home />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/pockets" element={<Pockets />} />
            <Route path="/pockets/new" element={<NewGoal />} />
            <Route path="/pockets/auto-save" element={<AutoSave />} />
            <Route path="/pockets/:id" element={<PocketDetail />} />
            <Route path="/pockets/:id/edit" element={<EditGoal />} />
            <Route path="/pay" element={<Pay />} />
            <Route path="/history" element={<History />} />
            <Route path="/rewards" element={<Rewards />} />
            <Route path="/rewards/coins" element={<CoinHistory />} />
            <Route path="/rewards/challenges" element={<Challenges />} />
            <Route path="/deals" element={<Deals />} />
            <Route path="/deals/cashback" element={<Cashback />} />
            <Route path="/deals/:id" element={<OfferDetail />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/profile/membership" element={<Membership />} />
            <Route path="/profile/settings" element={<SettingsPage />} />
            <Route path="/profile/help" element={<Help />} />
            <Route path="/profile/about" element={<About />} />
            <Route path="*" element={<NotFound />} />
          </Route>
          <Route element={<AdminsOnly />}>
            <Route path="/admin/*" element={<Suspense fallback={<div className="min-h-dvh" />}><AdminApp /></Suspense>} />
          </Route>
        </Route>
        <Route path="/" element={<Navigate to="/home" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function VisitorsOnly() {
  const { user } = useAuth();
  return user ? <Navigate to={user.role === 'admin' ? '/admin' : '/home'} replace /> : <Outlet />;
}

function SignedIn() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user) return <Navigate to={pathname === '/home' ? '/welcome' : '/login'} replace />;
  return <DataProvider key={user.id}><Outlet /></DataProvider>;
}

/** Everyone else sees an ordinary missing page. The API refuses them too. */
function AdminsOnly() {
  const { user } = useAuth();
  return user?.role === 'admin' ? <Outlet /> : <main className="mx-auto max-w-2xl px-5 py-16"><NotFound /></main>;
}

function NotFound() {
  return (
    <EmptyState className="py-16" object="suitcase" title="This page does not exist" action={<ButtonLink to="/home">Go to Home</ButtonLink>}>
      <title>Page not found | DreamPocket</title>
      The link may be old, or the address may have a typo.
    </EmptyState>
  );
}
