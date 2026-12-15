import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Bot, Crown, Disc3, Users } from 'lucide-react';
import { AppRoute } from '../types/ludo';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../contexts/SoundContext';
import { ErrorBanner } from '../components/common/ErrorBanner';
import ludoArtwork from '../assets/images/card_ludo_luxury_1797347040967.jpg';
import carromArtwork from '../assets/images/card_carrom_luxury_1797347040504.jpg';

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
    retryAuth,
    authError,
    clearAuthError,
    setShowSetupModal,
  } = useAuth();
  const { playSound } = useSound();
  const [savingNick, setSavingNick] = useState(false);
  const [ludoImgFailed, setLudoImgFailed] = useState(false);
  const [carromImgFailed, setCarromImgFailed] = useState(false);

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

  return (
    <div className="ambient-stage">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-16 space-y-14">
        {authError && (
          <ErrorBanner
            error={authError}
            onDismiss={clearAuthError}
            onOpenSetup={() => setShowSetupModal(true)}
          />
        )}

        {/* Platform Editorial Hero Header */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-7 space-y-4"
          >
            <p className="font-ui text-xs font-medium tracking-[0.16em] text-[#E2C99A]">
              LudoCrown Tabletop Platform · Real-Time Multiplayer · Instant Guest Play
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-medium tracking-[-0.015em] text-white leading-[1.08] [text-wrap:balance]">
              Timeless board games,{' '}
              <span className="font-accent font-normal text-[#E2C99A] text-[1.24em] leading-[0.8] tracking-normal inline-block pr-1">
                crafted
              </span>{' '}
              for live play.
            </h1>
            <p className="font-body text-base sm:text-[17px] text-[#A1A1AA] leading-[1.65] max-w-2xl">
              Choose your table below. Challenge friends in private online rooms, sharpen your aim
              against our physics-driven Carrom AI, or play locally on one device.
            </p>
          </motion.div>

          {/* Compact Guest Identity Bar */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5"
          >
            <div className="rounded-2xl bg-[#111111] border border-white/[0.08] p-4 sm:p-5 space-y-2.5">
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
        </section>

        {/* Two Main Game Selection Cards: Ludo & Carrom */}
        <section aria-label="Select a game" className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Card 1: LUDO */}
          <motion.article
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -4 }}
            className="group surface-card-interactive rounded-3xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              {/* Game Artwork */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#18181B] via-[#111114] to-[#08080A]">
                {!ludoImgFailed ? (
                  <img
                    src={ludoArtwork}
                    alt="Luxury metallic 3D Ludo board with chrome and obsidian pawns"
                    referrerPolicy="no-referrer"
                    onError={() => setLudoImgFailed(true)}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#E2C99A]">
                    <Crown className="w-12 h-12" />
                    <span className="font-display text-2xl text-white">Ludo</span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/20 to-transparent" />
              </div>

              {/* Card Body */}
              <div className="px-6 sm:px-7 pt-5 pb-6 space-y-3">
                <div className="flex items-center gap-2 font-ui text-xs text-[#A1A1AA]">
                  <span>2–4 Players</span>
                  <span aria-hidden="true">·</span>
                  <span>Online &amp; Local</span>
                  <span aria-hidden="true">·</span>
                  <span>3D Metallic Board</span>
                </div>

                <h2 className="font-display text-3xl sm:text-[2rem] font-medium tracking-[-0.01em] text-white">
                  Ludo
                </h2>

                <p className="font-body text-sm sm:text-[15px] text-[#A1A1AA] leading-relaxed">
                  Play the classic Ludo board game with server-verified dice rolls, real-time
                  private rooms, public matchmaking, and local Pass &amp; Play.
                </p>
              </div>
            </div>

            {/* Card Actions */}
            <div className="px-6 sm:px-7 pb-7 pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onNavigate({ page: 'ludo' });
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui font-semibold text-xs sm:text-[13px] tracking-[0.02em] transition-colors cursor-pointer whitespace-nowrap"
              >
                Play Now
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>

              <div className="flex items-center gap-4 font-ui text-xs font-medium text-[#A1A1AA]">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onNavigate({ page: 'create' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Private Room
                </button>
                <span aria-hidden="true" className="text-white/15">·</span>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onNavigate({ page: 'local' });
                  }}
                  className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  Pass &amp; Play
                </button>
              </div>
            </div>
          </motion.article>

          {/* Card 2: CARROM */}
          <motion.article
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            whileHover={{ y: -4 }}
            className="group surface-card-interactive rounded-3xl overflow-hidden flex flex-col justify-between"
          >
            <div>
              {/* Game Artwork */}
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#201610] via-[#130E0B] to-[#08080A]">
                {!carromImgFailed ? (
                  <img
                    src={carromArtwork}
                    alt="Luxury wooden tournament Carrom board with ivory white, black, and red Queen coins"
                    referrerPolicy="no-referrer"
                    onError={() => setCarromImgFailed(true)}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.035]"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#E2C99A]">
                    <Disc3 className="w-12 h-12" />
                    <span className="font-display text-2xl text-white">Carrom</span>
                  </div>
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/20 to-transparent" />
              </div>

              {/* Card Body */}
              <div className="px-6 sm:px-7 pt-5 pb-6 space-y-3">
                <div className="flex items-center gap-2 font-ui text-xs text-[#A1A1AA]">
                  <span>2 Players</span>
                  <span aria-hidden="true">·</span>
                  <span>Online · Computer AI · Local</span>
                  <span aria-hidden="true">·</span>
                  <span>Realistic Physics</span>
                </div>

                <h2 className="font-display text-3xl sm:text-[2rem] font-medium tracking-[-0.01em] text-white">
                  Carrom
                </h2>

                <p className="font-body text-sm sm:text-[15px] text-[#A1A1AA] leading-relaxed">
                  Play online Carrom with friends or against the computer. Precision wooden board
                  physics, authentic Red Queen cover rules, and Easy, Medium, and Hard AI.
                </p>
              </div>
            </div>

            {/* Card Actions */}
            <div className="px-6 sm:px-7 pb-7 pt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06]">
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onNavigate({ page: 'carrom' });
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui font-semibold text-xs sm:text-[13px] tracking-[0.02em] transition-colors cursor-pointer whitespace-nowrap"
              >
                Play Now
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
              </button>

              <div className="flex items-center gap-4 font-ui text-xs font-medium text-[#A1A1AA]">
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onNavigate({
                      page: 'carrom-game',
                      mode: 'ai',
                      difficulty: 'medium',
                      strikerColor: 'ivory',
                    });
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Bot className="w-3.5 h-3.5 text-[#E2C99A]" />
                  vs Computer
                </button>
                <span aria-hidden="true" className="text-white/15">·</span>
                <button
                  type="button"
                  onClick={() => {
                    playSound('click');
                    onNavigate({ page: 'carrom-game', mode: 'local', strikerColor: 'ivory' });
                  }}
                  className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5 text-[#E2C99A]" />
                  Local 2P
                </button>
              </div>
            </div>
          </motion.article>
        </section>
      </div>
    </div>
  );
}
