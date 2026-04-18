import { lazy, Suspense, useEffect, useMemo, useRef } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useProfileStore } from '@/store/profileStore';
import { useRoomStore } from '@/store/roomStore';
import { useGameStore } from '@/store/gameStore';
import { leaveRoom as realtimeLeaveRoom } from '@/lib/realtime';

const HomePage = lazy(() => import('@/pages/HomePage'));
const LobbyPage = lazy(() => import('@/pages/LobbyPage'));
const GamePage = lazy(() => import('@/pages/GamePage'));
const ProfilePage = lazy(() => import('@/pages/ProfilePage'));
const RoomPage = lazy(() => import('@/pages/RoomPage'));

import ProfileSetup from '@/components/profile/ProfileSetup';
import Toast from '@/components/ui/Toast';
import ErrorBoundary from '@/components/ui/ErrorBoundary';

function PageSpinner() {
  return (
    <div className="flex items-center justify-center h-full bg-[#0f3d25]">
      <div className="w-8 h-8 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function isSessionPath(pathname: string) {
  return pathname.startsWith('/room/') || pathname.startsWith('/game/');
}

function SessionLifecycle() {
  const location = useLocation();
  const previousPathRef = useRef(location.pathname);
  const { profile } = useProfileStore();
  const room = useRoomStore((state) => state.room);

  useEffect(() => {
    const previousPath = previousPathRef.current;
    const currentPath = location.pathname;
    previousPathRef.current = currentPath;

    if (!room || !profile) return;
    if (!isSessionPath(previousPath) || isSessionPath(currentPath)) return;

    void realtimeLeaveRoom(room.code, profile.id).finally(() => {
      useRoomStore.getState().clearRoom();
      useGameStore.getState().endGame();
    });
  }, [location.pathname, room, profile]);

  return null;
}

function AnimatedRoutes() {
  const location = useLocation();
  const routes = useMemo(() => (
    <Routes location={location} key={location.pathname}>
      <Route path="/" element={<HomePage />} />
      <Route path="/lobby/:gameId" element={<LobbyPage />} />
      <Route path="/game/:gameId" element={<GamePage />} />
      <Route path="/room/:code" element={<RoomPage />} />
      <Route path="/profile" element={<ProfilePage />} />
    </Routes>
  ), [location]);

  return <AnimatePresence mode="wait">{routes}</AnimatePresence>;
}

export default function App() {
  const { profile, isSetupComplete, initProfile } = useProfileStore();

  useEffect(() => {
    initProfile();
  }, [initProfile]);

  if (!isSetupComplete || !profile) {
    return <ProfileSetup />;
  }

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <SessionLifecycle />
        <Toast />

        <Suspense fallback={<PageSpinner />}>
          <AnimatedRoutes />
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
