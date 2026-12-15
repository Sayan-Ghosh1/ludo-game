import React, { useEffect } from 'react';
import { Crown, LogOut, Play, Users, Wifi, WifiOff } from 'lucide-react';
import { AppRoute } from '../types/ludo';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../contexts/SoundContext';
import { useRealtimeRoom } from '../hooks/useRealtimeRoom';
import { COLOR_META } from '../lib/ludoRules';
import { Avatar } from '../components/common/Avatar';
import { ConnectionBadge } from '../components/common/ConnectionBadge';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { ColorPicker } from '../components/lobby/ColorPicker';
import { RoomCodeCard } from '../components/lobby/RoomCodeCard';

interface LobbyProps {
  roomCode: string;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function Lobby({ roomCode, onNavigate, onNotify }: LobbyProps) {
  const { userId, nickname, setShowSetupModal } = useAuth();
  const { playSound } = useSound();

  const {
    room,
    players,
    onlineUserIds,
    connectionState,
    loading,
    error,
    clearError,
    actionBusy,
    reconcile,
    handleSelectColor,
    handleStartGame,
    handleLeaveRoom,
  } = useRealtimeRoom(roomCode, userId, nickname);

  useEffect(() => {
    if (room?.status === 'playing' || room?.status === 'finished') {
      onNavigate({ page: 'game', roomCode: room.code });
    }
  }, [onNavigate, room?.code, room?.status]);

  const currentPlayer = players.find((p) => p.user_id === userId);
  const isHost = Boolean(room && userId && room.host_id === userId);
  const takenColors = players.filter((p) => p.user_id !== userId).map((p) => p.color);
  const canStart = isHost && players.length >= 2 && !actionBusy;

  const onLeave = async () => {
    playSound('click');
    await handleLeaveRoom();
    onNavigate({ page: 'home' });
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-3">
        <div className="w-7 h-7 border-2 border-white/80 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-[#A1A1AA]">Connecting to lobby {roomCode}...</p>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-14 space-y-5">
        <ErrorBanner
          error={error ?? { message: 'Room not found or no longer active.' }}
          onOpenSetup={() => setShowSetupModal(true)}
        />
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="px-5 py-2.5 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white text-sm font-medium cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="ambient-stage">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-[2.25rem] font-medium tracking-[-0.015em] text-white leading-tight">
              Waiting Lobby
            </h1>
            <div className="flex flex-wrap items-center gap-2.5 font-ui text-xs text-[#A1A1AA] mt-1.5">
              <span>{room.mode === 'private' ? 'Private Room' : 'Public Matchmaking'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-numeric">
                {players.length} of {room.max_players} Players
              </span>
              <span aria-hidden="true">·</span>
              <ConnectionBadge state={connectionState} onRetry={reconcile} />
            </div>
          </div>

          <button
            type="button"
            onClick={onLeave}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#141414] hover:bg-rose-950/50 hover:border-rose-500/30 hover:text-rose-200 border border-white/[0.1] text-zinc-300 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Leave Room
          </button>
        </div>

        <ErrorBanner
          error={error}
          onDismiss={clearError}
          onOpenSetup={() => setShowSetupModal(true)}
        />

        <RoomCodeCard
          code={room.code}
          onNotify={(title, desc) => onNotify(title, desc, 'success')}
        />

        {currentPlayer && (
          <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-medium text-white">Your Token Color</h2>
              <span className="font-ui text-xs text-[#71717A]">Duplicate colors are locked</span>
            </div>
            <ColorPicker
              selectedColor={currentPlayer.color}
              takenColors={takenColors}
              disabled={actionBusy}
              onSelect={(c) => {
                playSound('click');
                handleSelectColor(c);
              }}
            />
          </div>
        )}

        <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-lg font-medium text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-[#E2C99A]" />
              <span>Players</span>
              <span className="font-numeric text-sm text-[#A1A1AA]">
                ({players.length}/{room.max_players})
              </span>
            </h2>
            <span className="font-ui text-xs text-[#71717A]">
              {players.length < 2 ? 'Waiting for at least 1 more player...' : 'Ready to start'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {players.map((p) => {
              const meta = COLOR_META[p.color];
              const isOnline = onlineUserIds.has(p.user_id) || p.user_id === userId;
              const isPlayerHost = p.user_id === room.host_id;
              return (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0A0A0A] border border-white/[0.07]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar nickname={p.nickname} color={p.color} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-ui font-semibold text-sm text-white truncate">
                          {p.nickname}
                        </span>
                        {p.user_id === userId && (
                          <span className="font-ui text-xs text-[#E2C99A] font-medium">(You)</span>
                        )}
                        {isPlayerHost && (
                          <Crown className="w-3.5 h-3.5 text-[#E2C99A] shrink-0" aria-label="Host" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 font-ui text-xs text-[#71717A] mt-0.5">
                        <span className={`font-medium ${meta.textClass}`}>{meta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{isOnline ? 'Connected' : 'Reconnecting'}</span>
                      </div>
                    </div>
                  </div>

                  {isOnline ? (
                    <Wifi className="w-4 h-4 text-emerald-400 shrink-0" aria-label="Online" />
                  ) : (
                    <WifiOff className="w-4 h-4 text-zinc-600 shrink-0" aria-label="Offline" />
                  )}
                </div>
              );
            })}

            {Array.from({ length: Math.max(0, room.max_players - players.length) }).map((_, i) => (
              <div
                key={`empty-${i}`}
                className="flex items-center justify-center p-3.5 rounded-xl border border-dashed border-white/[0.08] text-xs text-[#71717A]"
              >
                Open Seat · Share code {room.code}
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[#A1A1AA]">
            {isHost
              ? players.length < 2
                ? 'Invite at least one friend to enable Start Game.'
                : 'Everyone is seated. Launch the match whenever you are ready.'
              : 'Waiting for the room host to start the match...'}
          </p>

          {isHost && (
            <button
              type="button"
              disabled={!canStart}
              onClick={() => {
                playSound('click');
                handleStartGame();
              }}
              className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-semibold text-sm transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              {actionBusy ? 'Starting...' : 'Start Game'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
