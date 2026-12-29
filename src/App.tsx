import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ui/ToastContainer';
import { CustomCursor } from './components/ui/CustomCursor';
import { Navbar } from './components/layout/Navbar';
import { AuthPage } from './pages/AuthPage';

// Lazy-load heavier sections & game modules for optimal initial paint
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const GamesLobbyPage = lazy(() =>
  import('./pages/GamesLobbyPage').then((m) => ({ default: m.GamesLobbyPage }))
);
const SpectatorPage = lazy(() =>
  import('./pages/SpectatorPage').then((m) => ({ default: m.SpectatorPage }))
);
const RoomPage = lazy(() => import('./pages/RoomPage').then((m) => ({ default: m.RoomPage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((m) => ({ default: m.AdminPage })));

const PageLoader: React.FC = () => (
  <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
    <div className="flex flex-col items-center gap-3">
      <span className="h-7 w-7 rounded-full border-2 border-white/15 border-t-electric-violet animate-spin" />
      <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-white/40">
        Loading HS CREATION
      </span>
    </div>
  </div>
);

const ProtectedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/auth" replace />;
  return (
    <>
      <Navbar />
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </>
  );
};

const AdminGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/auth" replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return (
    <>
      <Navbar />
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </>
  );
};

const AuthGate: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to="/" replace />;
  return <AuthPage />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <div className="hs-grain" aria-hidden="true" />
          <CustomCursor />
          <Routes>
            <Route path="/auth" element={<AuthGate />} />
            <Route
              path="/"
              element={
                <ProtectedShell>
                  <HomePage />
                </ProtectedShell>
              }
            />
            <Route
              path="/games"
              element={
                <ProtectedShell>
                  <GamesLobbyPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/spectator"
              element={
                <ProtectedShell>
                  <SpectatorPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/room/:code"
              element={
                <ProtectedShell>
                  <RoomPage />
                </ProtectedShell>
              }
            />
            <Route
              path="/admin"
              element={
                <AdminGate>
                  <AdminPage />
                </AdminGate>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
};

export default App;
