import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Clock,
  Crown,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { AppRoute } from '../../types/ludo';
import {
  CarromBroadcastShot,
  CarromBroadcastStriker,
  CarromCoin,
  CarromDifficulty,
  CarromGameMode,
  CarromShotParams,
  CarromSide,
  QueenStatus,
  STRIKER_THEMES,
  StrikerColor,
} from '../../types/carrom';
import { useAuth } from '../../contexts/AuthContext';
import { useSound } from '../../contexts/SoundContext';
import { createInitialCoins } from '../../lib/carrom/constants';
import { resolveCarromShot } from '../../lib/carrom/carromRules';
import { computeAIShot } from '../../lib/carrom/carromAI';
import { useCarromRealtime } from '../../hooks/useCarromRealtime';
import {
  leaveCarromRoom,
  requestCarromRematch,
  submitCarromShot,
} from '../../services/carromService';
import { CarromBoard, ExternalShotCommand } from './CarromBoard';
import { getInitials } from '../../utils/format';
import { mapSupabaseError } from '../../utils/errorMessages';

interface CarromGameProps {
  mode: CarromGameMode;
  roomCode?: string;
  difficulty?: CarromDifficulty;
  strikerColor?: StrikerColor;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

interface OfflineMatchState {
  coins: CarromCoin[];
  turnSide: CarromSide;
  scores: Record<CarromSide, number>;
  remaining: Record<CarromSide, number>;
  queenStatus: QueenStatus;
  fouls: Record<CarromSide, number>;
  shotCount: number;
  winnerSide: CarromSide | null;
  statusMessage: string;
}

function createInitialOfflineState(mode: CarromGameMode, p1Name: string, p2Name: string): OfflineMatchState {
  return {
    coins: createInitialCoins(),
    turnSide: 'white',
    scores: { white: 0, black: 0 },
    remaining: { white: 9, black: 9 },
    queenStatus: 'on_board',
    fouls: { white: 0, black: 0 },
    shotCount: 0,
    winnerSide: null,
    statusMessage:
      mode === 'ai'
        ? `${p1Name} (White) breaks first against ${p2Name}.`
        : `${p1Name} (White) breaks first. Pull back from the striker to shoot.`,
  };
}

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatQueenStatus(status: QueenStatus): string {
  switch (status) {
    case 'on_board':
      return 'On Board';
    case 'pending_white':
      return 'White Must Cover';
    case 'pending_black':
      return 'Black Must Cover';
    case 'covered_white':
      return 'Covered · White (+3)';
    case 'covered_black':
      return 'Covered · Black (+3)';
  }
}

export function CarromGame({
  mode,
  roomCode = '',
  difficulty = 'medium',
  strikerColor = 'ivory',
  onNavigate,
  onNotify,
}: CarromGameProps) {
  const { userId, nickname } = useAuth();
  const { muted, toggleMute, playSound } = useSound();

  const player1Name = nickname.trim() || 'Player 1';
  const player2Name =
    mode === 'ai'
      ? `Computer · ${difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}`
      : 'Player 2';

  // Offline (AI & Local 2P) State
  const [offline, setOffline] = useState<OfflineMatchState>(() =>
    createInitialOfflineState(mode, player1Name, player2Name)
  );
  const [paused, setPaused] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [externalShot, setExternalShot] = useState<ExternalShotCommand | null>(null);
  const [remoteStrikerX, setRemoteStrikerX] = useState<number | null>(null);
  const [submittingOnline, setSubmittingOnline] = useState(false);
  const [rematching, setRematching] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);

  const aiTurnLockRef = useRef<number>(-1);

  // Online Realtime Hook (only active when mode === 'online' and roomCode present)
  const handleRemoteShot = useCallback((shot: CarromBroadcastShot) => {
    setExternalShot({
      id: shot.shotId,
      side: shot.side,
      shot: { strikerX: shot.strikerX, vx: shot.vx, vy: shot.vy },
      source: 'remote',
    });
  }, []);

