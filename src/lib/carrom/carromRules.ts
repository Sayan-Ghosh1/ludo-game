import {
  CarromCoin,
  CarromLastEvent,
  CarromRuleResolution,
  CarromSide,
  QueenStatus,
} from '../../types/carrom';
import { RETURN_SPOT_CANDIDATES } from './constants';

export function findReturnSpot(coins: ReadonlyArray<CarromCoin>): { x: number; y: number } {
  const minClearSq = 34 * 34;

  for (const spot of RETURN_SPOT_CANDIDATES) {
    let clear = true;
    for (const c of coins) {
      if (c.pocketed) continue;
      const dx = c.x - spot.x;
      const dy = c.y - spot.y;
      if (dx * dx + dy * dy < minClearSq) {
        clear = false;
        break;
      }
    }
    if (clear) return { x: spot.x, y: spot.y };
  }

  // Fallback ring search around center
  for (let r = 74; r <= 180; r += 18) {
    for (let deg = 0; deg < 360; deg += 30) {
      const rad = (deg * Math.PI) / 180;
      const x = Number((400 + Math.cos(rad) * r).toFixed(2));
      const y = Number((400 + Math.sin(rad) * r).toFixed(2));
      let clear = true;
      for (const c of coins) {
        if (c.pocketed) continue;
        const dx = c.x - x;
        const dy = c.y - y;
        if (dx * dx + dy * dy < minClearSq) {
          clear = false;
          break;
        }
      }
      if (clear) return { x, y };
    }
  }

  return { x: 400, y: 400 };
}

function returnCoinToBoard(coins: CarromCoin[], coinId: string): CarromCoin[] {
  const spot = findReturnSpot(coins);
  return coins.map((c) =>
    c.id === coinId ? { ...c, x: spot.x, y: spot.y, vx: 0, vy: 0, pocketed: false } : c
  );
}

/**
 * Traditional Carrom Rules Engine.
 * Matches server-side PostgreSQL `carrom_submit_shot` logic identically so Online,
 * AI, and Local 2-Player modes share 100% consistent rules.
 */
