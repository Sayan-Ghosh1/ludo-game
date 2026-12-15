import {
  CarromCoin,
  CarromDifficulty,
  CarromShotParams,
  CarromSide,
  QueenStatus,
} from '../../types/carrom';
import {
  BASELINE_MAX_X,
  BASELINE_MIN_X,
  BOARD_CENTER,
  COIN_RADIUS,
  getBaselineY,
  MAX_SHOT_SPEED,
  MIN_SHOT_SPEED,
  POCKETS,
  STRIKER_RADIUS,
} from './constants';
import {
  computeGhostBallTarget,
  findValidStrikerX,
  isPathClear,
  isStrikerPositionValid,
} from './collision';
import { simulateShotHeadless } from './physicsEngine';

interface CandidateShot {
  strikerX: number;
  vx: number;
  vy: number;
  heuristicScore: number;
}

/**
 * Evaluates a real physics rollout of a candidate shot from the AI's perspective.
 */
function scorePhysicsOutcome(
  coinsBefore: ReadonlyArray<CarromCoin>,
  aiSide: CarromSide,
  queenStatus: QueenStatus,
  shot: CarromShotParams,
  difficulty: CarromDifficulty
): number {
  const result = simulateShotHeadless(coinsBefore, aiSide, shot, difficulty === 'hard' ? 360 : 280);
  const byId = new Map(coinsBefore.map((c) => [c.id, c]));

  let ownPocketed = 0;
  let oppPocketed = 0;
  let queenPocketed = false;

  for (const id of result.pocketedIds) {
    const coin = byId.get(id);
    if (!coin) continue;
    if (coin.type === aiSide) ownPocketed++;
    else if (coin.type === 'queen') queenPocketed = true;
    else oppPocketed++;
  }

  let score = 0;

  // Striker foul is heavily penalized (especially on Hard)
  if (result.strikerPocketed) {
    score -= difficulty === 'hard' ? 140 : 85;
  }

  // Must cover Queen if already pending!
  if (queenStatus === `pending_${aiSide}`) {
    if (ownPocketed > 0 && !result.strikerPocketed) {
      score += 180 + ownPocketed * 35;
    } else {
      score -= 90;
    }
  } else {
    score += ownPocketed * 65;
    if (queenPocketed && !result.strikerPocketed) {
      score += ownPocketed > 0 ? 175 : 105;
    }
  }

  // Avoid helping opponent
  score -= oppPocketed * (difficulty === 'hard' ? 48 : 26);

  // Small positional reward for bringing own coins closer to pockets
  const oppSide: CarromSide = aiSide === 'white' ? 'black' : 'white';
  let ownApproachBonus = 0;
  let movedAnyOwn = false;

  for (const after of result.finalCoins) {
    if (after.pocketed) continue;
    const before = byId.get(after.id);
    if (!before) continue;
    const moved = Math.hypot(after.x - before.x, after.y - before.y);
    if (after.type === aiSide && moved > 12) {
      movedAnyOwn = true;
      const distBefore = Math.min(...POCKETS.map((p) => Math.hypot(before.x - p.x, before.y - p.y)));
      const distAfter = Math.min(...POCKETS.map((p) => Math.hypot(after.x - p.x, after.y - p.y)));
      ownApproachBonus += Math.max(-10, Math.min(18, (distBefore - distAfter) * 0.08));
    } else if (after.type === oppSide && moved > 15) {
      // Slight preference not to scatter opponent coins right onto pocket lips
      const distAfter = Math.min(...POCKETS.map((p) => Math.hypot(after.x - p.x, after.y - p.y)));
      if (distAfter < 75) score -= 8;
    }
  }

  score += ownApproachBonus;
  if (!movedAnyOwn && ownPocketed === 0 && !queenPocketed) {
    score -= 25;
  }

  return score;
}

/**
 * Generates direct, cut, rebound, and break candidate shots along the AI baseline.
 */
