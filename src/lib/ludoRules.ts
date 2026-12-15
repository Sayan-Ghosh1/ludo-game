import { PlayerColor, TokensMap } from '../types/ludo';

export const PLAYER_COLORS: PlayerColor[] = ['red', 'green', 'yellow', 'blue'];

export const COLOR_META: Record<
  PlayerColor,
  {
    label: string;
    shortLabel: string;
    hex: string;
    lightHex: string;
    darkHex: string;
    swatchGradient: string;
    cellFill: string;
    cellStroke: string;
    softBg: string;
    ringClass: string;
    textClass: string;
    badgeBg: string;
  }
> = {
  red: {
    label: 'Chrome Silver',
    shortLabel: 'Chrome',
    hex: '#D4D8DC',
    lightHex: '#FFFFFF',
    darkHex: '#7A8188',
    swatchGradient:
      'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #E2E5E8 38%, #9AA0A6 75%, #5C6268 100%)',
    cellFill: '#F4F6F7',
    cellStroke: '#7A8187',
    softBg: 'rgba(226, 229, 232, 0.14)',
    ringClass: 'ring-zinc-300',
    textClass: 'text-zinc-200',
    badgeBg: 'bg-zinc-300',
  },
  green: {
    label: 'Obsidian Black',
    shortLabel: 'Obsidian',
    hex: '#1C1F24',
    lightHex: '#6B7280',
    darkHex: '#050608',
    swatchGradient:
      'radial-gradient(circle at 32% 28%, #737B86 0%, #24282E 38%, #0E1013 76%, #040506 100%)',
    cellFill: '#111316',
    cellStroke: '#4B525C',
    softBg: 'rgba(63, 68, 76, 0.22)',
    ringClass: 'ring-zinc-500',
    textClass: 'text-zinc-400',
    badgeBg: 'bg-zinc-900',
  },
  yellow: {
    label: 'Champagne Gold',
    shortLabel: 'Gold',
    hex: '#D6B882',
    lightHex: '#FFF5DC',
    darkHex: '#846736',
    swatchGradient:
      'radial-gradient(circle at 32% 28%, #FFF8E7 0%, #E2C99A 38%, #B08E54 75%, #6E5429 100%)',
    cellFill: '#D4B67E',
    cellStroke: '#8A6B38',
    softBg: 'rgba(226, 201, 154, 0.16)',
    ringClass: 'ring-[#E2C99A]',
    textClass: 'text-[#E2C99A]',
    badgeBg: 'bg-[#C9AA71]',
  },
  blue: {
    label: 'Steel Platinum',
    shortLabel: 'Platinum',
    hex: '#5F7185',
    lightHex: '#CBD8E6',
    darkHex: '#2A3644',
    swatchGradient:
      'radial-gradient(circle at 32% 28%, #DCE7F2 0%, #7F93A8 40%, #445568 76%, #202B38 100%)',
    cellFill: '#556679',
    cellStroke: '#2E3B4A',
    softBg: 'rgba(116, 138, 161, 0.18)',
    ringClass: 'ring-slate-400',
    textClass: 'text-slate-300',
    badgeBg: 'bg-slate-600',
  },
};

/**
 * Clockwise starting index on the 52-square shared outer track.
 * Red: top-left -> enters at (6,1) index 0
 * Green: top-right -> enters at (1,8) index 13
 * Yellow: bottom-right -> enters at (8,13) index 26
 * Blue: bottom-left -> enters at (13,6) index 39
 */
export const START_TRACK_OFFSET: Record<PlayerColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/**
 * 8 safe squares on the 52-square outer track:
 * 4 starting squares (0, 13, 26, 39) + 4 star safe squares (8, 21, 34, 47).
 */
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

export const STAR_TRACK_INDICES = new Set<number>([8, 21, 34, 47]);

