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
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'home' })}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </button>

      <div>
        <h1 className="font-display text-3xl font-bold text-white">Create a Game Room</h1>
        <p className="text-sm text-slate-400 mt-1.5">
          Configure your table, pick your starting color, and share the generated 6-character code.
        </p>
      </div>

      <ErrorBanner
        error={error}
        onDismiss={() => setError(null)}
        onOpenSetup={() => setShowSetupModal(true)}
      />

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-[#121A2C] border border-slate-800 p-6 sm:p-8 space-y-6"
      >
        {/* Nickname */}
        <div>
          <label htmlFor="create-nickname" className="block text-sm font-semibold text-slate-200 mb-2">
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
            className="w-full px-4 py-3 rounded-xl bg-[#0B101B] border border-slate-700/80 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Room Mode */}
        <div>
          <span className="block text-sm font-semibold text-slate-200 mb-2">Room Access</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMode('private')}
              className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                mode === 'private'
                  ? 'bg-[#19253D] border-amber-400 text-white'
                  : 'bg-[#0B101B] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Lock className="w-4 h-4 text-amber-400" />
                Private Room
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Only friends with your 6-character code or invite link can join.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMode('public')}
              className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                mode === 'public'
                  ? 'bg-[#19253D] border-amber-400 text-white'
                  : 'bg-[#0B101B] border-slate-800 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Globe className="w-4 h-4 text-emerald-400" />
                Public Matchmaking
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Listed in open rooms so online players can join automatically.
              </p>
            </button>
          </div>
        </div>

        {/* Max Players */}
        <div>
          <span className="block text-sm font-semibold text-slate-200 mb-2">Maximum Players</span>
          <div className="grid grid-cols-3 gap-3">
            {[2, 3, 4].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => setMaxPlayers(count)}
                className={`py-3 px-4 rounded-xl border font-semibold text-sm tabular-nums transition-colors cursor-pointer ${
                  maxPlayers === count
                    ? 'bg-[#19253D] border-amber-400 text-amber-300'
                    : 'bg-[#0B101B] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {count} Players
              </button>
            ))}
          </div>
        </div>

        {/* Host Color */}
        <div>
          <span className="block text-sm font-semibold text-slate-200 mb-2">Select Your Color</span>
          <ColorPicker selectedColor={color} onSelect={setColor} />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
        >
          <PlusCircle className="w-4.5 h-4.5" />
          {submitting ? 'Creating Room...' : 'Create Room & Open Lobby'}
        </button>
      </form>
    </div>
  );
}
