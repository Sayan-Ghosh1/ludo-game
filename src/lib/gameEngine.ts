import {
  FinishedCountsMap,
  GameLastEvent,
  GameState,
  PlayerColor,
  RoomPlayer,
  TokensMap,
} from '../types/ludo';
import {
  COLOR_META,
  FINISH_POSITION,
  HOME_COLUMN_START,
  HOME_POSITION,
  createInitialTokens,
  getTargetPosition,
  getValidTokenIndices,
  isSafeGlobalTrack,
  toGlobalTrackIndex,
} from './ludoRules';

export interface LocalMoveOutcome {
  nextState: GameState;
  winnerId: string | null;
  capturedCount: number;
  enteredHomeColumn: boolean;
  finishedToken: boolean;
}

export function createInitialGameState(roomId: string, players: RoomPlayer[]): GameState {
  const ordered = [...players].sort((a, b) => a.seat_order - b.seat_order);
  const first = ordered[0];
  const now = new Date().toISOString();

  return {
    room_id: roomId,
    current_turn_user_id: first.user_id,
    current_turn_color: first.color,
    turn_phase: 'roll',
    dice_value: null,
    consecutive_sixes: 0,
    tokens: createInitialTokens(),
    finished_counts: { red: 0, green: 0, yellow: 0, blue: 0 },
    last_event: {
      type: 'start',
      actor_color: first.color,
      actor_name: first.nickname,
      message: `Match started! ${first.nickname} (${COLOR_META[first.color].label}) rolls first.`,
      timestamp: now,
    },
    version: 1,
    updated_at: now,
  };
}

export function getNextPlayer(players: RoomPlayer[], currentUserId: string | null): RoomPlayer {
  const ordered = [...players].sort((a, b) => a.seat_order - b.seat_order);
  const idx = ordered.findIndex((p) => p.user_id === currentUserId);
  return ordered[(idx + 1) % ordered.length];
}

export function applyLocalDiceRoll(
  state: GameState,
  players: RoomPlayer[],
  diceOverride?: number
): GameState {
  if (state.turn_phase !== 'roll') return state;

  const currentPlayer = players.find((p) => p.user_id === state.current_turn_user_id);
  if (!currentPlayer) return state;

  const diceValue =
    diceOverride !== undefined
      ? diceOverride
      : Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / (0xffffffff + 1) * 6) + 1;

  const now = new Date().toISOString();
  const nextSixes = diceValue === 6 ? state.consecutive_sixes + 1 : 0;

  // Classic three-consecutive-sixes forfeit rule
  if (nextSixes >= 3) {
    const nextPlayer = getNextPlayer(players, currentPlayer.user_id);
    return {
      ...state,
      current_turn_user_id: nextPlayer.user_id,
      current_turn_color: nextPlayer.color,
      turn_phase: 'roll',
      dice_value: diceValue,
      consecutive_sixes: 0,
      last_event: {
        type: 'forfeit_sixes',
        actor_color: currentPlayer.color,
        actor_name: currentPlayer.nickname,
        dice: 6,
        message: `${currentPlayer.nickname} rolled three 6s in a row — turn passes to ${nextPlayer.nickname}.`,
        timestamp: now,
      },
      version: state.version + 1,
      updated_at: now,
    };
  }

  const validMoves = getValidTokenIndices(state.tokens, currentPlayer.color, diceValue);

  if (validMoves.length === 0) {
    const nextPlayer = getNextPlayer(players, currentPlayer.user_id);
    return {
      ...state,
      current_turn_user_id: nextPlayer.user_id,
      current_turn_color: nextPlayer.color,
      turn_phase: 'roll',
      dice_value: diceValue,
      consecutive_sixes: 0,
      last_event: {
        type: 'skip',
        actor_color: currentPlayer.color,
        actor_name: currentPlayer.nickname,
        dice: diceValue,
        message: `${currentPlayer.nickname} rolled ${diceValue} with no valid moves. ${nextPlayer.nickname}'s turn.`,
        timestamp: now,
      },
      version: state.version + 1,
      updated_at: now,
    };
  }

  return {
    ...state,
    turn_phase: 'move',
    dice_value: diceValue,
    consecutive_sixes: nextSixes,
    last_event: {
      type: 'roll',
      actor_color: currentPlayer.color,
      actor_name: currentPlayer.nickname,
      dice: diceValue,
      message: `${currentPlayer.nickname} rolled a ${diceValue}. Choose a highlighted token.`,
      timestamp: now,
    },
    version: state.version + 1,
    updated_at: now,
  };
}

