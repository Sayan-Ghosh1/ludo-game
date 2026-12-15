import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  KeyRound,
  PlusCircle,
  Users,
} from 'lucide-react';
import { AppRoute } from '../../types/ludo';
import { CarromDifficulty, STRIKER_THEMES, StrikerColor } from '../../types/carrom';
import { useAuth } from '../../contexts/AuthContext';
import { useSound } from '../../contexts/SoundContext';
import { createCarromRoom, joinCarromRoomByCode } from '../../services/carromService';
import { ErrorBanner } from '../../components/common/ErrorBanner';
import { FriendlyError, mapSupabaseError } from '../../utils/errorMessages';
import { normalizeRoomCode } from '../../utils/format';

interface CarromHomeProps {
  initialCode?: string;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const DIFFICULTIES: Array<{ id: CarromDifficulty; label: string; desc: string }> = [
  { id: 'easy', label: 'Easy', desc: 'Relaxed shots with natural misses' },
  { id: 'medium', label: 'Medium', desc: 'Balanced angles and steady power' },
  { id: 'hard', label: 'Hard', desc: 'Strategic cuts, rebounds, and Queen plays' },
];

const STRIKER_OPTIONS: StrikerColor[] = ['ivory', 'obsidian', 'gold', 'crimson'];

export function CarromHome({ initialCode = '', onNavigate, onNotify }: CarromHomeProps) {
  const { nickname, setNicknameLocal, ensureAuthenticated, setShowSetupModal } = useAuth();
  const { playSound } = useSound();

  const [difficulty, setDifficulty] = useState<CarromDifficulty>('medium');
  const [strikerColor, setStrikerColor] = useState<StrikerColor>('ivory');
  const [joinCode, setJoinCode] = useState(normalizeRoomCode(initialCode));
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [joiningRoom, setJoiningRoom] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);

  const handleCreateOnlineRoom = async () => {
    if (creatingRoom) return;
    playSound('click');
    setError(null);
    setCreatingRoom(true);
    try {
      await ensureAuthenticated(nickname);
      const room = await createCarromRoom({
        mode: 'private',
        strikerColor,
        nickname: nickname.trim() || 'Player',
      });
      onNotify('Carrom room created', `Share code ${room.code} with your friend`, 'success');
      onNavigate({ page: 'carrom-lobby', roomCode: room.code });
    } catch (err) {
      const mapped = mapSupabaseError(err);
      setError(mapped);
      if (mapped.needsSetup) setShowSetupModal(true);
    } finally {
      setCreatingRoom(false);
    }
  };

  const handleJoinOnlineRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeRoomCode(joinCode);
    if (clean.length !== 6 || joiningRoom) return;