export function resolveCarromShot(params: {
  previousCoins: ReadonlyArray<CarromCoin>;
  finalCoins: ReadonlyArray<CarromCoin>;
  shooterSide: CarromSide;
  shooterName: string;
  opponentName: string;
  previousQueenStatus: QueenStatus;
  previousFouls: Record<CarromSide, number>;
  strikerPocketed: boolean;
}): CarromRuleResolution {
  const ownSide = params.shooterSide;
  const oppSide: CarromSide = ownSide === 'white' ? 'black' : 'white';

  const prevById = new Map(params.previousCoins.map((c) => [c.id, c]));
  let coins: CarromCoin[] = params.finalCoins.map((c) => ({
    ...c,
    vx: 0,
    vy: 0,
  }));

  let newWhite = 0;
  let newBlack = 0;
  let newQueen = false;

  for (const c of coins) {
    const prev = prevById.get(c.id);
    if (c.pocketed && prev && !prev.pocketed) {
      if (c.type === 'white') newWhite++;
      else if (c.type === 'black') newBlack++;
      else if (c.type === 'queen') newQueen = true;
    }
  }

  const ownNew = ownSide === 'white' ? newWhite : newBlack;
  const oppNew = ownSide === 'white' ? newBlack : newWhite;

  const fouls: Record<CarromSide, number> = {
    white: params.previousFouls.white,
    black: params.previousFouls.black,
  };

  let queenStatus: QueenStatus = params.previousQueenStatus;
  let foulOccurred = Boolean(params.strikerPocketed);
  let returnQueen = false;
  let queenPocketed = false;
  let queenCovered = false;
  let eventType: CarromLastEvent['type'] = 'shot';

  // 1. Handle striker foul vs clean Queen state machine
  if (foulOccurred) {
    fouls[ownSide] += 1;

    if (newQueen || queenStatus === `pending_${ownSide}`) {
      returnQueen = true;
      queenStatus = 'on_board';
    }

    // Penalty: return one already-pocketed own coin to the board
    const pocketedOwn = coins.find((c) => c.type === ownSide && c.pocketed);
    if (pocketedOwn) {
      coins = returnCoinToBoard(coins, pocketedOwn.id);
    }
  } else {
    if (queenStatus === `pending_${ownSide}`) {
      if (ownNew > 0) {
        queenStatus = `covered_${ownSide}`;
        queenCovered = true;
        eventType = 'queen_cover';
      } else {
        returnQueen = true;
        queenStatus = 'on_board';
      }
    } else if (newQueen) {
      queenPocketed = true;
      if (ownNew > 0) {
        queenStatus = `covered_${ownSide}`;
        queenCovered = true;
        eventType = 'queen_cover';
      } else {
        queenStatus = `pending_${ownSide}`;
        eventType = 'queen_pocket';
      }
    }
  }

  if (returnQueen) {
    coins = returnCoinToBoard(coins, 'q');
  }

  // 2. Count remaining coins
  let remWhite = coins.filter((c) => c.type === 'white' && !c.pocketed).length;
  let remBlack = coins.filter((c) => c.type === 'black' && !c.pocketed).length;

  // Traditional rule: cannot clear all 9 coins while Queen is still on_board
  let improperLastCoinFoul = false;
  if (remWhite === 0 && queenStatus === 'on_board') {
    const anyWhite = coins.find((c) => c.type === 'white' && c.pocketed);
    if (anyWhite) {
      coins = returnCoinToBoard(coins, anyWhite.id);
      remWhite = 1;
      foulOccurred = true;
      improperLastCoinFoul = true;
    }
  }
  if (remBlack === 0 && queenStatus === 'on_board') {
    const anyBlack = coins.find((c) => c.type === 'black' && c.pocketed);
    if (anyBlack) {
      coins = returnCoinToBoard(coins, anyBlack.id);
      remBlack = 1;
      foulOccurred = true;
      improperLastCoinFoul = true;
    }
  }

  const remaining: Record<CarromSide, number> = { white: remWhite, black: remBlack };
  const scores: Record<CarromSide, number> = {
    white: 9 - remWhite + (queenStatus === 'covered_white' ? 3 : 0),
    black: 9 - remBlack + (queenStatus === 'covered_black' ? 3 : 0),
  };

  // 3. Determine winner
  let winnerSide: CarromSide | null = null;
  const queenResolved = queenStatus === 'covered_white' || queenStatus === 'covered_black';
  if (remWhite === 0 && queenResolved) {
    winnerSide = 'white';
  } else if (remBlack === 0 && queenResolved) {
    winnerSide = 'black';
  }

  // 4. Turn & event messaging
  let keepTurn = false;
  let nextTurnSide: CarromSide = oppSide;
  let message = '';

  if (winnerSide) {
    eventType = 'win';
    nextTurnSide = winnerSide;
    const winnerName = winnerSide === ownSide ? params.shooterName : params.opponentName;
    message = `${winnerName} cleared all ${winnerSide} coins and won the match!`;
  } else {
    keepTurn = !foulOccurred && (ownNew > 0 || newQueen);
    nextTurnSide = keepTurn ? ownSide : oppSide;

    if (improperLastCoinFoul) {
      eventType = 'foul';
      message = `Queen must be pocketed before clearing the final coin — 1 coin returned to center. ${params.opponentName}'s turn.`;
    } else if (foulOccurred) {
      eventType = 'foul';
      message = `${params.shooterName} committed a striker foul! Turn passes to ${params.opponentName}.`;
    } else if (queenCovered) {
      message = `${params.shooterName} covered the Red Queen (+3 pts) and shoots again!`;
    } else if (queenPocketed) {
      message = `${params.shooterName} pocketed the Red Queen! Pocket a ${ownSide} coin next to cover it.`;
    } else if (returnQueen) {
      eventType = 'foul';
      message = `${params.shooterName} failed to cover the Queen — it returns to center. ${params.opponentName}'s turn.`;
    } else if (ownNew > 0) {
      eventType = 'pocket';
      message = `${params.shooterName} pocketed ${ownNew} ${ownSide} ${ownNew === 1 ? 'coin' : 'coins'} and continues!`;
    } else if (oppNew > 0) {
      message = `${params.shooterName} pocketed an opponent's coin. ${params.opponentName}'s turn.`;
    } else {
      message = `${params.shooterName} took a shot. ${params.opponentName}'s turn.`;
    }
  }

  return {
    coins,
    scores,
    remaining,
    queenStatus,
    fouls,
    nextTurnSide,
    keepTurn,
    winnerSide,
    foulOccurred,
    queenPocketed,
    queenCovered,
    ownPocketedCount: ownNew,
    oppPocketedCount: oppNew,
    eventType,
    message,
  };
}