function generateCandidates(
  coins: ReadonlyArray<CarromCoin>,
  aiSide: CarromSide,
  queenStatus: QueenStatus,
  difficulty: CarromDifficulty
): CandidateShot[] {
  const baselineY = getBaselineY(aiSide);
  const candidates: CandidateShot[] = [];

  const ownCoins = coins.filter((c) => !c.pocketed && c.type === aiSide);
  const queenCoin = coins.find((c) => !c.pocketed && c.type === 'queen');
  const ownPocketedAlready = 9 - ownCoins.length;

  const targets: CarromCoin[] = [...ownCoins];
  // Consider Queen when on board and AI has either pocketed a coin or has <= 5 left (or on Hard anytime)
  if (
    queenCoin &&
    queenStatus === 'on_board' &&
    (ownPocketedAlready >= 1 || ownCoins.length <= 5 || difficulty === 'hard')
  ) {
    targets.unshift(queenCoin);
  }

  // Sample valid striker X positions along baseline
  const xStep = difficulty === 'hard' ? 28 : difficulty === 'medium' ? 42 : 58;
  const strikerXs: number[] = [];
  for (let x = BASELINE_MIN_X; x <= BASELINE_MAX_X; x += xStep) {
    if (isStrikerPositionValid(x, aiSide, coins)) {
      strikerXs.push(x);
    }
  }
  if (strikerXs.length === 0) {
    strikerXs.push(findValidStrikerX(BOARD_CENTER, aiSide, coins));
  }

  // 1. Direct & cut shots toward every pocket
  for (const coin of targets) {
    for (const pocket of POCKETS) {
      const ghost = computeGhostBallTarget(coin, pocket);
      const coinToPocketX = pocket.x - coin.x;
      const coinToPocketY = pocket.y - coin.y;
      const coinToPocketDist = Math.hypot(coinToPocketX, coinToPocketY) || 1;
      const cpNx = coinToPocketX / coinToPocketDist;
      const cpNy = coinToPocketY / coinToPocketDist;

      const ignoreCoin = new Set([coin.id]);
      const coinPathClear = isPathClear(coin, pocket, COIN_RADIUS, coins, ignoreCoin);
      if (!coinPathClear && difficulty === 'easy') continue;

      for (const sx of strikerXs) {
        const toGhostX = ghost.x - sx;
        const toGhostY = ghost.y - baselineY;
        const strikerToGhostDist = Math.hypot(toGhostX, toGhostY) || 1;
        const sgNx = toGhostX / strikerToGhostDist;
        const sgNy = toGhostY / strikerToGhostDist;

        // Alignment dot product: 1.0 = dead straight, 0 = 90 deg impossible cut
        const alignment = sgNx * cpNx + sgNy * cpNy;
        const minAlignment = difficulty === 'hard' ? 0.28 : difficulty === 'medium' ? 0.42 : 0.52;
        if (alignment < minAlignment) continue;

        const strikerPathClear = isPathClear(
          { x: sx, y: baselineY },
          ghost,
          STRIKER_RADIUS,
          coins,
          ignoreCoin
        );
        if (!strikerPathClear && difficulty !== 'hard') continue;

        // Estimate realistic required speed from distance & cut angle
        const basePower = 540 + (strikerToGhostDist + coinToPocketDist * 1.15) * 1.05;
        const cutBoost = 1 / Math.max(0.45, alignment);
        const speed = Math.max(
          MIN_SHOT_SPEED + 180,
          Math.min(MAX_SHOT_SPEED * 0.88, basePower * Math.min(1.55, cutBoost))
        );

        let heuristic = alignment * 60 - (strikerToGhostDist + coinToPocketDist) * 0.045;
        if (coinPathClear) heuristic += 28;
        if (strikerPathClear) heuristic += 32;
        if (coin.type === 'queen' && queenStatus === 'on_board') heuristic += 18;
        if (queenStatus === `pending_${aiSide}` && coin.type === aiSide) heuristic += 25;

        candidates.push({
          strikerX: sx,
          vx: sgNx * speed,
          vy: sgNy * speed,
          heuristicScore: heuristic,
        });
      }
    }
  }

  // 2. Hard/Medium rebound shots off opposite cushion for coins behind the baseline
  if (difficulty !== 'easy') {
    const bounceWallY = aiSide === 'black' ? 756 - STRIKER_RADIUS : 44 + STRIKER_RADIUS;
    for (const coin of targets.slice(0, 5)) {
      const isBehind = aiSide === 'black' ? coin.y < baselineY + 40 : coin.y > baselineY - 40;
      if (!isBehind) continue;

      for (const pocket of POCKETS) {
        const ghost = computeGhostBallTarget(coin, pocket);
        // Mirror ghost across opposite cushion wall
        const mirroredY = 2 * bounceWallY - ghost.y;
        const sx = findValidStrikerX(
          Math.max(BASELINE_MIN_X, Math.min(BASELINE_MAX_X, (ghost.x + BOARD_CENTER) * 0.5)),
          aiSide,
          coins
        );
        const dx = ghost.x - sx;
        const dy = mirroredY - baselineY;
        const len = Math.hypot(dx, dy) || 1;
        const speed = Math.min(MAX_SHOT_SPEED * 0.92, 1380);

        candidates.push({
          strikerX: sx,
          vx: (dx / len) * speed,
          vy: (dy / len) * speed,
          heuristicScore: 22,
        });
      }
    }
  }

  // 3. Fallback break / cluster scatter shot (always ensures a legal shot exists)
  const fallbackTarget = targets[0] ?? { x: BOARD_CENTER, y: BOARD_CENTER };
  const centerStrikerX = findValidStrikerX(BOARD_CENTER, aiSide, coins);
  const fdx = fallbackTarget.x - centerStrikerX;
  const fdy = fallbackTarget.y - baselineY;
  const fLen = Math.hypot(fdx, fdy) || 1;
  const breakSpeed = coins.filter((c) => !c.pocketed).length >= 17 ? 1680 : 1120;

  candidates.push({
    strikerX: centerStrikerX,
    vx: (fdx / fLen) * breakSpeed,
    vy: (fdy / fLen) * breakSpeed,
    heuristicScore: 5,
  });

  candidates.sort((a, b) => b.heuristicScore - a.heuristicScore);
  return candidates;
}