    playSound('click');
    setError(null);
    setJoiningRoom(true);
    try {
      await ensureAuthenticated(nickname);
      const room = await joinCarromRoomByCode(clean, nickname.trim() || 'Player');
      onNotify('Joined Carrom room', `Room ${room.code}`, 'success');
      onNavigate({
        page: room.status === 'waiting' ? 'carrom-lobby' : 'carrom-game',
        ...(room.status === 'waiting'
          ? { roomCode: room.code }
          : { mode: 'online' as const, roomCode: room.code }),
      } as AppRoute);
    } catch (err) {
      const mapped = mapSupabaseError(err);
      setError(mapped);
      if (mapped.needsSetup) setShowSetupModal(true);
    } finally {
      setJoiningRoom(false);
    }
  };

  return (
    <div className="ambient-stage">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                playSound('click');
                onNavigate({ page: 'home' });
              }}
              className="inline-flex items-center gap-1.5 font-ui text-xs font-medium text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Games
            </button>
            <h1 className="font-display text-3xl sm:text-5xl font-medium tracking-[-0.015em] text-white [text-wrap:balance]">
              Carrom Club
            </h1>
            <p className="font-body text-sm sm:text-base text-[#A1A1AA] max-w-2xl leading-relaxed">
              Authentic 19-coin wooden Carrom with realistic rebound physics, full Red Queen cover
              rules, real-time online multiplayer, and a physics-driven computer opponent.
            </p>
          </div>

          {/* Striker Finish Picker */}
          <div className="space-y-2 shrink-0">
            <span className="block font-ui text-xs font-medium text-[#A1A1AA]">
              Striker Finish · {STRIKER_THEMES[strikerColor].label}
            </span>
            <div className="flex items-center gap-2">
              {STRIKER_OPTIONS.map((key) => {
                const theme = STRIKER_THEMES[key];
                const selected = strikerColor === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      playSound('click');
                      setStrikerColor(key);
                    }}
                    title={theme.label}
                    aria-label={`Select ${theme.label} striker`}
                    className={`w-9 h-9 rounded-full p-0.5 transition-all cursor-pointer ${
                      selected
                        ? 'ring-2 ring-[#E2C99A] ring-offset-2 ring-offset-[#050505] scale-105'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className={`block w-full h-full rounded-full ${theme.swatchClass}`} />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {error && (
          <ErrorBanner
            error={error}
            onDismiss={() => setError(null)}
            onOpenSetup={() => setShowSetupModal(true)}
          />
        )}

        {/* Three Mode Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
          {/* Mode 1: Play vs Computer (AI Opponent) */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
            className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-6"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#181818] border border-white/[0.08] flex items-center justify-center text-[#E2C99A]">
                  <Bot className="w-5 h-5" />
                </div>
                <span className="font-ui text-xs text-[#71717A]">Offline Ready</span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-heading text-xl font-medium text-white">
                  Play with Computer
                </h2>
                <p className="font-body text-sm text-[#A1A1AA] leading-relaxed">
                  Face an autonomous AI that evaluates pockets, cut angles, obstacles, and Queen
                  covers using the live physics engine.
                </p>
              </div>

              <div className="space-y-2">
                <span className="block font-ui text-xs font-medium text-[#A1A1AA]">
                  Difficulty Level
                </span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0A0A0A] border border-white/[0.08] rounded-xl">
                  {DIFFICULTIES.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        playSound('click');
                        setDifficulty(d.id);
                      }}
                      className={`py-2 px-2 rounded-lg font-ui text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        difficulty === d.id
                          ? 'bg-white text-[#050505]'
                          : 'text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <p className="font-body text-xs text-[#71717A]">
                  {DIFFICULTIES.find((d) => d.id === difficulty)?.desc}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playSound('click');
                onNavigate({
                  page: 'carrom-game',
                  mode: 'ai',
                  difficulty,
                  strikerColor,
                });
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui font-semibold text-xs sm:text-[13px] transition-colors cursor-pointer whitespace-nowrap"
            >
              Start AI Match
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.section>

          {/* Mode 2: Play with Friends (Online Multiplayer) */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-6"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#181818] border border-white/[0.08] flex items-center justify-center text-[#E2C99A]">
                  <Users className="w-5 h-5" />
                </div>
                <span className="font-ui text-xs text-[#71717A]">2 Players · Real-Time</span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-heading text-xl font-medium text-white">
                  Play with Friends
                </h2>
                <p className="font-body text-sm text-[#A1A1AA] leading-relaxed">
                  Create a private table with a shareable link or join a friend’s room code with
                  live shot sync and reconnect support.
                </p>
              </div>

              {/* Display Name */}
              <div className="space-y-1.5">
                <label htmlFor="carrom-nick" className="block font-ui text-xs font-medium text-[#A1A1AA]">
                  Your Nickname
                </label>
                <input
                  id="carrom-nick"
                  type="text"
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNicknameLocal(e.target.value)}
                  placeholder="Enter display name..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0A] border border-white/[0.09] text-white placeholder-[#71717A] text-sm focus:outline-none focus:border-white/30 transition-colors"
                />
              </div>

              {/* Join by Room Code */}
              <form onSubmit={handleJoinOnlineRoom} className="space-y-1.5">
                <label htmlFor="carrom-code" className="block font-ui text-xs font-medium text-[#A1A1AA]">
                  Join Existing Room
                </label>
                <div className="flex gap-2">
                  <input
                    id="carrom-code"
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(normalizeRoomCode(e.target.value))}
                    placeholder="6-CHAR CODE"
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#0A0A0A] border border-white/[0.09] text-white placeholder-[#71717A] font-mono text-sm tracking-[0.18em] uppercase focus:outline-none focus:border-white/30 transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={joinCode.length !== 6 || joiningRoom}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white font-ui text-xs font-medium transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-[#E2C99A]" />
                    {joiningRoom ? 'Joining...' : 'Join'}
                  </button>
                </div>
              </form>
            </div>

            <button
              type="button"
              onClick={handleCreateOnlineRoom}
              disabled={creatingRoom}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#181818] hover:bg-[#242424] border border-white/[0.14] text-white font-ui font-semibold text-xs sm:text-[13px] transition-colors disabled:opacity-55 cursor-pointer whitespace-nowrap"
            >
              <PlusCircle className="w-4 h-4 text-[#E2C99A]" />
              {creatingRoom ? 'Creating Room...' : 'Create Private Room'}
            </button>
          </motion.section>

          {/* Mode 3: Local Multiplayer */}
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
            className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-6"
          >
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div className="w-10 h-10 rounded-xl bg-[#181818] border border-white/[0.08] flex items-center justify-center text-[#E2C99A]">
                  <Users className="w-5 h-5" />
                </div>
                <span className="font-ui text-xs text-[#71717A]">Same Device</span>
              </div>

              <div className="space-y-1.5">
                <h2 className="font-heading text-xl font-medium text-white">
                  Local Multiplayer
                </h2>
                <p className="font-body text-sm text-[#A1A1AA] leading-relaxed">
                  Play classic two-player Pass &amp; Play Carrom on one screen. Player 1 shoots
                  White coins from the bottom baseline, Player 2 shoots Black coins from the top.
                </p>
              </div>

              <div className="pt-2 border-t border-white/[0.06] space-y-2 text-xs text-[#A1A1AA] font-body">
                <p>White &amp; Black sides · 9 coins each + Red Queen (+3 pts)</p>
                <p>Full Queen cover rules and striker foul return penalties</p>
                <p>Instant rematch without reloading</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                playSound('click');
                onNavigate({
                  page: 'carrom-game',
                  mode: 'local',
                  strikerColor,
                });
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#181818] hover:bg-[#242424] border border-white/[0.14] text-white font-ui font-semibold text-xs sm:text-[13px] transition-colors cursor-pointer whitespace-nowrap"
            >
              Start Pass &amp; Play
              <ArrowRight className="w-4 h-4" />
            </button>
          </motion.section>
        </div>

        {/* Concise Rules Reference */}
        <section className="pt-4 border-t border-white/[0.07] grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
          <div className="space-y-1">
            <h3 className="font-heading text-base font-medium text-white">1. Aim &amp; Strike</h3>
            <p className="font-body text-[#A1A1AA] leading-relaxed">
              Position your striker along the baseline using the slider or tap, then pull back from
              the striker to set angle and power.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-heading text-base font-medium text-white">2. Red Queen (+3 Points)</h3>
            <p className="font-body text-[#A1A1AA] leading-relaxed">
              Pocket the Red Queen and immediately cover it with one of your own coins on the same
              or very next shot, otherwise it returns to center.
            </p>
          </div>
          <div className="space-y-1">
            <h3 className="font-heading text-base font-medium text-white">3. Fouls &amp; Winning</h3>
            <p className="font-body text-[#A1A1AA] leading-relaxed">
              Pocketing the striker is a foul that returns one of your pocketed coins and passes the
              turn. Clear all 9 of your coins with the Queen resolved to win.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
