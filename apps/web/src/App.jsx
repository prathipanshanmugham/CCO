import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, MemoryRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { ToastProvider } from './components/ui.jsx';
import { SessionProvider } from './lib/session.jsx';
import HomePage from './features/home/HomePage.jsx';

// Everything except the home page loads on demand, so the website opens fast on phones.
const StudioPage = lazy(() => import('./features/studio/StudioPage.jsx'));
const TrackPage = lazy(() => import('./features/track/TrackPage.jsx'));
const TrackLookup = lazy(() => import('./features/track/TrackPage.jsx').then((m) => ({ default: m.TrackLookup })));
const LoginPage = lazy(() => import('./console/Layout.jsx').then((m) => ({ default: m.LoginPage })));
const ConsoleLayout = lazy(() => import('./console/Layout.jsx').then((m) => ({ default: m.ConsoleLayout })));
const Dashboard = lazy(() => import('./console/Dashboard.jsx'));
const QuotesPage = lazy(() => import('./console/Quotes.jsx'));
const QuoteDetail = lazy(() => import('./console/QuoteDetail.jsx'));
const UsersPage = lazy(() => import('./console/Users.jsx'));
const AiPage = lazy(() => import('./console/AiPage.jsx'));
const SettingsPage = lazy(() => import('./console/Settings.jsx'));

function ScrollToHash() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) { setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); return; }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

const Loading = () => <div className="center-screen"><span className="spin" role="status" aria-label="Loading" /></div>;

// The preview build runs inside a sandboxed page, so it keeps its routes in memory instead of the address bar.
const Router = __PREVIEW__ ? MemoryRouter : BrowserRouter;

// Only the staff pages ask the server who is signed in; the public website never does.
const StaffSession = () => <SessionProvider><Outlet /></SessionProvider>;

export default function App() {
  return (
    <ToastProvider>
      <Router>
        <ScrollToHash />
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<HomePage brand="CLELIA" />} />
            <Route path="/scorpling" element={<HomePage brand="SCORPLING" />} />
            <Route path="/studio" element={<StudioPage brand="CLELIA" />} />
            <Route path="/scorpling/studio" element={<StudioPage brand="SCORPLING" />} />
            <Route path="/track" element={<TrackLookup />} />
            <Route path="/track/:ref" element={<TrackPage />} />
            <Route element={<StaffSession />}>
              <Route path="/staff/login" element={<LoginPage />} />
              <Route path="/staff" element={<ConsoleLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="quotes" element={<QuotesPage />} />
                <Route path="quotes/:id" element={<QuoteDetail />} />
                <Route path="users" element={<UsersPage />} />
                <Route path="ai" element={<AiPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </Router>
    </ToastProvider>
  );
}