  const handleRemoteStrikerMove = useCallback((move: CarromBroadcastStriker) => {
    setRemoteStrikerX(move.strikerX);
  }, []);

  const realtime = useCarromRealtime({
    roomCode: mode === 'online' ? roomCode : '',
    userId: mode === 'online' ? userId : null,
    nickname: player1Name,
    onRemoteShot: handleRemoteShot,
    onRemoteStrikerMove: handleRemoteStrikerMove,
  });

  // Redirect back to lobby if online rematch resets room to 'waiting'
  useEffect(() => {
    if (mode === 'online' && realtime.room?.status === 'waiting') {
      onNavigate({ page: 'carrom-lobby', roomCode: realtime.room.code });
    }
  }, [mode, realtime.room, onNavigate]);

  // Unified game snapshot across Online, AI, and Local modes
  const whiteOnlinePlayer = realtime.players.find((p) => p.side === 'white') ?? null;
  const blackOnlinePlayer = realtime.players.find((p) => p.side === 'black') ?? null;
  const myOnlinePlayer = realtime.players.find((p) => p.user_id === userId) ?? null;

  const isOnline = mode === 'online';
  const onlineState = realtime.gameState;

  const coins = isOnline ? (onlineState?.coins ?? createInitialCoins()) : offline.coins;
  const turnSide: CarromSide = isOnline ? (onlineState?.current_turn_side ?? 'white') : offline.turnSide;
  const scores = isOnline ? (onlineState?.scores ?? { white: 0, black: 0 }) : offline.scores;
  const remaining = isOnline ? (onlineState?.remaining ?? { white: 9, black: 9 }) : offline.remaining;
  const queenStatus: QueenStatus = isOnline ? (onlineState?.queen_status ?? 'on_board') : offline.queenStatus;
  const fouls = isOnline ? (onlineState?.fouls ?? { white: 0, black: 0 }) : offline.fouls;
  const statusMessage = isOnline
    ? (onlineState?.last_event?.message ?? 'Match ready. Aim and strike.')
    : offline.statusMessage;

  const winnerSide: CarromSide | null = useMemo(() => {
    if (!isOnline) return offline.winnerSide;
    if (realtime.room?.status !== 'finished') return null;
    if (realtime.room.winner_id === whiteOnlinePlayer?.user_id) return 'white';
    if (realtime.room.winner_id === blackOnlinePlayer?.user_id) return 'black';
    return null;
  }, [isOnline, offline.winnerSide, realtime.room, whiteOnlinePlayer, blackOnlinePlayer]);

  const whiteName = isOnline ? (whiteOnlinePlayer?.nickname ?? 'White') : player1Name;
  const blackName = isOnline ? (blackOnlinePlayer?.nickname ?? 'Black') : player2Name;

  const activeStrikerColor: StrikerColor = isOnline
    ? (turnSide === 'white'
        ? whiteOnlinePlayer?.striker_color
        : blackOnlinePlayer?.striker_color) ?? 'ivory'
    : turnSide === 'white'
      ? strikerColor
      : strikerColor === 'obsidian'
        ? 'gold'
        : 'obsidian';

  const canInteract = useMemo(() => {
    if (paused || winnerSide !== null) return false;
    if (mode === 'local') return true;
    if (mode === 'ai') return turnSide === 'white' && !aiThinking;
    // Online mode: strictly validate turn ownership
    return Boolean(
      onlineState &&
        onlineState.turn_phase === 'aim' &&
        onlineState.current_turn_user_id === userId &&
        !submittingOnline
    );
  }, [paused, winnerSide, mode, turnSide, aiThinking, onlineState, userId, submittingOnline]);

  // Match timer
  useEffect(() => {
    if (paused || winnerSide !== null) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, winnerSide]);

