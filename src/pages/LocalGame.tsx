import React, { useCallback, useMemo, useState } from 'react';
import { ArrowLeft, Play, RotateCcw, Users, Volume2, VolumeX } from 'lucide-react';
import { AppRoute, GameLastEvent, PlayerColor } from '../types/ludo';
import { useSound } from '../contexts/SoundContext';
import { LocalPlayerConfig, useLocalGame } from '../hooks/useLocalGame';
import { COLOR_META, PLAYER_COLORS, getValidTokenIndices } from '../lib/ludoRules';
import { LudoBoard } from '../components/game/LudoBoard';
import { Dice3D } from '../components/game/Dice3D';
import { PlayerCard } from '../components/game/PlayerCard';
import { ActivityFeed } from '../components/game/ActivityFeed';
import { VictoryModal } from '../components/game/VictoryModal';

interface LocalGameProps {
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const DEFAULT_NAMES: Record<PlayerColor, string> = {
  red: 'Player 1',
  green: 'Player 2',
  yellow: 'Player 3',
  blue: 'Player 4',
};

export function LocalGame({ onNavigate, onNotify }: LocalGameProps) {
  const { muted, toggleMute, playSound } = useSound();
  const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
  const [names, setNames] = useState<Record<PlayerColor, string>>(DEFAULT_NAMES);

  const selectedColors = useMemo<PlayerColor[]>(() => {
    // 2 players sit diagonally opposite (Red vs Yellow) for classic Ludo symmetry!
    if (playerCount === 2) return ['red', 'yellow'];
    if (playerCount === 3) return ['red', 'green', 'yellow'];
    return [...PLAYER_COLORS];
  }, [playerCount]);

  const handleEvent = useCallback(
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
          break;
        case 'move':
          playSound('move');
          break;
      }
    },
    [onNotify, playSound]
  );

  const {
    players,
    gameState,
    winnerId,
    diceRolling,
    activityLog,
    startLocalMatch,
    rollDice,
    moveToken,
    rematch,
    resetToSetup,
  } = useLocalGame(handleEvent);

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault();
    playSound('click');
    const configs: LocalPlayerConfig[] = selectedColors.map((color) => ({
      color,
      nickname: names[color].trim() || DEFAULT_NAMES[color],
    }));
    startLocalMatch(configs);
  };

  if (!gameState) {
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
          <h1 className="font-display text-3xl font-bold text-white">Pass &amp; Play (One Device)</h1>
          <p className="text-sm text-slate-400 mt-1.5">
            Play classic 2, 3, or 4 player Ludo together offline or in the same room on one screen.
          </p>
        </div>

        <form
          onSubmit={handleStart}
          className="rounded-2xl bg-[#121A2C] border border-slate-800 p-6 sm:p-8 space-y-6"
        >
          <div>
            <span className="block text-sm font-semibold text-slate-200 mb-2">Number of Players</span>
            <div className="grid grid-cols-3 gap-3">
              {([2, 3, 4] as const).map((count) => (
                <button
                  key={count}
                  type="button"
                  onClick={() => {
                    playSound('click');
                    setPlayerCount(count);
                  }}
                  className={`py-3 px-4 rounded-xl border font-semibold text-sm tabular-nums transition-colors cursor-pointer ${
                    playerCount === count
                      ? 'bg-[#19253D] border-amber-400 text-amber-300'
                      : 'bg-[#0B101B] border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {count} Players
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <span className="block text-sm font-semibold text-slate-200">Player Names</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {selectedColors.map((color) => {
                const meta = COLOR_META[color];
                return (
                  <div key={color} className="space-y-1.5">
                    <label
                      htmlFor={`local-${color}`}
                      className="flex items-center gap-2 text-xs font-semibold text-slate-300"
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: meta.hex }}
                      />
                      {meta.label} Player
                    </label>
                    <input
                      id={`local-${color}`}
                      type="text"
                      maxLength={20}
                      value={names[color]}
                      onChange={(e) =>
                        setNames((prev) => ({ ...prev, [color]: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B101B] border border-slate-700/80 text-white text-sm focus:outline-none focus:border-amber-400"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Start Local Match
          </button>
        </form>
      </div>
    );
  }

  const activeColors = players.map((p) => p.color);
  const currentTurnPlayer =
    players.find((p) => p.user_id === gameState.current_turn_user_id) ?? players[0];
  const validTokenIndices =
    gameState.turn_phase === 'move' && gameState.dice_value !== null
      ? getValidTokenIndices(gameState.tokens, gameState.current_turn_color, gameState.dice_value)
      : [];
  const winnerPlayer = winnerId ? players.find((p) => p.user_id === winnerId) ?? null : null;
  const turnMeta = COLOR_META[gameState.current_turn_color];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#121A2C] border border-slate-800 px-4 py-2.5">
        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-white">
          <Users className="w-4 h-4 text-amber-400" />
          <span>Pass &amp; Play · {players.length} Players</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={rematch}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart
          </button>
          <button
            type="button"
            onClick={resetToSetup}
            className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
          >
            Setup
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 xl:col-span-8">
          <LudoBoard
            tokens={gameState.tokens}
            activeColors={activeColors}
            players={players}
            currentTurnColor={gameState.current_turn_color}
            validTokenIndices={validTokenIndices}
            canInteract={gameState.turn_phase === 'move' && !diceRolling}
            diceValue={gameState.dice_value}
            lastEvent={gameState.last_event}
            onSelectToken={moveToken}
          />
        </div>

        <div className="lg:col-span-5 xl:col-span-4 space-y-4">
          <div className="rounded-2xl bg-[#121A2C] border border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-400">Active Turn</p>
                <div className="flex items-center gap-2 mt-1">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: turnMeta.hex }}
                  />
                  <h2 className="font-display text-lg font-bold text-white truncate">
                    {currentTurnPlayer.nickname}
                  </h2>
                  <span className={`text-xs font-semibold ${turnMeta.textClass}`}>
                    {turnMeta.label}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1.5">
                  {gameState.turn_phase === 'roll'
                    ? 'Pass the device and roll the dice.'
                    : gameState.turn_phase === 'move'
                      ? `Rolled ${gameState.dice_value}. Select a highlighted pawn.`
                      : 'Match complete.'}
                </p>
              </div>

              <Dice3D
                value={gameState.dice_value}
                rolling={diceRolling}
                canRoll={gameState.turn_phase === 'roll' && !diceRolling}
                activeColor={gameState.current_turn_color}
                onRoll={rollDice}
              />
            </div>

            <button
              type="button"
              disabled={gameState.turn_phase !== 'roll' || diceRolling}
              onClick={rollDice}
              className="w-full py-3 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors disabled:opacity-45 cursor-pointer"
            >
              {diceRolling
                ? 'Rolling Dice...'
                : gameState.turn_phase === 'roll'
                  ? `Roll Dice (${currentTurnPlayer.nickname})`
                  : `Rolled ${gameState.dice_value} — Pick a Token`}
            </button>

            {gameState.turn_phase === 'move' && validTokenIndices.length > 0 && (
              <div className="pt-2 border-t border-slate-800/90 flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400 mr-1">Move token:</span>
                {validTokenIndices.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => moveToken(idx)}
                    className="px-3 py-1.5 rounded-lg bg-[#1B2741] hover:bg-amber-500 hover:text-slate-950 border border-amber-400/50 text-amber-300 font-mono text-xs font-bold transition-colors cursor-pointer"
                  >
                    #{idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            {players.map((p) => (
              <PlayerCard
                key={p.id}
                player={p}
                isCurrentTurn={gameState.current_turn_user_id === p.user_id && !winnerId}
                isYou={false}
                isOnline={true}
                finishedCount={gameState.finished_counts[p.color] ?? 0}
                compact
              />
            ))}
          </div>

          <ActivityFeed entries={activityLog} />
        </div>
      </div>

      {winnerPlayer && (
        <VictoryModal
          winner={winnerPlayer}
          isWinnerYou={true}
          onRematch={rematch}
          onReturnHome={() => onNavigate({ page: 'home' })}
        />
      )}
    </div>
  );
}
