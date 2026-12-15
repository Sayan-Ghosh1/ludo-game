import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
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

interface LudoHomeProps {
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function LudoHome({ onNavigate, onNotify }: LudoHomeProps) {
  const { nickname, ensureAuthenticated, setShowSetupModal } = useAuth();
  const { playSound } = useSound();
  const [matching, setMatching] = useState(false);
  const [localError, setLocalError] = useState<FriendlyError | null>(null);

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
      title: 'Join by Code',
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-16 space-y-16">
        {localError && (
          <ErrorBanner
            error={localError}
            onDismiss={() => setLocalError(null)}
            onOpenSetup={() => setShowSetupModal(true)}
          />
        )}

        {/* Ludo Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-7"
          >
            <div className="space-y-4">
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

              <p className="font-ui text-[11px] sm:text-xs font-medium uppercase tracking-[0.18em] text-[#E2C99A]">
                Real-Time Multiplayer · Up to 4 Players · 3D Metallic Board
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-medium tracking-[-0.015em] text-white leading-[1.08] [text-wrap:balance]">
                Classic Ludo,{' '}
                <span className="font-accent font-normal text-[#E2C99A] text-[1.24em] leading-[0.8] tracking-normal inline-block pr-1">
                  crafted
                </span>{' '}
                for live play.
              </h1>

              <p className="font-body text-base sm:text-[17px] text-[#A1A1AA] leading-[1.68] max-w-xl">
                Synchronized real-time matches with friends or global players. Server-verified dice
                rolls, realistic 3D tabletop board rendering, and seamless reconnection.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handlePlayOnline}
                disabled={matching}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui font-semibold text-xs sm:text-[13px] tracking-[0.02em] transition-all disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {matching ? 'Finding Match...' : 'Quick Match'}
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
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex justify-center"
          >
            <ShowcaseBoard />
          </motion.div>
        </section>

        {/* Ludo Game Modes */}
        <section className="space-y-6">
          <div>
            <h2 className="font-heading text-2xl sm:text-[1.85rem] font-medium tracking-[-0.01em] text-white">
              Choose your Ludo table
            </h2>
            <p className="font-body text-sm sm:text-[15px] text-[#A1A1AA] mt-1">
              Play online with real-time sync or locally on a single device.
            </p>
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
