import type { CarromDifficulty, CarromGameMode, StrikerColor } from './carrom';

export type PlayerColor = 'red' | 'green' | 'yellow' | 'blue';

export type RoomMode = 'private' | 'public';

export type RoomStatus = 'waiting' | 'playing' | 'finished' | 'abandoned';

export type TurnPhase = 'roll' | 'move' | 'finished';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'disconnected';

export type TokensMap = Record<PlayerColor, [number, number, number, number]>;

export type FinishedCountsMap = Record<PlayerColor, number>;

export interface PlayerProfile {
  id: string;
  nickname: string;
  avatar_color: PlayerColor;
  games_played: number;
  games_won: number;
  total_captures: number;
  created_at?: string;
  updated_at?: string;
}

export interface GameRoom {
  id: string;
  code: string;
  host_id: string;
  mode: RoomMode;
  status: RoomStatus;
  max_players: number;
  winner_id: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

export interface RoomPlayer {
  id: string;
  room_id: string;
  user_id: string;
  nickname: string;
  color: PlayerColor;
  seat_order: number;
  is_connected: boolean;
  is_ready: boolean;
  joined_at: string;
}

export interface GameLastEvent {
  type: 'start' | 'roll' | 'move' | 'skip' | 'capture' | 'home_column' | 'finish' | 'win' | 'leave' | 'forfeit_sixes';
  actor_color: PlayerColor;
  actor_name: string;
  dice?: number;
  token_index?: number;
  from_pos?: number;
  to_pos?: number;
  captured?: Array<{ color: PlayerColor; token_index: number; name?: string }>;
  bonus_turn?: boolean;
  message: string;
  timestamp: string;
}

export interface GameState {
  room_id: string;
  current_turn_user_id: string | null;
  current_turn_color: PlayerColor;
  turn_phase: TurnPhase;
  dice_value: number | null;
  consecutive_sixes: number;
  tokens: TokensMap;
  finished_counts: FinishedCountsMap;
  last_event: GameLastEvent | null;
  version: number;
  updated_at: string;
}

export interface GameMoveRecord {
  id: string;
  room_id: string;
  user_id: string;
  color: PlayerColor;
  move_type: string;
  dice_value: number | null;
  token_index: number | null;
  from_pos: number | null;
  to_pos: number | null;
  captured_info: unknown;
  created_at: string;
}

export interface MatchHistoryItem {
  room_id: string;
  room_code: string;
  mode: RoomMode;
  player_color: PlayerColor;
  won: boolean;
  winner_nickname: string;
  winner_color: PlayerColor | null;
  player_count: number;
  finished_at: string;
}

export interface PresenceUser {
  user_id: string;
  nickname: string;
  color?: PlayerColor;
  online_at: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'info' | 'success' | 'warning' | 'error';
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'ludo' }
  | { page: 'create' }
  | { page: 'join'; initialCode?: string }
  | { page: 'lobby'; roomCode: string }
  | { page: 'game'; roomCode: string }
  | { page: 'local' }
  | { page: 'rules' }
  | { page: 'stats' }
  | { page: 'carrom'; initialCode?: string }
  | { page: 'carrom-lobby'; roomCode: string }
  | {
      page: 'carrom-game';
      mode: CarromGameMode;
      roomCode?: string;
      difficulty?: CarromDifficulty;
      strikerColor?: StrikerColor;
    };
