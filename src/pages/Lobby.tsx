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

  // Automatically enter Game screen when host starts the match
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
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-400">Connecting to lobby {roomCode}...</p>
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
          className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold cursor-pointer"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Waiting Lobby
          </h1>
          <div className="flex items-center gap-2.5 text-xs text-slate-400 mt-1">
            <span>{room.mode === 'private' ? 'Private Room' : 'Public Matchmaking'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {players.length} of {room.max_players} Players Joined
            </span>
            <span aria-hidden="true">·</span>
            <ConnectionBadge state={connectionState} onRetry={reconcile} />
          </div>
        </div>

        <button
          type="button"
          onClick={onLeave}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800/90 hover:bg-rose-950/70 hover:text-rose-200 border border-slate-700/80 text-slate-300 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Leave Room
        </button>
      </div>

      <ErrorBanner
        error={error}
        onDismiss={clearError}
        onOpenSetup={() => setShowSetupModal(true)}
      />

      {/* Room Code & Share Invite */}
      <RoomCodeCard
        code={room.code}
        onNotify={(title, desc) => onNotify(title, desc, 'success')}
      />

      {/* Color Selection */}
      {currentPlayer && (
        <div className="rounded-2xl bg-[#121A2C] border border-slate-800 p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-white">Your Token Color</h2>
            <span className="text-xs text-slate-400">Duplicate colors are locked</span>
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

      {/* Joined Players Roster */}
      <div className="rounded-2xl bg-[#121A2C] border border-slate-800 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Users className="w-4.5 h-4.5 text-amber-400" />
            Players ({players.length}/{room.max_players})
          </h2>
          <span className="text-xs text-slate-400">
            {players.length < 2 ? 'Waiting for at least 1 more player...' : 'Ready to launch'}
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
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0D1424] border border-slate-800/90"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar nickname={p.nickname} color={p.color} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-sm text-white truncate">
                        {p.nickname}
                      </span>
                      {p.user_id === userId && (
                        <span className="text-xs text-amber-400 font-medium">(You)</span>
                      )}
                      {isPlayerHost && (
                        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-label="Host" />
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
                      <span className={`font-medium ${meta.textClass}`}>{meta.label}</span>
                      <span aria-hidden="true">·</span>
                      <span>{isOnline ? 'Connected' : 'Reconnecting'}</span>
                    </div>
                  </div>
                </div>

                {isOnline ? (
                  <Wifi className="w-4 h-4 text-emerald-400 shrink-0" aria-label="Online" />
                ) : (
                  <WifiOff className="w-4 h-4 text-slate-500 shrink-0" aria-label="Offline" />
                )}
              </div>
            );
          })}

          {/* Open seat placeholders */}
          {Array.from({ length: Math.max(0, room.max_players - players.length) }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="flex items-center justify-center p-3.5 rounded-xl border border-dashed border-slate-800 text-xs text-slate-500"
            >
              Open Seat — Share code {room.code}
            </div>
          ))}
        </div>
      </div>

      {/* Host Start Controls */}
      <div className="rounded-2xl bg-[#121A2C] border border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-sm text-slate-300">
          {isHost
            ? players.length < 2
              ? 'Invite at least one friend to enable Start Game.'
              : 'Everyone is seated. Start the match whenever you are ready.'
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
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            {actionBusy ? 'Starting...' : 'Start Game'}
          </button>
        )}
      </div>
    </div>
  );
}
