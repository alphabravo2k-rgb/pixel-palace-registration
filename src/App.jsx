import { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import { Home } from './pages/Home';
import { Register } from './pages/Register';
import { NotFound } from './pages/NotFound';
import { AdminPreview } from './pages/AdminPreview';
import DraftRegistrations from './pages/admin/DraftRegistrations';
import { Footer } from './components/layout/Footer';
import { BootSequence } from './components/ui/BootSequence';
import { Terminal } from './utils/logger';
import { MatchCenterDashboard } from './match-center/presentation/pages/MatchCenterDashboard';
import { MatchCenterSpectator } from './match-center/presentation/pages/MatchCenterSpectator';
import { MatchCenterList } from './match-center/presentation/pages/MatchCenterList';

import { EsportsCommandPalette } from './components/common/EsportsCommandPalette';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import { Profile } from './pages/Profile';
import { PublicPlayerProfile } from './pages/PublicPlayerProfile';
import { PlayHub } from './pages/PlayHub';
import { TeamsHub } from './pages/TeamsHub';
import { TeamDetail } from './pages/TeamDetail';
import { AdminGuard } from './components/auth/AdminGuard';
import { AdminOps } from './pages/admin/AdminOps';
import { AuthPage } from './pages/AuthPage';
import { AuthNavBar } from './components/layout/AuthNavBar';
import { AuthGateModal } from './components/modals/AuthGateModal';

function App() {
  const [booting, setBooting] = useState(true);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);

  useEffect(() => {
    Terminal.boot();

    // Ctrl + K / Cmd + K listener
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsPaletteOpen(prev => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (booting) {
    return <BootSequence onComplete={() => setBooting(false)} />;
  }

  return (
    <AuthProvider>
      <Toaster position="top-center" />
      <div className="flex flex-col min-h-screen">
        <AuthNavBar />
        <AuthGateModal />
        <EsportsCommandPalette isOpen={isPaletteOpen} onClose={() => setIsPaletteOpen(false)} />
      <main className="flex-grow flex flex-col relative content-wrapper">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<AuthPage defaultTab="login" />} />
          <Route path="/register" element={<AuthPage defaultTab="register" />} />
          <Route path="/forgot-password" element={<AuthPage defaultTab="forgot" />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/player/:username" element={<PublicPlayerProfile />} />
          <Route path="/play" element={<PlayHub />} />
          <Route path="/teams" element={<TeamsHub />} />
          <Route path="/team/:id" element={<TeamDetail />} />
          <Route path="/register/:tournamentSlug" element={<Register />} />
          <Route path="/admin/preview/:tournamentSlug" element={<AdminGuard><AdminPreview /></AdminGuard>} />
          <Route path="/admin/drafts" element={<AdminGuard><DraftRegistrations /></AdminGuard>} />
          <Route path="/admin/match-center/:matchId" element={<AdminGuard><MatchCenterDashboard /></AdminGuard>} />
          <Route path="/match-center/:matchId" element={<MatchCenterSpectator />} />
          <Route path="/match-center" element={<MatchCenterList />} />
          <Route path="/admin/match-center" element={<AdminGuard><MatchCenterList isAdmin={true} /></AdminGuard>} />
          <Route path="/admin/ops" element={<AdminGuard><AdminOps /></AdminGuard>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
        <Footer />
      </div>
    </AuthProvider>
  );
}

export default App;
