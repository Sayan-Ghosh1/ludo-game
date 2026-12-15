import React, { useState } from 'react';
import {
  ArrowRight,
  Dice5,
  Globe,
  KeyRound,
  PlusCircle,
  ShieldCheck,
  Smartphone,
  Users,
  Zap,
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

  const features = [
    {
      icon: Zap,
      title: 'Live Realtime Sync',
      body: 'Every dice roll, token hop, and capture streams instantaneously to all connected players via Supabase Realtime.',
    },
    {
      icon: ShieldCheck,
      title: 'Server-Verified Fair Play',
      body: 'Cryptographic dice rolls and move validation execute inside PostgreSQL RPC functions so no client can tamper with turns.',
    },
    {
      icon: Users,
      title: 'Private & Public Rooms',
      body: 'Invite friends anywhere with a 6-character code and direct link, or match automatically into open public games.',
    },
    {
      icon: Smartphone,
      title: 'Built for Every Screen',
      body: 'Responsive SVG board geometry scales crisply across phones, tablets, laptops, and desktops—plus local Pass & Play.',
    },
  ];

  const steps = [
    {
      num: '01',
      title: 'Pick Your Nickname',
      body: 'Jump straight in as a guest with zero email friction. Your session and stats stay linked automatically.',
    },
    {
      num: '02',
      title: 'Create or Match',
      body: 'Start a private room with a 6-character invite code, join a friend, or matchmake into a public table.',
    },
    {
      num: '03',
      title: 'Roll 6 to Deploy',
      body: 'Roll a 6 to bring a token out of your yard and earn a bonus roll. Highlighted pawns show every legal move.',
    },
    {
      num: '04',
      title: 'Race to the Crown',
      body: 'Use star safe squares strategically, send opponents back to base, and finish all 4 tokens with exact rolls.',
    },
  ];

  const rulesSummary = [
    'Each player commands 4 tokens starting inside their colored home yard.',
    'Rolling a 6 unlocks a token onto your starting square and grants an extra turn (three 6s in a row forfeit the turn).',
    'Landing on an opponent on an unprotected square captures their token back to home and awards a bonus roll.',
    'All 4 starting squares and 4 star squares are safe zones where tokens cannot be captured.',
    'Tokens enter their colored home column after circling the outer track and must reach the center with an exact roll.',
    'First player to bring all 4 tokens into the center finishing triangle wins the match.',
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-8 space-y-20">
      {/* Error alert if needed */}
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
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-4">
            <p className="text-sm font-medium text-amber-400">
              Real-Time Online Multiplayer · Up to 4 Players · Instant Guest Play
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              Classic Ludo, synchronized live across every device.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
              Challenge friends across the globe with private room codes, match with online
              opponents, or gather around one screen for local Pass &amp; Play.
            </p>
          </div>

          {/* Player Nickname + Primary Actions Panel */}
          <div className="rounded-2xl bg-[#121A2C] border border-slate-800 p-5 sm:p-6 space-y-5 max-w-xl">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="hero-nickname" className="text-xs font-semibold text-slate-300">
                  Your Player Nickname
                </label>
                <span className="text-xs text-slate-400">
                  {authStatus === 'authenticated' && userId ? (
                    <span className="font-mono text-emerald-400">
                      Guest #{userId.slice(0, 6).toUpperCase()}
                    </span>
                  ) : authStatus === 'initializing' ? (
                    'Signing in as guest...'
                  ) : (
                    <button
                      type="button"
                      onClick={() => retryAuth()}
                      className="text-amber-400 hover:text-amber-300 underline underline-offset-2 cursor-pointer"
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
                  placeholder="Enter a nickname..."
                  className="flex-1 min-w-0 px-4 py-3 rounded-xl bg-[#0B101B] border border-slate-700/80 text-white placeholder-slate-500 text-sm font-medium focus:outline-none focus:border-amber-400 transition-colors"
                />
                <button
                  type="button"
                  onClick={handleSaveNicknameInline}
                  disabled={savingNick || !nickname.trim()}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {savingNick ? 'Saving...' : 'Save Name'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handlePlayOnline}
                disabled={matching}
                className="sm:col-span-2 inline-flex items-center justify-center gap-2.5 px-5 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Globe className="w-4.5 h-4.5" />
                {matching ? 'Finding Open Match...' : 'Play Online (Quick Match)'}
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onNavigate({ page: 'create' });
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1B2741] hover:bg-[#233254] border border-slate-700/70 text-white font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <PlusCircle className="w-4 h-4 text-emerald-400" />
                Create Private Room
              </button>

              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onNavigate({ page: 'join' });
                }}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1B2741] hover:bg-[#233254] border border-slate-700/70 text-white font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-4 h-4 text-blue-400" />
                Join Room
              </button>
            </div>

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-400">
                Playing together in the same room?
              </span>
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  onNavigate({ page: 'local' });
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 whitespace-nowrap cursor-pointer"
              >
                <Dice5 className="w-3.5 h-3.5" />
                Pass &amp; Play (1 Device)
              </button>
            </div>
          </div>
        </div>

        {/* Right Showcase Animated Ludo Board */}
        <div className="lg:col-span-6 flex justify-center">
          <ShowcaseBoard />
        </div>
      </section>

      {/* Features Section */}
      <section className="space-y-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Engineered for fair, zero-lag multiplayer
          </h2>
          <p className="text-sm sm:text-base text-slate-400 mt-2 leading-relaxed">
            Built with an authoritative PostgreSQL state machine, real-time presence tracking, and
            automatic reconnection so matches stay synchronized even if someone refreshes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {features.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl bg-[#121A2C] border border-slate-800/90 p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-400/20 flex items-center justify-center text-amber-400">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display font-bold text-base text-white">{feat.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{feat.body}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How to Play Section */}
      <section className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              How to play in four steps
            </h2>
            <p className="text-sm sm:text-base text-slate-400 mt-2">
              Start a match with friends in under ten seconds—no downloads or registration needed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'rules' })}
            className="text-sm font-semibold text-amber-400 hover:text-amber-300 whitespace-nowrap self-start sm:self-auto cursor-pointer"
          >
            Read complete rulebook →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((step) => (
            <div
              key={step.num}
              className="rounded-2xl bg-[#121A2C] border border-slate-800/90 p-6 space-y-2.5"
            >
              <span className="font-mono text-xs font-bold text-amber-400 tabular-nums">
                {step.num}
              </span>
              <h3 className="font-display font-bold text-base text-white">{step.title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Official Rules Summary */}
      <section className="rounded-2xl bg-[#121A2C] border border-slate-800/90 p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-4 space-y-3">
            <h2 className="font-display text-2xl font-bold text-white">Traditional Ludo Rules</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Every move in LudoCrown follows standard tabletop rules—enforced strictly by both our
              PostgreSQL backend and local Pass &amp; Play engine.
            </p>
          </div>

          <ul className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
            {rulesSummary.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-3 text-sm text-slate-300 leading-relaxed">
                <span className="font-mono text-xs font-bold text-amber-400 mt-0.5 tabular-nums shrink-0">
                  0{idx + 1}.
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
