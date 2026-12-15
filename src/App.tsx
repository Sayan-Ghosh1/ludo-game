import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppRoute, ToastMessage } from './types/ludo';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SoundProvider } from './contexts/SoundContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { ToastContainer } from './components/common/ToastContainer';
import { SupabaseSetupModal } from './components/common/SupabaseSetupModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Home } from './pages/Home';
import { LudoHome } from './pages/LudoHome';
import { CreateRoom } from './pages/CreateRoom';
import { JoinRoom } from './pages/JoinRoom';
import { Lobby } from './pages/Lobby';
import { Game } from './pages/Game';
import { LocalGame } from './pages/LocalGame';
import { HowToPlay } from './pages/HowToPlay';
import { Stats } from './pages/Stats';
import { CarromHome } from './pages/Carrom/CarromHome';
import { CarromLobby } from './pages/Carrom/CarromLobby';
import { CarromGame } from './pages/Carrom/CarromGame';
import { fetchRoomByCode, findOrCreatePublicRoom } from './services/roomService';
import { fetchCarromRoomByCode } from './services/carromService';
import { normalizeRoomCode } from './utils/format';
import { mapSupabaseError } from './utils/errorMessages';

function AppShell() {
  const {
    userId,
    nickname,
    ensureAuthenticated,
    showSetupModal,
    setShowSetupModal,
  } = useAuth();

  const [route, setRoute] = useState<AppRoute>({ page: 'home' });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback(
    (
      title: string,
      description?: string,
      tone: ToastMessage['tone'] = 'info'
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((next: AppRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const url = new URL(window.location.href);
      if (next.page === 'lobby' || next.page === 'game') {
        url.searchParams.delete('game');
        url.searchParams.set('room', next.roomCode);
        url.searchParams.set('view', next.page);
      } else if (next.page === 'carrom-lobby') {
        url.searchParams.set('game', 'carrom');
        url.searchParams.set('room', next.roomCode);
        url.searchParams.set('view', 'lobby');
      } else if (next.page === 'carrom-game' && next.mode === 'online' && next.roomCode) {
        url.searchParams.set('game', 'carrom');
        url.searchParams.set('room', next.roomCode);
        url.searchParams.set('view', 'game');
      } else {
        url.searchParams.delete('game');
        url.searchParams.delete('room');
        url.searchParams.delete('view');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore SecurityError in restricted iframe environments
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramCode = normalizeRoomCode(params.get('room') ?? '');
    const gameParam = params.get('game');
    if (paramCode.length !== 6) return;

    let cancelled = false;
    async function restoreFromUrl() {
      if (gameParam === 'carrom') {
        try {
          const fetched = await fetchCarromRoomByCode(paramCode);
          if (cancelled) return;
          if (!fetched) {
            setRoute({ page: 'carrom', initialCode: paramCode });
            return;
          }
          const alreadyMember = Boolean(
            userId && fetched.players.some((p) => p.user_id === userId)
          );
          if (alreadyMember) {
            if (fetched.room.status === 'waiting') {
              setRoute({ page: 'carrom-lobby', roomCode: fetched.room.code });
            } else {
              setRoute({
                page: 'carrom-game',
                mode: 'online',
                roomCode: fetched.room.code,
              });
            }
          } else {
            setRoute({ page: 'carrom', initialCode: paramCode });
          }
        } catch {
          if (!cancelled) setRoute({ page: 'carrom', initialCode: paramCode });
        }
        return;
      }

      try {
        const fetched = await fetchRoomByCode(paramCode);
        if (cancelled) return;
        if (!fetched) {
          setRoute({ page: 'join', initialCode: paramCode });
          return;
        }
        const alreadyMember = Boolean(
          userId && fetched.players.some((p) => p.user_id === userId)
        );
        if (alreadyMember) {
          setRoute({
            page: fetched.room.status === 'waiting' ? 'lobby' : 'game',
            roomCode: fetched.room.code,
          });
        } else {
          setRoute({ page: 'join', initialCode: paramCode });
        }
      } catch {
        if (!cancelled) setRoute({ page: 'join', initialCode: paramCode });
      }
    }

    restoreFromUrl();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const handleQuickPlay = async () => {
    try {
      await ensureAuthenticated(nickname);
      const room = await findOrCreatePublicRoom(nickname.trim() || 'Player', 4);
      notify('Matched into public room', `Room code ${room.code}`, 'success');
      navigate({ page: 'lobby', roomCode: room.code });
    } catch (err) {
      const mapped = mapSupabaseError(err);
      notify('Unable to start online match', mapped.message, 'error');
      if (mapped.needsSetup) setShowSetupModal(true);
    }
  };

  const isImmersiveGame =
    route.page === 'game' || route.page === 'local' || route.page === 'carrom-game';
  const routeKey =
    route.page === 'lobby' || route.page === 'game' || route.page === 'carrom-lobby'
      ? `${route.page}-${route.roomCode}`
      : route.page === 'carrom-game'
        ? `carrom-game-${route.mode}-${route.roomCode ?? route.difficulty ?? 'local'}`
        : route.page;

  return (
    <div className="min-h-screen flex flex-col bg-[#050505] text-white">
      <Navbar
        currentPage={route.page}
        onNavigate={navigate}
        onQuickPlay={handleQuickPlay}
      />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={routeKey}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            {route.page === 'home' && <Home onNavigate={navigate} onNotify={notify} />}
            {route.page === 'ludo' && <LudoHome onNavigate={navigate} onNotify={notify} />}
            {route.page === 'create' && <CreateRoom onNavigate={navigate} onNotify={notify} />}
            {route.page === 'join' && (
              <JoinRoom
                initialCode={route.initialCode}
                onNavigate={navigate}
                onNotify={notify}
              />
            )}
            {route.page === 'lobby' && (
              <Lobby roomCode={route.roomCode} onNavigate={navigate} onNotify={notify} />
            )}
            {route.page === 'game' && (
              <Game roomCode={route.roomCode} onNavigate={navigate} onNotify={notify} />
            )}
            {route.page === 'local' && <LocalGame onNavigate={navigate} onNotify={notify} />}
            {route.page === 'rules' && <HowToPlay onNavigate={navigate} />}
            {route.page === 'stats' && <Stats onNavigate={navigate} />}
            {route.page === 'carrom' && (
              <CarromHome
                initialCode={route.initialCode}
                onNavigate={navigate}
                onNotify={notify}
              />
            )}
            {route.page === 'carrom-lobby' && (
              <CarromLobby
                roomCode={route.roomCode}
                onNavigate={navigate}
                onNotify={notify}
              />
            )}
            {route.page === 'carrom-game' && (
              <CarromGame
                mode={route.mode}
                roomCode={route.roomCode}
                difficulty={route.difficulty}
                strikerColor={route.strikerColor}
                onNavigate={navigate}
                onNotify={notify}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {!isImmersiveGame && <Footer onNavigate={navigate} />}

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <SupabaseSetupModal open={showSetupModal} onClose={() => setShowSetupModal(false)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SoundProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </SoundProvider>
    </ErrorBoundary>
  );
}
