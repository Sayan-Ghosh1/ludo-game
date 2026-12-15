import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import { AppRoute, GameLastEvent } from '../types/ludo';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../contexts/SoundContext';
import { useRealtimeRoom } from '../hooks/useRealtimeRoom';
import { COLOR_META, getValidTokenIndices } from '../lib/ludoRules';
import { LudoBoard } from '../components/game/LudoBoard';
import { Dice3D } from '../components/game/Dice3D';
import { PlayerCard } from '../components/game/PlayerCard';
import { ActivityFeed } from '../components/game/ActivityFeed';
import { VictoryModal } from '../components/game/VictoryModal';
import { ConnectionBadge } from '../components/common/ConnectionBadge';
import { ErrorBanner } from '../components/common/ErrorBanner';

interface GameProps {
  roomCode: string;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

export function Game({ roomCode, onNavigate, onNotify }: GameProps) {
  const { userId, nickname, refreshProfile, setShowSetupModal } = useAuth();
  const { muted, toggleMute, playSound } = useSound();
  const [confirmExit, setConfirmExit] = useState(false);

  const handleGameEvent = useCallback(
    (event: GameLastEvent) => {
      switch (event.type) {
        case 'roll':
        case 'skip':
        case 'forfeit_sixes':
          playSound('dice');
          break;
        case 'capture':
          playSound('capture');
          onNotify('Token Captured!', event.message, 'warning');
          break;
        case 'home_column':
          playSound('homeColumn');
          onNotify('Home Column Reached!', event.message, 'info');
          break;
        case 'finish':
          playSound('finish');
          onNotify('Token Finished!', event.message, 'success');
          break;
        case 'win':
          playSound('win');
          refreshProfile();
          break;
        case 'move':
          playSound('move');
          break;
        case 'leave':
          onNotify('Player Left', event.message, 'warning');
          break;
      }
    },
    [onNotify, playSound, refreshProfile]
  );

  const {
    room,
    players,
    gameState,
    onlineUserIds,
    connectionState,
    loading,
    error,
    clearError,
    actionBusy,
    diceRolling,
    activityLog,
    reconcile,
    handleRollDice,
    handleMoveToken,
    handleLeaveRoom,
    handleRematch,
  } = useRealtimeRoom(roomCode, userId, nickname, handleGameEvent);

  // If room returns to waiting (e.g. host triggered rematch), go back to Lobby
  useEffect(() => {
    if (room?.status === 'waiting') {
      onNavigate({ page: 'lobby', roomCode: room.code });
    }
  }, [onNavigate, room?.code, room?.status]);

  const activeColors = useMemo(() => players.map((p) => p.color), [players]);

  const currentTurnPlayer = useMemo(
    () => players.find((p) => p.user_id === gameState?.current_turn_user_id) ?? players[0],
    [gameState?.current_turn_user_id, players]
  );

  const isMyTurn = Boolean(userId && gameState && gameState.current_turn_user_id === userId);
  const canRoll = Boolean(
    isMyTurn && gameState?.turn_phase === 'roll' && room?.status === 'playing' && !actionBusy
  );
  const canSelectToken = Boolean(
    isMyTurn && gameState?.turn_phase === 'move' && room?.status === 'playing' && !actionBusy
  );

  const validTokenIndices = useMemo(() => {
    if (!gameState || gameState.turn_phase !== 'move' || gameState.dice_value === null) return [];
    return getValidTokenIndices(
      gameState.tokens,
      gameState.current_turn_color,
      gameState.dice_value
    );
  }, [gameState]);

  const winnerPlayer = useMemo(() => {
    if (!room || room.status !== 'finished') return null;
    return players.find((p) => p.user_id === room.winner_id) ?? currentTurnPlayer ?? null;
  }, [currentTurnPlayer, players, room]);

  const onExitConfirmed = async () => {
    playSound('click');
    await handleLeaveRoom();
    onNavigate({ page: 'home' });
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-slate-400">Synchronizing match state for room {roomCode}...</p>
      </div>
    );
  }

  if (!room || !gameState) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 space-y-5">
        <ErrorBanner
          error={error ?? { message: 'Unable to load active game state for this room.' }}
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

