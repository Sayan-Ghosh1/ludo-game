import { CarromCoin, CarromSide } from '../../types/carrom';

export const BOARD_SIZE = 800;
export const FRAME_WIDTH = 44;
export const PLAY_MIN = FRAME_WIDTH;
export const PLAY_MAX = BOARD_SIZE - FRAME_WIDTH;
export const PLAY_SIZE = PLAY_MAX - PLAY_MIN;
export const BOARD_CENTER = BOARD_SIZE / 2;

export const COIN_RADIUS = 16.5;
export const STRIKER_RADIUS = 21.5;
export const POCKET_RADIUS = 27.5;
export const POCKET_CAPTURE_RADIUS = 26.0;

export const COIN_MASS = 1.0;
export const STRIKER_MASS = 2.6;

export const BASELINE_WHITE_Y = 638;
export const BASELINE_BLACK_Y = 162;
export const BASELINE_MIN_X = 168;
export const BASELINE_MAX_X = 632;
export const BASELINE_HALF_HEIGHT = 17;

export const MAX_DRAG_DISTANCE = 155;
export const MIN_DRAG_DISTANCE = 14;
export const MIN_SHOT_SPEED = 160;
export const MAX_SHOT_SPEED = 2050;

export const COIN_RESTITUTION = 0.89;
export const WALL_RESTITUTION = 0.81;
export const FIXED_DT = 1 / 60;
export const PHYSICS_SUBSTEPS = 8;
export const LINEAR_DRAG_PER_SEC = 1.08;
export const COULOMB_DECEL = 225;
export const STOP_SPEED_THRESHOLD = 8.5;

export interface Point2D {
  x: number;
  y: number;
}

export const POCKETS: readonly Point2D[] = [
  { x: 74, y: 74 },
  { x: 726, y: 74 },
  { x: 74, y: 726 },
  { x: 726, y: 726 },
] as const;

export function getBaselineY(side: CarromSide): number {
  return side === 'white' ? BASELINE_WHITE_Y : BASELINE_BLACK_Y;
}

/**
 * Canonical 19-coin concentric hexagonal Carrom rack.
 * Mirrors PostgreSQL public.carrom_initial_coins() exactly.
 */
export function createInitialCoins(): CarromCoin[] {
  const cx = BOARD_CENTER;
  const cy = BOARD_CENTER;
  const r1 = 33.6; // 2 * COIN_RADIUS + 0.6 gap
  const r2 = 67.2;

  const coins: CarromCoin[] = [
    { id: 'q', type: 'queen', x: cx, y: cy, vx: 0, vy: 0, pocketed: false },
  ];

  let wIdx = 0;
  let bIdx = 0;

  // Inner ring: 6 alternating white/black
  for (let i = 0; i < 6; i++) {
    const angle = ((i * 60 - 90) * Math.PI) / 180;
    const x = Number((cx + Math.cos(angle) * r1).toFixed(2));
    const y = Number((cy + Math.sin(angle) * r1).toFixed(2));
    if (i % 2 === 0) {
      coins.push({ id: `w${wIdx++}`, type: 'white', x, y, vx: 0, vy: 0, pocketed: false });
    } else {
      coins.push({ id: `b${bIdx++}`, type: 'black', x, y, vx: 0, vy: 0, pocketed: false });
    }
  }

  // Outer ring: 12 coins in hexagonal Y-formation
  for (let i = 0; i < 12; i++) {
    const angle = ((i * 30 - 90) * Math.PI) / 180;
    const isCorner = i % 2 === 0;
    const r = isCorner ? r2 : r1 * Math.sqrt(3);
    const x = Number((cx + Math.cos(angle) * r).toFixed(2));
    const y = Number((cy + Math.sin(angle) * r).toFixed(2));
    if (isCorner) {
      coins.push({ id: `w${wIdx++}`, type: 'white', x, y, vx: 0, vy: 0, pocketed: false });
    } else {
      coins.push({ id: `b${bIdx++}`, type: 'black', x, y, vx: 0, vy: 0, pocketed: false });
    }
  }

  return coins;
}

export const RETURN_SPOT_CANDIDATES: readonly Point2D[] = [
  { x: 400, y: 400 },
  { x: 400, y: 362 },
  { x: 400, y: 438 },
  { x: 362, y: 400 },
  { x: 438, y: 400 },
  { x: 370, y: 370 },
  { x: 430, y: 370 },
  { x: 370, y: 430 },
  { x: 430, y: 430 },
  { x: 400, y: 326 },
  { x: 400, y: 474 },
  { x: 326, y: 400 },
  { x: 474, y: 400 },
  { x: 350, y: 350 },
  { x: 450, y: 350 },
  { x: 350, y: 450 },
  { x: 450, y: 450 },
] as const;
