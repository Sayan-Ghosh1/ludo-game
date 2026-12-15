export type CarromSide = 'white' | 'black';

export type CarromCoinType = 'white' | 'black' | 'queen';

export type StrikerColor = 'ivory' | 'obsidian' | 'gold' | 'crimson';

export type CarromDifficulty = 'easy' | 'medium' | 'hard';

export type CarromGameMode = 'online' | 'ai' | 'local';

export type CarromRoomStatus = 'waiting' | 'playing' | 'finished' | 'abandoned';

export type QueenStatus =
  | 'on_board'
  | 'pending_white'
  | 'pending_black'
  | 'covered_white'
  | 'covered_black';

export interface CarromCoin {
  id: string;
  type: CarromCoinType;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  pocketed: boolean;
}

export interface CarromStrikerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
  active: boolean;
}

export interface CarromShotParams {
  strikerX: number;
  vx: number;
  vy: number;
}

export interface CarromLastEvent {
  type: 'start' | 'shot' | 'pocket' | 'queen_pocket' | 'queen_cover' | 'foul' | 'win' | 'leave';
  actor_side: CarromSide;
  actor_name: string;
  message: string;
  timestamp: string;
}

export interface CarromRoom {
  id: string;
  code: string;
  host_id: string;
  mode: 'private' | 'public';
  status: CarromRoomStatus;
  winner_id: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

export interface CarromPlayer {
  id: string;
  room_id: string;
  user_id: string;
  nickname: string;
  side: CarromSide;
  striker_color: StrikerColor;
  seat_order: number;
  is_connected: boolean;
  is_ready: boolean;
  joined_at: string;
}

export interface CarromGameState {
  room_id: string;
  current_turn_user_id: string | null;
  current_turn_side: CarromSide;
  turn_phase: 'aim' | 'finished';
  coins: CarromCoin[];
  striker_x: number;
  scores: Record<CarromSide, number>;
  remaining: Record<CarromSide, number>;
  queen_status: QueenStatus;
  fouls: Record<CarromSide, number>;
  shot_count: number;
  last_shot: {
    shooter_id: string;
    side: CarromSide;
    striker_x: number;
    vx: number;
    vy: number;
    version: number;
  } | null;
  last_event: CarromLastEvent | null;
  version: number;
  updated_at: string;
}

export interface CarromPresenceUser {
  user_id: string;
  nickname: string;
  side?: CarromSide;
  online_at: string;
}

export interface CarromBroadcastShot {
  shotId: string;
  shooterId: string;
  side: CarromSide;
  strikerX: number;
  vx: number;
  vy: number;
  version: number;
}

export interface CarromBroadcastStriker {
  userId: string;
  side: CarromSide;
  strikerX: number;
}

export interface CarromRuleResolution {
  coins: CarromCoin[];
  scores: Record<CarromSide, number>;
  remaining: Record<CarromSide, number>;
  queenStatus: QueenStatus;
  fouls: Record<CarromSide, number>;
  nextTurnSide: CarromSide;
  keepTurn: boolean;
  winnerSide: CarromSide | null;
  foulOccurred: boolean;
  queenPocketed: boolean;
  queenCovered: boolean;
  ownPocketedCount: number;
  oppPocketedCount: number;
  eventType: CarromLastEvent['type'];
  message: string;
}

export interface StrikerThemeMeta {
  id: StrikerColor;
  label: string;
  rim: string;
  bodyStart: string;
  bodyEnd: string;
  ring: string;
  center: string;
  swatchClass: string;
}

export const STRIKER_THEMES: Record<StrikerColor, StrikerThemeMeta> = {
  ivory: {
    id: 'ivory',
    label: 'Ivory Pearl',
    rim: '#C8B898',
    bodyStart: '#FFFDF7',
    bodyEnd: '#E8DEC8',
    ring: '#8B7355',
    center: '#D4AF6A',
    swatchClass: 'bg-gradient-to-br from-[#FFFDF7] to-[#D8CBB0]',
  },
  obsidian: {
    id: 'obsidian',
    label: 'Obsidian',
    rim: '#52525B',
    bodyStart: '#2C2C30',
    bodyEnd: '#0F0F12',
    ring: '#E2C99A',
    center: '#A1A1AA',
    swatchClass: 'bg-gradient-to-br from-[#3F3F46] to-[#09090B]',
  },
  gold: {
    id: 'gold',
    label: 'Champagne Gold',
    rim: '#9E7D44',
    bodyStart: '#F7E7C4',
    bodyEnd: '#C8A35E',
    ring: '#59421D',
    center: '#FFF5DB',
    swatchClass: 'bg-gradient-to-br from-[#F7E7C4] to-[#B68D45]',
  },
  crimson: {
    id: 'crimson',
    label: 'Royal Crimson',
    rim: '#7F1D1D',
    bodyStart: '#DC2626',
    bodyEnd: '#7F1D1D',
    ring: '#F6E2B8',
    center: '#FCA5A5',
    swatchClass: 'bg-gradient-to-br from-[#EF4444] to-[#7F1D1D]',
  },
};