  const turnColorMeta = COLOR_META[gameState.current_turn_color];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
      {/* Compact Game Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#121A2C] border border-slate-800 px-4 py-2.5">
        <div className="flex items-center gap-3 text-xs sm:text-sm">
          <span className="font-mono font-bold text-amber-400 tracking-wider">
            Room {room.code}
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <ConnectionBadge state={connectionState} onRetry={reconcile} />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute game sounds' : 'Mute game sounds'}
            className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {confirmExit ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onExitConfirmed}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                Confirm Exit
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmExit(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Exit
            </button>
          )}
        </div>
      </div>

      <ErrorBanner
        error={error}
        onDismiss={clearError}
        onOpenSetup={() => setShowSetupModal(true)}
      />

      {/* Main Arena Grid: Large Board + Responsive Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Center: Ludo Board */}
        <div className="lg:col-span-7 xl:col-span-8">
          <LudoBoard
            tokens={gameState.tokens}
            activeColors={activeColors}
            players={players}
            currentTurnColor={gameState.current_turn_color}
            validTokenIndices={validTokenIndices}
            canInteract={canSelectToken}
            diceValue={gameState.dice_value}
            lastEvent={gameState.last_event}
            onSelectToken={handleMoveToken}
          />
        </div>

        {/* Right / Below on Mobile: Turn Control, Dice, Players, Activity */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-4">
          {/* Active Turn & Dice Control Card */}
          <div className="rounded-2xl bg-[#121A2C] border border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-400">
                  {isMyTurn ? 'Your Turn' : 'Current Turn'}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: turnColorMeta.hex }}
                  />
                  <h2 className="font-display text-lg font-bold text-white truncate">
                    {currentTurnPlayer?.nickname ?? turnColorMeta.label}
                  </h2>
                  <span className={`text-xs font-semibold ${turnColorMeta.textClass}`}>
                    {turnColorMeta.label}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                  {gameState.turn_phase === 'roll'
                    ? isMyTurn
                      ? 'Tap the dice or click Roll Dice.'
                      : `Waiting for ${currentTurnPlayer?.nickname ?? 'player'} to roll...`
                    : gameState.turn_phase === 'move'
                      ? isMyTurn
                        ? `You rolled ${gameState.dice_value}. Select a highlighted token.`
                        : `${currentTurnPlayer?.nickname ?? 'Player'} rolled ${gameState.dice_value} and is choosing a move.`
                      : 'Match finished.'}
                </p>
              </div>

              <Dice3D
                value={gameState.dice_value}
                rolling={diceRolling}
                canRoll={canRoll}
                activeColor={gameState.current_turn_color}
                onRoll={handleRollDice}
              />
            </div>

            <button
              type="button"
              disabled={!canRoll}
              onClick={handleRollDice}
              className="w-full py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {diceRolling
                ? 'Rolling Dice...'
                : canRoll
                  ? 'Roll Dice'
                  : isMyTurn && gameState.turn_phase === 'move'
                    ? `Rolled ${gameState.dice_value} — Pick a Token`
                    : `Waiting on ${currentTurnPlayer?.nickname ?? 'Opponent'}`}
            </button>

            {/* Quick token buttons for mobile accessibility when selecting */}
            {canSelectToken && validTokenIndices.length > 0 && (
              <div className="pt-2 border-t border-slate-800/90 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1">Move token:</span>
                {validTokenIndices.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleMoveToken(idx)}
                    className="px-3 py-1.5 rounded-lg bg-[#1B2741] hover:bg-amber-500 hover:text-slate-950 border border-amber-400/50 text-amber-300 font-mono text-xs font-bold transition-colors cursor-pointer"
                  >
                    #{idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Players Roster */}
          <div className="space-y-2">
            {players.map((p) => (
              <PlayerCard
                key={p.id}
                player={p}
                isCurrentTurn={gameState.current_turn_user_id === p.user_id && room.status === 'playing'}
                isYou={p.user_id === userId}
                isHost={p.user_id === room.host_id}
                isOnline={onlineUserIds.has(p.user_id) || p.user_id === userId}
                finishedCount={gameState.finished_counts[p.color] ?? 0}
                compact
              />
            ))}
          </div>

          {/* Match Activity Feed */}
          <ActivityFeed entries={activityLog} />
        </div>
      </div>

      {/* Victory Celebration Modal */}
      {room.status === 'finished' && winnerPlayer && (
        <VictoryModal
          winner={winnerPlayer}
          isWinnerYou={winnerPlayer.user_id === userId}
          onRematch={handleRematch}
          onReturnHome={() => onNavigate({ page: 'home' })}
          busy={actionBusy}
        />
      )}
    </div>
  );
}
