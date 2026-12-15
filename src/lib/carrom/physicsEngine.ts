import { CarromCoin, CarromShotParams, CarromSide, CarromStrikerState } from '../../types/carrom';
import {
  COIN_MASS,
  COIN_RADIUS,
  COULOMB_DECEL,
  FIXED_DT,
  getBaselineY,
  LINEAR_DRAG_PER_SEC,
  PHYSICS_SUBSTEPS,
  Point2D,
  STOP_SPEED_THRESHOLD,
  STRIKER_MASS,
  STRIKER_RADIUS,
} from './constants';
import {
  findPocketForBody,
  PhysicsBody,
  resolveCircleCollision,
  resolveWallCollision,
} from './collision';

export interface PhysicsStepCallbacks {
  onCoinCollision?: (impactSpeed: number) => void;
  onWallCollision?: (impactSpeed: number) => void;
  onCoinPocketed?: (coin: CarromCoin, pocket: Point2D) => void;
  onStrikerPocketed?: (pocket: Point2D) => void;
}

export interface HeadlessShotResult {
  finalCoins: CarromCoin[];
  pocketedIds: string[];
  strikerPocketed: boolean;
  stepsSimulated: number;
}

/**
 * Deterministic sub-stepped 2D Carrom rigid-body disc simulator.
 * Runs identically across browsers for real-time multiplayer shot replay and AI evaluation.
 */
export class CarromPhysicsWorld {
  public coins: Array<PhysicsBody & { type: CarromCoin['type'] }> = [];
  public striker: PhysicsBody & { active: boolean };
  public isSimulating = false;
  public pocketedThisShot: string[] = [];
  public strikerPocketedThisShot = false;
  private accumulator = 0;

  constructor(initialCoins: ReadonlyArray<CarromCoin>, initialSide: CarromSide = 'white') {
    this.striker = {
      id: 'striker',
      x: 400,
      y: getBaselineY(initialSide),
      vx: 0,
      vy: 0,
      radius: STRIKER_RADIUS,
      mass: STRIKER_MASS,
      pocketed: false,
      active: true,
    };
    this.loadCoins(initialCoins);
  }

  public loadCoins(source: ReadonlyArray<CarromCoin>): void {
    this.coins = source.map((c) => ({
      id: c.id,
      type: c.type,
      x: c.x,
      y: c.y,
      vx: 0,
      vy: 0,
      radius: COIN_RADIUS,
      mass: COIN_MASS,
      pocketed: Boolean(c.pocketed),
    }));
    this.isSimulating = false;
    this.accumulator = 0;
  }

  public positionStriker(x: number, side: CarromSide): void {
    this.striker.x = x;
    this.striker.y = getBaselineY(side);
    this.striker.vx = 0;
    this.striker.vy = 0;
    this.striker.pocketed = false;
    this.striker.active = true;
  }

  public launchShot(side: CarromSide, shot: CarromShotParams): void {
    this.striker.x = shot.strikerX;
    this.striker.y = getBaselineY(side);
    this.striker.vx = shot.vx;
    this.striker.vy = shot.vy;
    this.striker.pocketed = false;
    this.striker.active = true;

    for (let i = 0; i < this.coins.length; i++) {
      this.coins[i].vx = 0;
      this.coins[i].vy = 0;
    }

    this.pocketedThisShot = [];
    this.strikerPocketedThisShot = false;
    this.isSimulating = true;
    this.accumulator = 0;
  }

  /**
   * Advances simulation by frame delta (seconds) using fixed 1/60s deterministic ticks.
   * Returns true on the exact tick that all pieces come to rest.
   */
  public step(frameDt: number, callbacks?: PhysicsStepCallbacks): boolean {
    if (!this.isSimulating) return false;

    const clampedDt = Math.min(frameDt, 0.05);
    this.accumulator += clampedDt;

    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;
      const settled = this.stepFixed(callbacks);
      if (settled) {
        this.isSimulating = false;
        return true;
      }
    }

