import { CarromCoin, CarromSide } from '../../types/carrom';
import {
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  COIN_RADIUS,
  COIN_RESTITUTION,
  getBaselineY,
  PLAY_MAX,
  PLAY_MIN,
  POCKET_CAPTURE_RADIUS,
  POCKETS,
  Point2D,
  STRIKER_RADIUS,
  WALL_RESTITUTION,
} from './constants';

export interface PhysicsBody {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  pocketed: boolean;
}

/**
 * Resolves elastic circle-circle collision with positional penetration correction.
 * Returns relative normal impact speed (>0 if collision occurred).
 */
export function resolveCircleCollision(a: PhysicsBody, b: PhysicsBody): number {
  if (a.pocketed || b.pocketed) return 0;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minDist = a.radius + b.radius;
  const distSq = dx * dx + dy * dy;

  if (distSq >= minDist * minDist) return 0;

  const dist = Math.sqrt(distSq);
  const nx = dist > 1e-6 ? dx / dist : 1;
  const ny = dist > 1e-6 ? dy / dist : 0;

  // Positional separation weighted by inverse mass
  const invMassA = 1 / a.mass;
  const invMassB = 1 / b.mass;
  const invMassSum = invMassA + invMassB;
  const penetration = minDist - dist;

  if (penetration > 0) {
    const slop = 0.01;
    const correction = (Math.max(penetration - slop, 0) / invMassSum) * 1.002;
    a.x -= nx * correction * invMassA;
    a.y -= ny * correction * invMassA;
    b.x += nx * correction * invMassB;
    b.y += ny * correction * invMassB;
  }

  // Relative velocity along normal
  const rvx = b.vx - a.vx;
  const rvy = b.vy - a.vy;
  const velAlongNormal = rvx * nx + rvy * ny;

  // Do not resolve impulse if bodies are already separating
  if (velAlongNormal > 0) return 0;

  const e = COIN_RESTITUTION;
  const impulse = (-(1 + e) * velAlongNormal) / invMassSum;

  a.vx -= impulse * invMassA * nx;
  a.vy -= impulse * invMassA * ny;
  b.vx += impulse * invMassB * nx;
  b.vy += impulse * invMassB * ny;

  return Math.abs(velAlongNormal);
}

/**
 * Resolves cushion frame wall collisions.
 * Returns impact speed (>0 if wall was hit).
 */
export function resolveWallCollision(body: PhysicsBody): number {
  if (body.pocketed) return 0;

  const minX = PLAY_MIN + body.radius;
  const maxX = PLAY_MAX - body.radius;
  const minY = PLAY_MIN + body.radius;
  const maxY = PLAY_MAX - body.radius;

  let impact = 0;

  if (body.x < minX) {
    body.x = minX;
    if (body.vx < 0) {
      impact = Math.max(impact, Math.abs(body.vx));
      body.vx = -body.vx * WALL_RESTITUTION;
    }
  } else if (body.x > maxX) {
    body.x = maxX;
    if (body.vx > 0) {
      impact = Math.max(impact, Math.abs(body.vx));
      body.vx = -body.vx * WALL_RESTITUTION;
    }
  }

  if (body.y < minY) {
    body.y = minY;
    if (body.vy < 0) {
      impact = Math.max(impact, Math.abs(body.vy));
      body.vy = -body.vy * WALL_RESTITUTION;
    }
  } else if (body.y > maxY) {
    body.y = maxY;
    if (body.vy > 0) {
      impact = Math.max(impact, Math.abs(body.vy));
      body.vy = -body.vy * WALL_RESTITUTION;
    }
  }

  return impact;
}

/**
 * Returns the pocket coordinate if the body center is captured by a corner pocket.
 */
export function findPocketForBody(body: Pick<PhysicsBody, 'x' | 'y' | 'pocketed'>): Point2D | null {
  if (body.pocketed) return null;
  const rSq = POCKET_CAPTURE_RADIUS * POCKET_CAPTURE_RADIUS;
  for (let i = 0; i < POCKETS.length; i++) {
    const p = POCKETS[i];
    const dx = body.x - p.x;
    const dy = body.y - p.y;
    if (dx * dx + dy * dy <= rSq) {
      return p;
    }
  }
  return null;
}

/**
 * Validates that placing the striker at (x, baselineY) does not overlap any unpocketed coin.
 */
export function isStrikerPositionValid(
  x: number,
  side: CarromSide,
  coins: ReadonlyArray<CarromCoin>
): boolean {
  if (x < BASELINE_MIN_X || x > BASELINE_MAX_X) return false;
  const y = getBaselineY(side);
  const minDist = STRIKER_RADIUS + COIN_RADIUS + 2.5;
  const minDistSq = minDist * minDist;

  for (let i = 0; i < coins.length; i++) {
    const c = coins[i];
    if (c.pocketed) continue;
    const dx = c.x - x;
    const dy = c.y - y;
    if (dx * dx + dy * dy < minDistSq) return false;
  }
  return true;
}

/**
 * Finds the nearest valid baseline X to `desiredX` that does not overlap any resting coin.
 */
