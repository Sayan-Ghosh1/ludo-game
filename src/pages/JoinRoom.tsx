import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Globe, KeyRound, RefreshCw, Users } from 'lucide-react';
import { AppRoute, GameRoom } from '../types/ludo';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../contexts/SoundContext';
import { ErrorBanner } from '../components/common/ErrorBanner';
import {
  fetchOpenPublicRooms,
  findOrCreatePublicRoom,
  joinRoomByCode,
} from '../services/roomService';
import { formatRelativeTime, normalizeRoomCode } from '../utils/format';
import { FriendlyError, mapSupabaseError } from '../utils/errorMessages';

interface JoinRoomProps {
  initialCode?: string;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function JoinRoom({ initialCode = '', onNavigate, onNotify }: JoinRoomProps) {
  const { nickname, setNicknameLocal, ensureAuthenticated, setShowSetupModal } = useAuth();
  const { playSound } = useSound();

  const [code, setCode] = useState<string>(normalizeRoomCode(initialCode));
  const [joining, setJoining] = useState(false);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [publicRooms, setPublicRooms] = useState<Array<GameRoom & { player_count: number }>>([]);
  const [error, setError] = useState<FriendlyError | null>(null);

  const loadPublicRooms = useCallback(async () => {
    setLoadingRooms(true);
    try {
      const rooms = await fetchOpenPublicRooms();
      setPublicRooms(rooms);
    } catch {
      setPublicRooms([]);
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    loadPublicRooms();
  }, [loadPublicRooms]);

  const joinTargetCode = async (targetCode: string) => {
    const clean = normalizeRoomCode(targetCode);
    if (clean.length !== 6) {
      setError({ message: 'Please enter a valid 6-character room code.' });
      return;
    }
    playSound('click');
    setJoining(true);
    setError(null);
    try {
      const cleanName = nickname.trim() || 'Player';
      await ensureAuthenticated(cleanName);
      const room = await joinRoomByCode(clean, cleanName);
      onNotify('Joined room', `Connected to room ${room.code}.`, 'success');
      if (room.status === 'playing' || room.status === 'finished') {
        onNavigate({ page: 'game', roomCode: room.code });
      } else {
        onNavigate({ page: 'lobby', roomCode: room.code });
      }
    } catch (err) {
      const mapped = mapSupabaseError(err);
      setError(mapped);
      if (mapped.needsSetup) setShowSetupModal(true);
    } finally {
      setJoining(false);
    }
  };

  const handleQuickMatch = async () => {
    if (joining) return;
    playSound('click');
    setJoining(true);
    setError(null);
    try {
      const cleanName = nickname.trim() || 'Player';
      await ensureAuthenticated(cleanName);
      const room = await findOrCreatePublicRoom(cleanName, 4);
      onNotify('Matchmaking ready', `Entered public lobby ${room.code}.`, 'success');
      onNavigate({ page: 'lobby', roomCode: room.code });
    } catch (err) {
      const mapped = mapSupabaseError(err);
      setError(mapped);
      if (mapped.needsSetup) setShowSetupModal(true);
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="ambient-stage">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </button>

        <div>
          <h1 className="font-display text-3xl sm:text-[2.25rem] font-medium tracking-[-0.015em] text-white leading-tight">
            Join a Room
          </h1>
          <p className="font-body text-sm sm:text-[15px] text-[#A1A1AA] mt-2 leading-relaxed">
            Enter a friend’s 6-character invite code or choose an open public table below.
          </p>
        </div>

        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          onOpenSetup={() => setShowSetupModal(true)}
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            joinTargetCode(code);
          }}
          className="surface-card rounded-2xl p-6 space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="join-nickname" className="block text-xs font-medium text-[#A1A1AA] mb-2">
                Your Nickname
              </label>
              <input
                id="join-nickname"
                type="text"
                required
                maxLength={24}
                value={nickname}
                onChange={(e) => setNicknameLocal(e.target.value)}
                placeholder="Enter nickname"
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A0A] border border-white/[0.09] text-white placeholder-[#71717A] text-sm focus:outline-none focus:border-white/30 transition-colors"
              />
            </div>

            <div>
              <label htmlFor="join-code" className="block text-xs font-medium text-[#A1A1AA] mb-2">
                6-Character Room Code
              </label>
              <input
                id="join-code"
                type="text"
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
                placeholder="e.g. K7M4PX"
                className="w-full px-4 py-3 rounded-xl bg-[#0A0A0A] border border-white/[0.09] text-[#E2C99A] font-mono text-base font-semibold tracking-[0.22em] uppercase placeholder:tracking-normal placeholder:font-ui placeholder:font-normal placeholder:text-[#71717A] focus:outline-none focus:border-white/30 transition-colors"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={joining || code.length !== 6}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-semibold text-sm transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {joining ? 'Joining...' : 'Join with Code'}
            </button>

            <button
              type="button"
              onClick={handleQuickMatch}
              disabled={joining}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white font-medium text-sm transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-4 h-4 text-[#E2C99A]" />
              Auto-Match Public Game
            </button>
          </div>
        </form>

        <div className="surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-xl font-medium tracking-[-0.01em] text-white">Open Public Rooms</h2>
              <p className="font-body text-[13px] text-[#71717A] mt-0.5">
                Live waiting tables available for instant matchmaking.
              </p>
            </div>
            <button
              type="button"
              onClick={loadPublicRooms}
              disabled={loadingRooms}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.08] text-xs font-medium text-zinc-200 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {publicRooms.length === 0 ? (
            <div className="rounded-xl bg-[#0A0A0A] border border-white/[0.06] p-7 text-center space-y-1.5">
              <p className="font-ui text-sm text-zinc-200 font-medium">No open public rooms right now</p>
              <p className="font-body text-xs text-[#71717A]">
                Click “Auto-Match Public Game” above to open a new public table for others to join.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {publicRooms.map((r) => (
                <div key={r.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono font-semibold text-[#E2C99A] tracking-wider">
                        {r.code}
                      </span>
                      <span className="font-body text-xs text-[#71717A]">
                        · Created {formatRelativeTime(r.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-numeric text-xs text-[#A1A1AA] mt-1">
                      <Users className="w-3.5 h-3.5 text-[#71717A]" />
                      {r.player_count} / {r.max_players} players joined
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={joining}
                    onClick={() => joinTargetCode(r.code)}
                    className="px-4 py-2 rounded-full bg-white hover:bg-zinc-200 text-[#050505] text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Join Table
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