  // Autonomous Computer AI turn trigger (uses real physics engine — never cheats)
  useEffect(() => {
    if (mode !== 'ai' || paused || offline.winnerSide !== null) return;
    if (offline.turnSide !== 'black') {
      aiTurnLockRef.current = -1;
      setAiThinking(false);
      return;
    }

    // Prevent double-triggering on same shotCount
    if (aiTurnLockRef.current === offline.shotCount) return;
    aiTurnLockRef.current = offline.shotCount;
    setAiThinking(true);

    const thinkDelay = difficulty === 'easy' ? 680 : difficulty === 'medium' ? 780 : 880;
    const timer = window.setTimeout(() => {
      const shot = computeAIShot(offline.coins, 'black', offline.queenStatus, difficulty);
      setExternalShot({
        id: `ai-${offline.shotCount}-${Date.now()}`,
        side: 'black',
        shot,
        source: 'ai',
      });
    }, thinkDelay);

    return () => window.clearTimeout(timer);
  }, [mode, paused, offline.turnSide, offline.shotCount, offline.winnerSide, offline.coins, offline.queenStatus, difficulty]);

  // Broadcast striker position in Online mode (throttled inside hook)
  const handleStrikerMove = useCallback(
    (x: number) => {
      if (!isOnline || !userId || !myOnlinePlayer) return;
      realtime.broadcastStrikerMove({
        userId,
        side: myOnlinePlayer.side,
        strikerX: x,
      });
    },
    [isOnline, userId, myOnlinePlayer, realtime]
  );

  // Broadcast shot launch in Online mode so opponent watches live physics identically
  const handleLocalShotLaunch = useCallback(
    (shot: CarromShotParams) => {
      if (!isOnline || !userId || !myOnlinePlayer || !onlineState) return;
      realtime.broadcastShot({
        shotId: `${onlineState.version}-${Date.now()}`,
        shooterId: userId,
        side: myOnlinePlayer.side,
        strikerX: shot.strikerX,
        vx: shot.vx,
        vy: shot.vy,
        version: onlineState.version,
      });
    },
    [isOnline, userId, myOnlinePlayer, onlineState, realtime]
  );

  // Resolve rules after physics settle
  const handleShotSettled = useCallback(
    async ({
      finalCoins,
      strikerPocketed,
      shot,
      side,
      source,
    }: {
      finalCoins: CarromCoin[];
      strikerPocketed: boolean;
      shot: CarromShotParams;
      side: CarromSide;
      source: 'local' | 'ai' | 'remote';
    }) => {
      if (isOnline) {
        // Only the active shooter submits authoritative result to Supabase RPC;
        // opponent automatically receives the authoritative update via Realtime DB sync!
        if (source === 'local' && realtime.room && onlineState) {
          setSubmittingOnline(true);
          try {
            const nextState = await submitCarromShot({
              roomId: realtime.room.id,
              expectedVersion: onlineState.version,
              strikerX: shot.strikerX,
              vx: shot.vx,
              vy: shot.vy,
              finalCoins,
              strikerPocketed,
            });
            realtime.setGameState(nextState);
            if (nextState.turn_phase === 'finished') {
              playSound('win');
            } else if (nextState.last_event?.type === 'queen_cover') {
              playSound('carromQueen');
            } else if (nextState.last_event?.type === 'foul') {
              playSound('carromFoul');
            }
          } catch (err) {
            onNotify('Syncing table state', mapSupabaseError(err).message, 'warning');
            realtime.refresh();
          } finally {
            setSubmittingOnline(false);
          }
        }
        return;
      }

      // Offline (AI or Local 2-Player) resolution through identical rules engine
      setAiThinking(false);
      setOffline((prev) => {
        const shooterName = side === 'white' ? player1Name : player2Name;
        const opponentName = side === 'white' ? player2Name : player1Name;

        const resolved = resolveCarromShot({
          previousCoins: prev.coins,
          finalCoins,
          shooterSide: side,
          shooterName,
          opponentName,
          previousQueenStatus: prev.queenStatus,
          previousFouls: prev.fouls,
          strikerPocketed,
        });

        if (resolved.winnerSide) {
          playSound('win');
        } else if (resolved.queenCovered) {
          playSound('carromQueen');
        } else if (resolved.foulOccurred) {
          playSound('carromFoul');
        } else if (resolved.nextTurnSide !== prev.turnSide) {
          playSound('turn');
        }

        return {
          coins: resolved.coins,
          turnSide: resolved.nextTurnSide,
          scores: resolved.scores,
          remaining: resolved.remaining,
          queenStatus: resolved.queenStatus,
          fouls: resolved.fouls,
          shotCount: prev.shotCount + 1,
          winnerSide: resolved.winnerSide,
          statusMessage: resolved.message,
        };
      });
    },
    [isOnline, realtime, onlineState, player1Name, player2Name, playSound, onNotify]
  );