/**
 * Computes a physically realistic, rule-abiding Carrom shot for the Computer opponent.
 * The AI executes this shot through the exact same physics engine as human players.
 */
export function computeAIShot(
  coins: ReadonlyArray<CarromCoin>,
  aiSide: CarromSide,
  queenStatus: QueenStatus,
  difficulty: CarromDifficulty
): CarromShotParams {
  const candidates = generateCandidates(coins, aiSide, queenStatus, difficulty);

  // Number of top candidates verified with real headless physics rollouts
  const rolloutBudget = difficulty === 'hard' ? 28 : difficulty === 'medium' ? 14 : 6;
  const shortlist = candidates.slice(0, rolloutBudget);

  let bestShot: CarromShotParams = {
    strikerX: shortlist[0].strikerX,
    vx: shortlist[0].vx,
    vy: shortlist[0].vy,
  };
  let bestScore = -Infinity;

  for (const cand of shortlist) {
    // On Hard, also test two power levels (standard & firmer) for top candidates
    const powerScales = difficulty === 'hard' ? [0.92, 1.06] : [1.0];
    for (const scale of powerScales) {
      const shot: CarromShotParams = {
        strikerX: cand.strikerX,
        vx: cand.vx * scale,
        vy: cand.vy * scale,
      };
      const speed = Math.hypot(shot.vx, shot.vy);
      if (speed > MAX_SHOT_SPEED || speed < MIN_SHOT_SPEED) continue;

      const simScore = scorePhysicsOutcome(coins, aiSide, queenStatus, shot, difficulty);
      if (simScore > bestScore) {
        bestScore = simScore;
        bestShot = shot;
      }
    }
  }

  // Apply natural human-like difficulty variance (zero cheating — purely aim/power noise)
  const angleNoiseRad =
    difficulty === 'easy'
      ? ((Math.random() - 0.5) * 9.5 * Math.PI) / 180
      : difficulty === 'medium'
        ? ((Math.random() - 0.5) * 3.0 * Math.PI) / 180
        : ((Math.random() - 0.5) * 0.65 * Math.PI) / 180;

  const powerJitter =
    difficulty === 'easy'
      ? 0.88 + Math.random() * 0.24
      : difficulty === 'medium'
        ? 0.95 + Math.random() * 0.1
        : 0.985 + Math.random() * 0.03;

  const cos = Math.cos(angleNoiseRad);
  const sin = Math.sin(angleNoiseRad);
  const finalVx = (bestShot.vx * cos - bestShot.vy * sin) * powerJitter;
  const finalVy = (bestShot.vx * sin + bestShot.vy * cos) * powerJitter;

  const finalSpeed = Math.hypot(finalVx, finalVy);
  const clampedScale =
    finalSpeed > MAX_SHOT_SPEED
      ? MAX_SHOT_SPEED / finalSpeed
      : finalSpeed < MIN_SHOT_SPEED
        ? MIN_SHOT_SPEED / (finalSpeed || 1)
        : 1;

  return {
    strikerX: Number(bestShot.strikerX.toFixed(2)),
    vx: Number((finalVx * clampedScale).toFixed(2)),
    vy: Number((finalVy * clampedScale).toFixed(2)),
  };
}