export function applyLocalTokenMove(
  state: GameState,
  players: RoomPlayer[],
  tokenIndex: number
): LocalMoveOutcome | null {
  if (state.turn_phase !== 'move' || state.dice_value === null) return null;
  if (tokenIndex < 0 || tokenIndex > 3) return null;

  const currentPlayer = players.find((p) => p.user_id === state.current_turn_user_id);
  if (!currentPlayer) return null;

  const color = currentPlayer.color;
  const fromPos = state.tokens[color][tokenIndex];
  const toPos = getTargetPosition(fromPos, state.dice_value);
  if (toPos === null) return null;

  const nextTokens: TokensMap = {
    red: [...state.tokens.red] as [number, number, number, number],
    green: [...state.tokens.green] as [number, number, number, number],
    yellow: [...state.tokens.yellow] as [number, number, number, number],
    blue: [...state.tokens.blue] as [number, number, number, number],
  };

  nextTokens[color][tokenIndex] = toPos;

  // Check captures on non-safe outer track squares
  const captured: Array<{ color: PlayerColor; token_index: number; name?: string }> = [];
  const destGlobal = toGlobalTrackIndex(color, toPos);

  if (destGlobal !== null && !isSafeGlobalTrack(destGlobal)) {
    for (const opponent of players) {
      if (opponent.color === color) continue;
      for (let i = 0; i < 4; i++) {
        const oppPos = nextTokens[opponent.color][i];
        const oppGlobal = toGlobalTrackIndex(opponent.color, oppPos);
        if (oppGlobal !== null && oppGlobal === destGlobal) {
          nextTokens[opponent.color][i] = HOME_POSITION;
          captured.push({
            color: opponent.color,
            token_index: i,
            name: opponent.nickname,
          });
        }
      }
    }
  }

  const nextFinishedCounts: FinishedCountsMap = {
    red: nextTokens.red.filter((p) => p === FINISH_POSITION).length,
    green: nextTokens.green.filter((p) => p === FINISH_POSITION).length,
    yellow: nextTokens.yellow.filter((p) => p === FINISH_POSITION).length,
    blue: nextTokens.blue.filter((p) => p === FINISH_POSITION).length,
  };

  const enteredHomeColumn = fromPos < HOME_COLUMN_START && toPos >= HOME_COLUMN_START && toPos < FINISH_POSITION;
  const finishedToken = toPos === FINISH_POSITION;
  const didWin = nextFinishedCounts[color] === 4;
  const earnedBonusTurn = !didWin && (state.dice_value === 6 || captured.length > 0 || finishedToken);

  const now = new Date().toISOString();
  const nextPlayer = earnedBonusTurn ? currentPlayer : getNextPlayer(players, currentPlayer.user_id);

  let eventType: GameLastEvent['type'] = 'move';
  let message = `${currentPlayer.nickname} moved token ${tokenIndex + 1}.`;

  if (didWin) {
    eventType = 'win';
    message = `${currentPlayer.nickname} brought all 4 tokens home and won the match!`;
  } else if (captured.length > 0) {
    eventType = 'capture';
    const victim = captured[0].name || COLOR_META[captured[0].color].label;
    message = `${currentPlayer.nickname} captured ${victim}'s token and earned a bonus roll!`;
  } else if (finishedToken) {
    eventType = 'finish';
    message = `${currentPlayer.nickname} finished a token (${nextFinishedCounts[color]}/4) and earned a bonus roll!`;
  } else if (enteredHomeColumn) {
    eventType = 'home_column';
    message = `${currentPlayer.nickname} entered the ${COLOR_META[color].label} home column!`;
  } else if (fromPos === HOME_POSITION) {
    message = `${currentPlayer.nickname} deployed a token onto the start square!`;
  } else if (earnedBonusTurn) {
    message = `${currentPlayer.nickname} moved and gets another roll for rolling a 6.`;
  }

  const nextState: GameState = {
    ...state,
    current_turn_user_id: didWin ? currentPlayer.user_id : nextPlayer.user_id,
    current_turn_color: didWin ? currentPlayer.color : nextPlayer.color,
    turn_phase: didWin ? 'finished' : 'roll',
    dice_value: state.dice_value,
    consecutive_sixes: earnedBonusTurn && state.dice_value === 6 ? state.consecutive_sixes : 0,
    tokens: nextTokens,
    finished_counts: nextFinishedCounts,
    last_event: {
      type: eventType,
      actor_color: color,
      actor_name: currentPlayer.nickname,
      dice: state.dice_value,
      token_index: tokenIndex,
      from_pos: fromPos,
      to_pos: toPos,
      captured: captured.length > 0 ? captured : undefined,
      bonus_turn: earnedBonusTurn,
      message,
      timestamp: now,
    },
    version: state.version + 1,
    updated_at: now,
  };

  return {
    nextState,
    winnerId: didWin ? currentPlayer.user_id : null,
    capturedCount: captured.length,
    enteredHomeColumn,
    finishedToken,
  };
}