export function findValidStrikerX(
  desiredX: number,
  side: CarromSide,
  coins: ReadonlyArray<CarromCoin>
): number {
  const clamped = Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, desiredX));
  if (isStrikerPositionValid(clamped, side, coins)) return clamped;

  for (let offset = 6; offset <= BASELINE_MAX_X - BASELINE_MIN_X; offset += 6) {
    const right = clamped + offset;
    if (right <= BASELINE_MAX_X && isStrikerPositionValid(right, side, coins)) {
      return right;
    }
    const left = clamped - offset;
    if (left >= BASELINE_MIN_X && isStrikerPositionValid(left, side, coins)) {
      return left;
    }
  }

  return clamped;
}

/**
 * Checks whether a swept circle of radius `moverRadius` moving from `from` to `to`
 * is unobstructed by any unpocketed coin (excluding `ignoreIds`).
 */
export function isPathClear(
  from: Point2D,
  to: Point2D,
  moverRadius: number,
  coins: ReadonlyArray<CarromCoin>,
  ignoreIds: ReadonlySet<string> = new Set()
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return true;

  const clearance = moverRadius + COIN_RADIUS - 1.5;
  const clearanceSq = clearance * clearance;

  for (let i = 0; i < coins.length; i++) {
    const c = coins[i];
    if (c.pocketed || ignoreIds.has(c.id)) continue;

    const t = Math.max(0, Math.min(1, ((c.x - from.x) * dx + (c.y - from.y) * dy) / lenSq));
    const projX = from.x + t * dx;
    const projY = from.y + t * dy;
    const distSq = (c.x - projX) * (c.x - projX) + (c.y - projY) * (c.y - projY);

    if (distSq < clearanceSq) {
      return false;
    }
  }
  return true;
}

/**
 * Computes the ghost-ball impact point behind `coin` along the pocket-to-coin line
 * so the striker sends `coin` directly toward `pocket`.
 */
export function computeGhostBallTarget(coin: Point2D, pocket: Point2D): Point2D {
  const dx = coin.x - pocket.x;
  const dy = coin.y - pocket.y;
  const dist = Math.hypot(dx, dy) || 1;
  const offset = COIN_RADIUS + STRIKER_RADIUS;
  return {
    x: coin.x + (dx / dist) * offset,
    y: coin.y + (dy / dist) * offset,
  };
}

export interface AimRayPrediction {
  hitType: 'coin' | 'wall';
  strikerHitPos: Point2D;
  hitCoin?: CarromCoin;
  coinDeflectDir?: Point2D;
}

/**
 * Raycasts the striker's swept circle along normalized direction (dirX, dirY)
 * to draw accurate aiming guidelines & ghost-ball impact preview.
 */
export function predictFirstImpact(
  origin: Point2D,
  dirX: number,
  dirY: number,
  coins: ReadonlyArray<CarromCoin>,
  maxDist = 720
): AimRayPrediction {
  let bestT = maxDist;
  let hitCoin: CarromCoin | undefined;

  // Check walls
  const minX = PLAY_MIN + STRIKER_RADIUS;
  const maxX = PLAY_MAX - STRIKER_RADIUS;
  const minY = PLAY_MIN + STRIKER_RADIUS;
  const maxY = PLAY_MAX - STRIKER_RADIUS;

  if (dirX < -1e-6) bestT = Math.min(bestT, (minX - origin.x) / dirX);
  if (dirX > 1e-6) bestT = Math.min(bestT, (maxX - origin.x) / dirX);
  if (dirY < -1e-6) bestT = Math.min(bestT, (minY - origin.y) / dirY);
  if (dirY > 1e-6) bestT = Math.min(bestT, (maxY - origin.y) / dirY);

  // Check swept circle intersection against each unpocketed coin
  const combinedR = STRIKER_RADIUS + COIN_RADIUS;
  const combinedRSq = combinedR * combinedR;

  for (let i = 0; i < coins.length; i++) {
    const c = coins[i];
    if (c.pocketed) continue;

    const ocX = origin.x - c.x;
    const ocY = origin.y - c.y;
    const b = ocX * dirX + ocY * dirY;
    const cVal = ocX * ocX + ocY * ocY - combinedRSq;
    const disc = b * b - cVal;

    if (disc >= 0) {
      const t = -b - Math.sqrt(disc);
      if (t > 0.5 && t < bestT) {
        bestT = t;
        hitCoin = c;
      }
    }
  }

  const strikerHitPos = {
    x: origin.x + dirX * bestT,
    y: origin.y + dirY * bestT,
  };

  if (hitCoin) {
    const nx = hitCoin.x - strikerHitPos.x;
    const ny = hitCoin.y - strikerHitPos.y;
    const len = Math.hypot(nx, ny) || 1;
    return {
      hitType: 'coin',
      strikerHitPos,
      hitCoin,
      coinDeflectDir: { x: nx / len, y: ny / len },
    };
  }

  return {
    hitType: 'wall',
    strikerHitPos,
  };
}