export const HOME_POSITION = -1;
export const LAST_OUTER_STEP = 50; // relative position 0..50 are on the 52-cell outer loop
export const HOME_COLUMN_START = 51; // relative position 51..55 are the 5 colored home column cells
export const FINISH_POSITION = 56; // relative position 56 is finished in center triangle

/**
 * Coordinates [row, col] on the 15x15 traditional Ludo board (0-indexed)
 * for every index 0..51 of the clockwise shared track.
 */
export const OUTER_TRACK_COORDS: ReadonlyArray<[number, number]> = [
  // Red arm -> up Green left column (0..12)
  [6, 1], // 0  Red start (Safe)
  [6, 2], // 1
  [6, 3], // 2
  [6, 4], // 3
  [6, 5], // 4
  [5, 6], // 5
  [4, 6], // 6
  [3, 6], // 7
  [2, 6], // 8  Star safe
  [1, 6], // 9
  [0, 6], // 10
  [0, 7], // 11 Green home entry turn
  [0, 8], // 12
  // Green arm -> across right wing (13..25)
  [1, 8], // 13 Green start (Safe)
  [2, 8], // 14
  [3, 8], // 15
  [4, 8], // 16
  [5, 8], // 17
  [6, 9], // 18
  [6, 10], // 19
  [6, 11], // 20
  [6, 12], // 21 Star safe
  [6, 13], // 22
  [6, 14], // 23
  [7, 14], // 24 Yellow home entry turn
  [8, 14], // 25
  // Yellow arm -> down bottom right column (26..38)
  [8, 13], // 26 Yellow start (Safe)
  [8, 12], // 27
  [8, 11], // 28
  [8, 10], // 29
  [8, 9], // 30
  [9, 8], // 31
  [10, 8], // 32
  [11, 8], // 33
  [12, 8], // 34 Star safe
  [13, 8], // 35
  [14, 8], // 36
  [14, 7], // 37 Blue home entry turn
  [14, 6], // 38
  // Blue arm -> across left wing (39..51)
  [13, 6], // 39 Blue start (Safe)
  [12, 6], // 40
  [11, 6], // 41
  [10, 6], // 42
  [9, 6], // 43
  [8, 5], // 44
  [8, 4], // 45
  [8, 3], // 46
  [8, 2], // 47 Star safe
  [8, 1], // 48
  [8, 0], // 49
  [7, 0], // 50 Red home entry turn
  [6, 0], // 51
];

/**
 * 5 home column cells (relative positions 51..55) for each color.
 */
export const HOME_COLUMN_COORDS: Record<PlayerColor, ReadonlyArray<[number, number]>> = {
  red: [
    [7, 1],
    [7, 2],
    [7, 3],
    [7, 4],
    [7, 5],
  ],
  green: [
    [1, 7],
    [2, 7],
    [3, 7],
    [4, 7],
    [5, 7],
  ],
  yellow: [
    [7, 13],
    [7, 12],
    [7, 11],
    [7, 10],
    [7, 9],
  ],
  blue: [
    [13, 7],
    [12, 7],
    [11, 7],
    [10, 7],
    [9, 7],
  ],
};

/**
 * Exact [row, col] center coordinates for the 4 tokens resting inside each home yard.
 */
export const HOME_YARD_SLOTS: Record<PlayerColor, ReadonlyArray<[number, number]>> = {
  red: [
    [1.85, 1.85],
    [1.85, 3.65],
    [3.65, 1.85],
    [3.65, 3.65],
  ],
  green: [
    [1.85, 10.85],
    [1.85, 12.65],
    [3.65, 10.85],
    [3.65, 12.65],
  ],
  yellow: [
    [10.85, 10.85],
    [10.85, 12.65],
    [12.65, 10.85],
    [12.65, 12.65],
  ],
  blue: [
    [10.85, 1.85],
    [10.85, 3.65],
    [12.65, 1.85],
    [12.65, 3.65],
  ],
};

/**
 * Exact [row, col] coordinates inside the central 3x3 finishing triangle for finished tokens.
 */