    return false;
  }

  /**
   * Runs one fixed 1/60s deterministic physics tick with PHYSICS_SUBSTEPS substeps.
   */
  public stepFixed(callbacks?: PhysicsStepCallbacks): boolean {
    const subDt = FIXED_DT / PHYSICS_SUBSTEPS;
    const allBodies: PhysicsBody[] = [this.striker, ...this.coins];

    for (let s = 0; s < PHYSICS_SUBSTEPS; s++) {
      // 1. Integrate positions
      for (let i = 0; i < allBodies.length; i++) {
        const b = allBodies[i];
        if (b.pocketed) continue;
        b.x += b.vx * subDt;
        b.y += b.vy * subDt;
      }

      // 2. Pocket capture checks
      if (!this.striker.pocketed) {
        const pocket = findPocketForBody(this.striker);
        if (pocket) {
          this.striker.pocketed = true;
          this.striker.vx = 0;
          this.striker.vy = 0;
          this.strikerPocketedThisShot = true;
          callbacks?.onStrikerPocketed?.(pocket);
        }
      }

      for (let i = 0; i < this.coins.length; i++) {
        const coin = this.coins[i];
        if (coin.pocketed) continue;
        const pocket = findPocketForBody(coin);
        if (pocket) {
          coin.pocketed = true;
          coin.vx = 0;
          coin.vy = 0;
          this.pocketedThisShot.push(coin.id);
          callbacks?.onCoinPocketed?.(
            { id: coin.id, type: coin.type, x: coin.x, y: coin.y, pocketed: true },
            pocket
          );
        }
      }

      // 3. Cushion wall rebounds
      for (let i = 0; i < allBodies.length; i++) {
        const impact = resolveWallCollision(allBodies[i]);
        if (impact > 45) {
          callbacks?.onWallCollision?.(impact);
        }
      }

      // 4. Pairwise circle-circle elastic collisions
      for (let i = 0; i < allBodies.length; i++) {
        const a = allBodies[i];
        if (a.pocketed) continue;
        for (let j = i + 1; j < allBodies.length; j++) {
          const b = allBodies[j];
          if (b.pocketed) continue;
          const impact = resolveCircleCollision(a, b);
          if (impact > 28) {
            callbacks?.onCoinCollision?.(impact);
          }
        }
      }

      // 5. Realistic Carrom wood-powder friction (viscous + Coulomb sliding friction)
      const viscousFactor = Math.max(0, 1 - LINEAR_DRAG_PER_SEC * subDt);
      const coulombDelta = COULOMB_DECEL * subDt;

      for (let i = 0; i < allBodies.length; i++) {
        const b = allBodies[i];
        if (b.pocketed) continue;
        b.vx *= viscousFactor;
        b.vy *= viscousFactor;

        const speed = Math.hypot(b.vx, b.vy);
        if (speed <= coulombDelta || speed < STOP_SPEED_THRESHOLD) {
          b.vx = 0;
          b.vy = 0;
        } else {
          const scale = (speed - coulombDelta) / speed;
          b.vx *= scale;
          b.vy *= scale;
        }
      }
    }

    // Check if all bodies have stopped moving
    for (let i = 0; i < allBodies.length; i++) {
      const b = allBodies[i];
      if (!b.pocketed && (Math.abs(b.vx) > 0.01 || Math.abs(b.vy) > 0.01)) {
        return false;
      }
    }

    return true;
  }

  public getCoinsSnapshot(): CarromCoin[] {
    return this.coins.map((c) => ({
      id: c.id,
      type: c.type,
      x: Number(c.x.toFixed(2)),
      y: Number(c.y.toFixed(2)),
      pocketed: c.pocketed,
    }));
  }

  public getStrikerSnapshot(): CarromStrikerState {
    return {
      x: this.striker.x,
      y: this.striker.y,
      vx: this.striker.vx,
      vy: this.striker.vy,
      pocketed: this.striker.pocketed,
      active: this.striker.active,
    };
  }
}

/**
 * Runs a complete deterministic headless shot simulation until all pieces stop.
 * Used by the Computer AI to evaluate real physics outcomes without cheating.
 */
export function simulateShotHeadless(
  coins: ReadonlyArray<CarromCoin>,
  side: CarromSide,
  shot: CarromShotParams,
  maxSteps = 420
): HeadlessShotResult {
  const world = new CarromPhysicsWorld(coins, side);
  world.launchShot(side, shot);

  let steps = 0;
  while (steps < maxSteps) {
    steps++;
    if (world.stepFixed()) break;
  }

  return {
    finalCoins: world.getCoinsSnapshot(),
    pocketedIds: [...world.pocketedThisShot],
    strikerPocketed: world.strikerPocketedThisShot,
    stepsSimulated: steps,
  };
}
