import React, { useState } from 'react';
import { ArrowLeft, Globe, Lock, PlusCircle } from 'lucide-react';
import { AppRoute, PlayerColor, RoomMode } from '../types/ludo';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../contexts/SoundContext';
import { ColorPicker } from '../components/lobby/ColorPicker';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { createRoom } from '../services/roomService';
import { FriendlyError, mapSupabaseError } from '../utils/errorMessages';

interface CreateRoomProps {
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function CreateRoom({ onNavigate, onNotify }: CreateRoomProps) {
  const { nickname, setNicknameLocal, ensureAuthenticated, setShowSetupModal } = useAuth();
  const { playSound } = useSound();

  const [mode, setMode] = useState<RoomMode>('private');
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [color, setColor] = useState<PlayerColor>('red');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    playSound('click');
    setError(null);
    setSubmitting(true);

    try {
      const cleanName = nickname.trim() || 'Player';
      await ensureAuthenticated(cleanName);
      const room = await createRoom({
        mode,
        maxPlayers,
        color,
        nickname: cleanName,
      });
      onNotify('Room created', `Share code ${room.code} with your friends.`, 'success');
      onNavigate({ page: 'lobby', roomCode: room.code });
    } catch (err) {
      const mapped = mapSupabaseError(err);
      setError(mapped);
      if (mapped.needsSetup) setShowSetupModal(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ambient-stage">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-6">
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
            Create a Game Room
          </h1>
          <p className="font-body text-sm sm:text-[15px] text-[#A1A1AA] mt-2 leading-relaxed">
            Configure your table, pick your starting color, and share your 6-character code.
          </p>
        </div>

        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          onOpenSetup={() => setShowSetupModal(true)}
        />

        <form onSubmit={handleSubmit} className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <label htmlFor="create-nickname" className="block text-xs font-medium text-[#A1A1AA] mb-2">
              Your Nickname
            </label>
            <input
              id="create-nickname"
              type="text"
              required
              maxLength={24}
              value={nickname}
              onChange={(e) => setNicknameLocal(e.target.value)}
              placeholder="Enter your display name"
              className="w-full px-4 py-3 rounded-xl bg-[#0A0A0A] border border-white/[0.09] text-white placeholder-[#71717A] text-sm focus:outline-none focus:border-white/30 transition-colors"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#A1A1AA] mb-2">Room Access</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setMode('private')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  mode === 'private'
                    ? 'bg-[#181818] border-white/35 text-white'
                    : 'bg-[#0A0A0A] border-white/[0.08] text-zinc-400 hover:border-white/[0.16]'
                }`}
              >
                <div className="flex items-center gap-2 font-ui font-semibold text-sm text-white">
                  <Lock className="w-4 h-4 text-[#E2C99A]" />
                  Private Room
                </div>
                <p className="font-body text-[13px] text-[#71717A] mt-1.5 leading-relaxed">
                  Only friends with your 6-character code or invite link can join.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setMode('public')}
                className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  mode === 'public'
                    ? 'bg-[#181818] border-white/35 text-white'
                    : 'bg-[#0A0A0A] border-white/[0.08] text-zinc-400 hover:border-white/[0.16]'
                }`}
              >
                <div className="flex items-center gap-2 font-ui font-semibold text-sm text-white">
                  <Globe className="w-4 h-4 text-[#E2C99A]" />
                  Public Matchmaking
                </div>
                <p className="font-body text-[13px] text-[#71717A] mt-1.5 leading-relaxed">
                  Listed in open rooms so online players can join automatically.
                </p>
              </button>
            </div>
          </div>

          <div>
            <span className="block font-ui text-xs font-medium tracking-[0.02em] text-[#A1A1AA] mb-2">Maximum Players</span>
            <div className="grid grid-cols-3 gap-3">
              {[2, 3, 4].map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => setMaxPlayers(count)}
                  className={`py-3 px-4 rounded-xl border font-numeric font-medium text-sm transition-all cursor-pointer ${
                    maxPlayers === count
                      ? 'bg-[#181818] border-white/35 text-white'
                      : 'bg-[#0A0A0A] border-white/[0.08] text-zinc-400 hover:border-white/[0.16] hover:text-white'
                  }`}
                >
                  {count} Players
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block font-ui text-xs font-medium tracking-[0.02em] text-[#A1A1AA] mb-2">Select Your Color</span>
            <ColorPicker selectedColor={color} onSelect={setColor} />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-semibold text-sm transition-colors disabled:opacity-60 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            {submitting ? 'Creating Room...' : 'Create Room & Open Lobby'}
          </button>
        </form>
      </div>
    </div>
  );
}
