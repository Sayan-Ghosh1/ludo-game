import { useCallback, useState } from 'react';
import { GameLastEvent, GameState, PlayerColor, RoomPlayer } from '../types/ludo';
import {
  applyLocalDiceRoll,
  applyLocalTokenMove,
  createInitialGameState,
} from '../lib/gameEngine';
import { PLAYER_COLORS } from '../lib/ludoRules';
import { ActivityEntry } from './useRealtimeRoom';

export interface LocalPlayerConfig {
  nickname: string;
  color: PlayerColor;
}

export function useLocalGame(onEvent?: (event: GameLastEvent) => void) {
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [winnerId, setWinnerId] = useState<string | null>(null);
  const [diceRolling, setDiceRolling] = useState<boolean>(false);
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);

  const pushActivity = useCallback((event: GameLastEvent | null) => {
    if (!event) return;
    const id = `${event.timestamp}-${Math.random().toString(36).slice(2, 7)}`;
    setActivityLog((prev) => [{ id, event }, ...prev].slice(0, 18));
  }, []);

  const startLocalMatch = useCallback(
    (configs: LocalPlayerConfig[]) => {
      const sorted = [...configs].sort(
        (a, b) => PLAYER_COLORS.indexOf(a.color) - PLAYER_COLORS.indexOf(b.color)
      );
      const now = new Date().toISOString();
      const builtPlayers: RoomPlayer[] = sorted.map((cfg, idx) => ({
        id: `local-${cfg.color}`,
        room_id: 'local-match',
        user_id: `local-user-${cfg.color}`,
        nickname: cfg.nickname.trim() || `Player ${idx + 1}`,
        color: cfg.color,
        seat_order: idx,
        is_connected: true,
        is_ready: true,
        joined_at: now,
      }));

      const initial = createInitialGameState('local-match', builtPlayers);
      setPlayers(builtPlayers);
      setGameState(initial);
      setWinnerId(null);
      setActivityLog([]);
      if (initial.last_event) {
        pushActivity(initial.last_event);
        onEvent?.(initial.last_event);
      }
    },
    [onEvent, pushActivity]
  );

  const rollDice = useCallback(() => {
    if (!gameState || gameState.turn_phase !== 'roll' || diceRolling) return;
    setDiceRolling(true);
    window.setTimeout(() => {
      setGameState((prev) => {
        if (!prev) return prev;
        const next = applyLocalDiceRoll(prev, players);
        if (next.last_event) {
          pushActivity(next.last_event);
          onEvent?.(next.last_event);
        }
        return next;
      });
      setDiceRolling(false);
    }, 420);
  }, [diceRolling, gameState, onEvent, players, pushActivity]);

  const moveToken = useCallback(
    (tokenIndex: number) => {
      if (!gameState || gameState.turn_phase !== 'move' || diceRolling) return;
      const outcome = applyLocalTokenMove(gameState, players, tokenIndex);
      if (!outcome) return;
      setGameState(outcome.nextState);
      if (outcome.winnerId) {
        setWinnerId(outcome.winnerId);
      }
      if (outcome.nextState.last_event) {
        pushActivity(outcome.nextState.last_event);
        onEvent?.(outcome.nextState.last_event);
      }
    },
    [diceRolling, gameState, onEvent, players, pushActivity]
  );

  const rematch = useCallback(() => {
    if (players.length < 2) return;
    const initial = createInitialGameState('local-match', players);
    setGameState(initial);
    setWinnerId(null);
    setActivityLog([]);
    if (initial.last_event) {
      pushActivity(initial.last_event);
      onEvent?.(initial.last_event);
    }
  }, [onEvent, players, pushActivity]);

  const resetToSetup = useCallback(() => {
    setGameState(null);
    setPlayers([]);
    setWinnerId(null);
    setActivityLog([]);
  }, []);

  return {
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
  };
}