  const handleRematch = async () => {
    playSound('click');
    if (isOnline && realtime.room) {
      setRematching(true);
      try {
        await requestCarromRematch(realtime.room.id);
        onNavigate({ page: 'carrom-lobby', roomCode: realtime.room.code });
      } catch (err) {
        onNotify('Rematch unavailable', mapSupabaseError(err).message, 'error');
      } finally {
        setRematching(false);
      }
      return;
    }

    aiTurnLockRef.current = -1;
    setAiThinking(false);
    setExternalShot(null);
    setPaused(false);
    setElapsedSec(0);
    setOffline(createInitialOfflineState(mode, player1Name, player2Name));
  };

  const handleExit = async () => {
    playSound('click');
    if (isOnline && realtime.room) {
      try {
        await leaveCarromRoom(realtime.room.id);
      } catch {
        // exit cleanly
      }
    }
    onNavigate({ page: 'carrom' });
  };

  if (isOnline && realtime.loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-8 h-8 mx-auto rounded-full border-2 border-white/20 border-t-[#E2C99A] animate-spin" />
        <p className="font-ui text-sm text-[#A1A1AA]">Loading synchronized Carrom table...</p>
      </div>
    );
  }

  if (isOnline && (realtime.error || !realtime.room)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-heading text-2xl font-medium text-white">Match Unavailable</h1>
        <p className="font-body text-sm text-[#A1A1AA]">
          {realtime.error || 'This Carrom match could not be loaded.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'carrom' })}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#050505] font-ui text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Carrom Club
        </button>
      </div>
    );
  }

  const rotateForBlack = isOnline && myOnlinePlayer?.side === 'black';
  const opponentOnline = isOnline
    ? Boolean(
        realtime.players.find((p) => p.user_id !== userId) &&
          realtime.presenceUsers[realtime.players.find((p) => p.user_id !== userId)!.user_id]
      )
    : true;

  const winnerName = winnerSide === 'white' ? whiteName : winnerSide === 'black' ? blackName : '';

