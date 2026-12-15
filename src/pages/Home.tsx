import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  Dice5,
  Globe,
  KeyRound,
  PlusCircle,
  Users,
} from 'lucide-react';
import { AppRoute } from '../types/ludo';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../contexts/SoundContext';
import { ShowcaseBoard } from '../components/game/ShowcaseBoard';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { findOrCreatePublicRoom } from '../services/roomService';
import { FriendlyError, mapSupabaseError } from '../utils/errorMessages';

interface HomeProps {
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function Home({ onNavigate, onNotify }: HomeProps) {
  const {
    userId,
    authStatus,
    nickname,
    setNicknameLocal,
    saveNickname,
    ensureAuthenticated,
    retryAuth,
    authError,
    clearAuthError,
    setShowSetupModal,
  } = useAuth();
  const { playSound } = useSound();
  const [matching, setMatching] = useState(false);
  const [savingNick, setSavingNick] = useState(false);
  const [localError, setLocalError] = useState<FriendlyError | null>(null);

  const handleSaveNicknameInline = async () => {
    if (!nickname.trim() || savingNick) return;
    playSound('click');
    setSavingNick(true);
    try {
      const updated = await saveNickname(nickname);
      if (updated) {
        onNotify('Nickname saved', `Playing as ${updated.nickname}`, 'success');
      }
    } finally {
      setSavingNick(false);
    }
  };

  const handlePlayOnline = async () => {
    if (matching) return;
    playSound('click');
    setLocalError(null);
    setMatching(true);
    try {
      await ensureAuthenticated(nickname);
      const room = await findOrCreatePublicRoom(nickname.trim() || 'Player', 4);
      onNotify('Matched into public lobby', `Room code ${room.code}`, 'success');
      onNavigate({ page: 'lobby', roomCode: room.code });
    } catch (err) {
      const mapped = mapSupabaseError(err);
      setLocalError(mapped);
      if (mapped.needsSetup) setShowSetupModal(true);
    } finally {
      setMatching(false);
    }
  };

  const gameModes = [
    {
      title: 'Play Online',
      description: 'Jump straight into a synchronized real-time table with players worldwide.',
      icon: Globe,
      actionLabel: matching ? 'Matching...' : 'Quick Match',
      onClick: handlePlayOnline,
      disabled: matching,
    },
    {
      title: 'Play with Friends',
      description: 'Create a private room with a 6-character code and direct invitation link.',
      icon: Users,
      actionLabel: 'Create Room',
      onClick: () => {
        playSound('click');
        onNavigate({ page: 'create' });
      },
      disabled: false,
    },
    {
      title: 'Public Matchmaking',
      description: 'Enter a friend’s room code or browse open public tables ready to start.',
      icon: KeyRound,
      actionLabel: 'Browse & Join',
      onClick: () => {
        playSound('click');
        onNavigate({ page: 'join' });
      },
      disabled: false,
    },
    {
      title: 'Local Multiplayer',
      description: 'Gather 2 to 4 players around one screen for classic Pass & Play Ludo.',
      icon: Dice5,
      actionLabel: 'Pass & Play',
      onClick: () => {
        playSound('click');
        onNavigate({ page: 'local' });
      },
      disabled: false,
    },
  ];

  return (
    <div className="ambient-stage">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-16 space-y-20">
        {(localError || authError) && (
          <ErrorBanner
            error={localError || authError}
            onDismiss={() => {
              setLocalError(null);
              clearAuthError();
            }}
            onOpenSetup={() => setShowSetupModal(true)}
          />
        )}

        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-8"
          >
            <div className="space-y-5">
              <p className="font-ui text-[11px] sm:text-xs font-medium uppercase tracking-[0.18em] text-[#E2C99A]">
                Real-Time Multiplayer · Up to 4 Players · Instant Guest Access
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.65rem] font-medium tracking-[-0.015em] text-white leading-[1.08] [text-wrap:balance]">
                Classic Ludo,{' '}
                <span className="font-accent font-normal text-[#E2C99A] text-[1.24em] leading-[0.8] tracking-normal inline-block pr-1">
                  crafted
                </span>{' '}
                for effortless live play.
              </h1>
              <p className="font-body text-base sm:text-[17px] text-[#A1A1AA] leading-[1.68] max-w-xl">
                Synchronized real-time matches with friends or global players. No sign-up walls,
                server-verified dice rolls, and precision board physics across every screen.
              </p>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePlayOnline}
                disabled={matching}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui font-semibold text-xs sm:text-[13px] tracking-[0.02em] transition-all disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {matching ? 'Finding Match...' : 'Play Now'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onNavigate({ page: 'create' });
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#141414] hover:bg-[#1C1C1C] border border-white/[0.12] hover:border-white/[0.22] text-white font-ui font-medium text-xs sm:text-[13px] tracking-[0.015em] transition-all whitespace-nowrap cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-[#E2C99A]" />
                Create Private Room
              </button>
            </div>

            {/* Minimalist Guest Identity Bar */}
            <div className="rounded-2xl bg-[#111111] border border-white/[0.08] p-4 sm:p-5 max-w-lg space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="hero-nickname" className="font-ui text-xs font-medium tracking-[0.02em] text-[#A1A1AA]">
                  Player Nickname
                </label>
                <span className="text-xs text-[#71717A]">
                  {authStatus === 'authenticated' && userId ? (
                    <span className="font-mono text-[#E2C99A]">
                      Guest · {userId.slice(0, 6).toUpperCase()}
                    </span>
                  ) : authStatus === 'initializing' ? (
                    'Connecting guest session...'
                  ) : (
                    <button
                      type="button"
                      onClick={() => retryAuth()}
                      className="text-white hover:text-[#E2C99A] underline underline-offset-2 cursor-pointer"
                    >
                      Reconnect Guest Session
                    </button>
                  )}
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  id="hero-nickname"
                  type="text"
                  maxLength={24}
                  value={nickname}
                  onChange={(e) => setNicknameLocal(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveNicknameInline();
                    }
                  }}
                  placeholder="Enter your display name..."
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#0A0A0A] border border-white/[0.09] text-white placeholder-[#71717A] text-sm focus:outline-none focus:border-white/30 transition-colors"
                />
                <button
                  type="button"
                  onClick={handleSaveNicknameInline}
                  disabled={savingNick || !nickname.trim()}
                  className="px-4 py-2.5 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white text-xs font-medium transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {savingNick ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </motion.div>

          {/* Right Animated Ludo Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex justify-center"
          >
            <ShowcaseBoard />
          </motion.div>
        </section>

        {/* Game Mode Selection */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-heading text-2xl sm:text-[1.85rem] font-medium tracking-[-0.01em] text-white">
                Choose your table
              </h2>
              <p className="font-body text-sm sm:text-[15px] text-[#A1A1AA] mt-1">
                Play online with real-time sync or locally on a single device.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {gameModes.map((mode, idx) => {
              const Icon = mode.icon;
              return (
                <motion.button
                  key={mode.title}
                  type="button"
                  disabled={mode.disabled}
                  onClick={mode.onClick}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: 0.05 * idx, ease: [0.16, 1, 0.3, 1] }}
                  whileHover={{ y: -3 }}
                  className="group surface-card-interactive rounded-2xl p-6 text-left flex flex-col justify-between gap-6 cursor-pointer disabled:opacity-60"
                >
                  <div className="space-y-4">
                    <div className="w-10 h-10 rounded-xl bg-[#181818] border border-white/[0.08] group-hover:border-white/[0.16] flex items-center justify-center text-[#E2C99A] transition-colors">
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-heading text-[17px] font-medium tracking-[-0.005em] text-white">
                        {mode.title}
                      </h3>
                      <p className="font-body text-sm text-[#A1A1AA] leading-relaxed">
                        {mode.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-white/[0.06] font-ui text-xs font-medium tracking-[0.02em] text-zinc-300 group-hover:text-white transition-colors">
                    <span>{mode.actionLabel}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