export const FINISH_SLOTS: Record<PlayerColor, ReadonlyArray<[number, number]>> = {
  red: [
    [6.6, 6.22],
    [7.0, 6.22],
    [7.4, 6.22],
    [7.0, 6.55],
  ],
  green: [
    [6.22, 6.6],
    [6.22, 7.0],
    [6.22, 7.4],
    [6.55, 7.0],
  ],
  yellow: [
    [6.6, 7.78],
    [7.0, 7.78],
    [7.4, 7.78],
    [7.0, 7.45],
  ],
  blue: [
    [7.78, 6.6],
    [7.78, 7.0],
    [7.78, 7.4],
    [7.45, 7.0],
  ],
};

export function createInitialTokens(): TokensMap {
  return {
    red: [-1, -1, -1, -1],
    green: [-1, -1, -1, -1],
    yellow: [-1, -1, -1, -1],
    blue: [-1, -1, -1, -1],
  };
}

export function toGlobalTrackIndex(color: PlayerColor, relPos: number): number | null {
  if (relPos < 0 || relPos > LAST_OUTER_STEP) return null;
  return (START_TRACK_OFFSET[color] + relPos) % 52;
}

export function isSafeGlobalTrack(globalIndex: number | null): boolean {
  return globalIndex !== null && SAFE_TRACK_INDICES.has(globalIndex);
}

export function canMoveToken(relPos: number, diceValue: number): boolean {
  if (diceValue < 1 || diceValue > 6) return false;
  if (relPos === HOME_POSITION) {
    return diceValue === 6;
  }
  if (relPos >= FINISH_POSITION) {
    return false;
  }
  return relPos + diceValue <= FINISH_POSITION;
}

export function getTargetPosition(relPos: number, diceValue: number): number | null {
  if (!canMoveToken(relPos, diceValue)) return null;
  if (relPos === HOME_POSITION) return 0;
  return relPos + diceValue;
}

export function getValidTokenIndices(
  tokens: TokensMap,
  color: PlayerColor,
  diceValue: number
): number[] {
  const playerTokens = tokens[color] ?? [-1, -1, -1, -1];
  const valid: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (canMoveToken(playerTokens[i], diceValue)) {
      valid.push(i);
    }
  }
  return valid;
}

/**
 * Returns the [row, col] board position (centered within cell, e.g. row+0.5)
 * for rendering on a 15x15 coordinate space (0..15).
 */
export function getTokenBoardPoint(
  color: PlayerColor,
  tokenIndex: number,
  relPos: number
): { x: number; y: number; cellKey: string } {
  if (relPos === HOME_POSITION) {
    const [r, c] = HOME_YARD_SLOTS[color][tokenIndex];
    return { x: c + 0.25, y: r + 0.25, cellKey: `yard-${color}-${tokenIndex}` };
  }
  if (relPos === FINISH_POSITION) {
    const [r, c] = FINISH_SLOTS[color][tokenIndex];
    return { x: c + 0.5, y: r + 0.5, cellKey: `finish-${color}-${tokenIndex}` };
  }
  if (relPos >= HOME_COLUMN_START && relPos < FINISH_POSITION) {
    const [r, c] = HOME_COLUMN_COORDS[color][relPos - HOME_COLUMN_START];
    return { x: c + 0.5, y: r + 0.5, cellKey: `cell-${r}-${c}` };
  }
  const globalIdx = toGlobalTrackIndex(color, relPos)!;
  const [r, c] = OUTER_TRACK_COORDS[globalIdx];
  return { x: c + 0.5, y: r + 0.5, cellKey: `cell-${r}-${c}` };
}

/**
 * Generates the exact step-by-step sequence of relative positions for smooth hop animation.
 */
export function getStepPath(fromPos: number, toPos: number): number[] {
  if (fromPos === HOME_POSITION && toPos === 0) {
    return [0];
  }
  const steps: number[] = [];
  for (let p = fromPos + 1; p <= toPos; p++) {
    steps.push(p);
  }
  return steps;
}