  return (
    <div className="ambient-stage min-h-[calc(100vh-4rem)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
        {/* Compact Match Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleExit}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-white/[0.1] text-zinc-300 hover:text-white font-ui text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Exit
            </button>
            <div className="min-w-0">
              <h1 className="font-heading text-lg sm:text-xl font-medium text-white truncate">
                Carrom{' '}
                <span className="text-[#A1A1AA] font-normal text-sm">
                  ·{' '}
                  {isOnline
                    ? `Room ${realtime.room?.code}`
                    : mode === 'ai'
                      ? `vs Computer (${difficulty.charAt(0).toUpperCase() + difficulty.slice(1)})`
                      : 'Local Pass & Play'}
                </span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111111] border border-white/[0.08] font-mono text-xs text-[#A1A1AA] tabular-nums">
              <Clock className="w-3.5 h-3.5 text-[#E2C99A]" />
              {formatTimer(elapsedSec)}
            </div>

            {isOnline && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111111] border border-white/[0.08] font-ui text-xs text-[#A1A1AA]">
                {realtime.connectionState === 'connected' ? (
                  <Wifi className="w-3.5 h-3.5 text-[#E2C99A]" />
                ) : (
                  <WifiOff className="w-3.5 h-3.5 text-red-400" />
                )}
                <span className="hidden sm:inline">
                  {opponentOnline ? 'Opponent Online' : 'Opponent Offline'}
                </span>
              </div>
            )}

            {!isOnline && winnerSide === null && (
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setPaused((p) => !p);
                }}
                aria-label={paused ? 'Resume game' : 'Pause game'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-white/[0.1] text-zinc-300 hover:text-white font-ui text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {paused ? 'Resume' : 'Pause'}
              </button>
            )}

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
              className="p-2 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-white/[0.1] text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Main Game Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Centerpiece Interactive Carrom Board */}
          <div className="lg:col-span-7 xl:col-span-8 flex flex-col items-center">
            <CarromBoard
              coins={coins}
              turnSide={turnSide}
              canInteract={canInteract}
              rotateViewForBlack={rotateForBlack}
              strikerColor={activeStrikerColor}
              remoteStrikerX={remoteStrikerX}
              externalShot={externalShot}
              onStrikerMove={handleStrikerMove}
              onLocalShotLaunch={handleLocalShotLaunch}
              onShotSettled={handleShotSettled}
            />
          </div>

          {/* Right Match HUD: Scorecards, Queen Status, Commentary */}
          <aside className="lg:col-span-5 xl:col-span-4 space-y-4">
            {/* Active Turn & Commentary Card */}
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-ui text-xs font-medium text-[#A1A1AA]">Current Turn</span>
                <span className="font-ui text-xs font-semibold text-[#E2C99A]">
                  {winnerSide
                    ? 'Match Complete'
                    : aiThinking
                      ? 'Computer Aiming...'
                      : turnSide === 'white'
                        ? `${whiteName} · White`
                        : `${blackName} · Black`}
                </span>
              </div>
              <p className="font-body text-sm text-zinc-200 leading-relaxed">
                {statusMessage}
              </p>
            </div>

            {/* Player Scorecards */}
            <div className="space-y-3">
              {(
                [
                  {
                    side: 'white' as const,
                    name: whiteName,
                    isBot: false,
                    striker: isOnline
                      ? (whiteOnlinePlayer?.striker_color ?? 'ivory')
                      : strikerColor,
                    isYou: isOnline ? myOnlinePlayer?.side === 'white' : mode === 'ai',
                  },
                  {
                    side: 'black' as const,
                    name: blackName,
                    isBot: mode === 'ai',
                    striker: isOnline
                      ? (blackOnlinePlayer?.striker_color ?? 'obsidian')
                      : strikerColor === 'obsidian'
                        ? 'gold'
                        : 'obsidian',
                    isYou: isOnline ? myOnlinePlayer?.side === 'black' : false,
                  },
                ] as const
              ).map((p) => {
                const isTurn = turnSide === p.side && winnerSide === null;
                const theme = STRIKER_THEMES[p.striker];
                return (
                  <div
                    key={p.side}
                    className={`rounded-2xl p-4 sm:p-5 border transition-colors ${
                      isTurn
                        ? 'bg-[#151517] border-[#E2C99A]/50'
                        : 'bg-[#111111] border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#1C1C20] border border-white/[0.12] flex items-center justify-center font-ui text-xs font-semibold text-white shrink-0">
                          {p.isBot ? <Bot className="w-4.5 h-4.5 text-[#E2C99A]" /> : getInitials(p.name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-heading text-base font-medium text-white truncate">
                              {p.name}
                            </span>
                            {p.isYou && (
                              <span className="font-ui text-[11px] text-[#E2C99A]">You</span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-[#71717A] font-ui">
                            <span
                              className={`inline-block w-2.5 h-2.5 rounded-full border ${
                                p.side === 'white'
                                  ? 'bg-[#F5EBD6] border-[#B8A27A]'
                                  : 'bg-[#18181B] border-white/35'
                              }`}
                            />
                            <span>{p.side === 'white' ? 'White Coins' : 'Black Coins'}</span>
                            <span aria-hidden="true">·</span>
                            <span className={`inline-block w-2.5 h-2.5 rounded-full ${theme.swatchClass}`} />
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="font-mono text-2xl font-semibold tabular-nums text-white leading-none">
                          {scores[p.side]}
                        </div>
                        <span className="font-ui text-[11px] text-[#71717A]">Points</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-ui text-[#A1A1AA]">
                      <span className="tabular-nums">
                        Remaining: <strong className="text-white">{remaining[p.side]}</strong>/9
                      </span>
                      <span className="tabular-nums">
                        Fouls: <strong className={fouls[p.side] > 0 ? 'text-red-400' : 'text-white'}>{fouls[p.side]}</strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Queen Status & Rules Summary */}
            <div className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 rounded-full bg-gradient-to-br from-rose-500 to-rose-800 border border-amber-200/60" />
                  <span className="font-ui text-xs font-medium text-white">Red Queen</span>
                </div>
                <span
                  className={`font-ui text-xs font-semibold ${
                    queenStatus.startsWith('pending')
                      ? 'text-amber-300'
                      : queenStatus.startsWith('covered')
                        ? 'text-[#E2C99A]'
                        : 'text-[#A1A1AA]'
                  }`}
                >
                  {formatQueenStatus(queenStatus)}
                </span>
              </div>
              <p className="font-body text-xs text-[#71717A] leading-relaxed">
                Cover the Queen with one of your own coins on the same or immediate next shot to
                lock in +3 bonus points.
              </p>
            </div>

            {/* Quick Restart (Offline Modes) */}
            {!isOnline && (
              <button
                type="button"
                onClick={handleRematch}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-white/[0.1] text-zinc-300 hover:text-white font-ui text-xs font-medium transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restart Match
              </button>
            )}
          </aside>
        </div>
      </div>

      {/* Pause Overlay (Offline AI & Local Modes) */}
      {paused && !winnerSide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#111111] border border-white/[0.12] p-6 text-center space-y-5">
            <h2 className="font-heading text-2xl font-medium text-white">Match Paused</h2>
            <p className="font-body text-sm text-[#A1A1AA]">
              Take a breather. Your coins and scores are preserved.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playSound('click');
                  setPaused(false);
                }}
                className="w-full py-3 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui text-sm font-semibold cursor-pointer"
              >
                Resume Match
              </button>
              <button
                type="button"
                onClick={handleRematch}
                className="w-full py-2.5 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white font-ui text-xs font-medium cursor-pointer"
              >
                Restart Board
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="w-full py-2.5 rounded-full text-zinc-400 hover:text-white font-ui text-xs font-medium cursor-pointer"
              >
                Exit to Carrom Club
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Winner Announcement Modal */}
      {winnerSide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#111111] border border-[#E2C99A]/35 p-7 text-center space-y-6 shadow-2xl">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#1B1812] border border-[#E2C99A]/30 flex items-center justify-center text-[#E2C99A]">
              <Trophy className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <p className="font-ui text-xs uppercase tracking-[0.2em] text-[#E2C99A]">
                Carrom Champion
              </p>
              <h2 className="font-display text-3xl font-medium text-white flex items-center justify-center gap-2">
                <Crown className="w-6 h-6 text-[#E2C99A]" />
                {winnerName}
              </h2>
              <p className="font-body text-sm text-[#A1A1AA]">{statusMessage}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 p-4 rounded-xl bg-[#0A0A0A] border border-white/[0.08] font-ui text-xs">
              <div className="space-y-1">
                <span className="text-[#71717A] block truncate">{whiteName} (White)</span>
                <span className="font-mono text-xl font-semibold text-white tabular-nums">
                  {scores.white} pts
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-[#71717A] block truncate">{blackName} (Black)</span>
                <span className="font-mono text-xl font-semibold text-white tabular-nums">
                  {scores.black} pts
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleRematch}
                disabled={rematching}
                className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui text-xs font-semibold transition-colors disabled:opacity-55 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {rematching ? 'Resetting...' : isOnline ? 'Rematch' : 'Play Again'}
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="flex-1 py-3 px-5 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white font-ui text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                Carrom Club
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
