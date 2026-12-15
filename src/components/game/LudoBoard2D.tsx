import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { GameLastEvent, PlayerColor, RoomPlayer, TokensMap } from '../../types/ludo';
import {
  COLOR_META,
  HOME_COLUMN_COORDS,
  HOME_YARD_SLOTS,
  OUTER_TRACK_COORDS,
  PLAYER_COLORS,
  STAR_TRACK_INDICES,
  getTargetPosition,
  getTokenBoardPoint,
} from '../../lib/ludoRules';
import { MetallicPawn, MetallicPawnDefs } from './MetallicPawn';

export interface LudoBoard2DProps {
  tokens: TokensMap;
  activeColors: PlayerColor[];
  players: RoomPlayer[];
  currentTurnColor: PlayerColor;
  validTokenIndices: number[];
  canInteract: boolean;
  diceValue: number | null;
  lastEvent: GameLastEvent | null;
  onSelectToken: (tokenIndex: number) => void;
}

const CELL = 100;
const CELL_RADIUS = 38.5;

function StarEmblem({
  cx,
  cy,
  fill = '#484F54',
  stroke = 'rgba(255,255,255,0.45)',
}: {
  cx: number;
  cy: number;
  fill?: string;
  stroke?: string;
}) {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 20.5 : 9.2;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return <polygon points={points.join(' ')} fill={fill} stroke={stroke} strokeWidth={1.3} />;
}

function DirectionArrow({
  x,
  y,
  rotate,
  color,
}: {
  x: number;
  y: number;
  rotate: number;
  color: string;
}) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate})`}>
      <path
        d="M -15 0 L 13 0 M 3 -10 L 14 0 L 3 10"
        stroke={color}
        strokeWidth={4.8}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </g>
  );
}

const STACK_OFFSETS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-22, -8],
    [22, 10],
  ],
  3: [
    [0, -18],
    [-22, 14],
    [22, 14],
  ],
  4: [
    [-21, -16],
    [21, -16],
    [-21, 16],
    [21, 16],
  ],
};

const START_SQUARE_CONFIG: Record<number, { color: PlayerColor; arrowRotate: number }> = {
  0: { color: 'red', arrowRotate: 0 },
  13: { color: 'green', arrowRotate: 90 },
  26: { color: 'yellow', arrowRotate: 180 },
  39: { color: 'blue', arrowRotate: 270 },
};

const HOME_ENTRY_ARROWS: Array<{ x: number; y: number; rotate: number; color: PlayerColor }> = [
  { x: 50, y: 750, rotate: 0, color: 'red' },
  { x: 750, y: 50, rotate: 90, color: 'green' },
  { x: 1450, y: 750, rotate: 180, color: 'yellow' },
  { x: 750, y: 1450, rotate: 270, color: 'blue' },
];

const YARD_QUADRANTS: ReadonlyArray<{ color: PlayerColor; x: number; y: number }> = [
  { color: 'red', x: 0, y: 0 },
  { color: 'green', x: 900, y: 0 },
  { color: 'yellow', x: 900, y: 900 },
  { color: 'blue', x: 0, y: 900 },
];

function buildTrackConnectorPaths(): { outerLoop: string; homeSpokes: string[] } {
  const outerSegments: string[] = [];
  for (let i = 0; i < OUTER_TRACK_COORDS.length; i++) {
    const [r1, c1] = OUTER_TRACK_COORDS[i];
    const [r2, c2] = OUTER_TRACK_COORDS[(i + 1) % OUTER_TRACK_COORDS.length];
    outerSegments.push(
      `M ${c1 * CELL + 50} ${r1 * CELL + 50} L ${c2 * CELL + 50} ${r2 * CELL + 50}`
    );
  }

  const entryCoords: Record<PlayerColor, [number, number]> = {
    red: [7, 0],
    green: [0, 7],
    yellow: [7, 14],
    blue: [14, 7],
  };

  const homeSpokes = PLAYER_COLORS.map((color) => {
    const [er, ec] = entryCoords[color];
    const coords = HOME_COLUMN_COORDS[color];
    const parts = [`M ${ec * CELL + 50} ${er * CELL + 50}`];
    for (const [r, c] of coords) {
      parts.push(`L ${c * CELL + 50} ${r * CELL + 50}`);
    }
    return parts.join(' ');
  });

  return { outerLoop: outerSegments.join(' '), homeSpokes };
}

const TRACK_CONNECTORS = buildTrackConnectorPaths();

/**
 * High-contrast 2D metallic SVG fallback board used automatically when WebGL is unavailable
 * or when a user prefers classic top-down 2D rendering.
 */
export function LudoBoard2D({
  tokens,
  activeColors,
  players,
  currentTurnColor,
  validTokenIndices,
  canInteract,
  diceValue,
  lastEvent,
  onSelectToken,
}: LudoBoard2DProps) {
  const [hoveredTokenIdx, setHoveredTokenIdx] = useState<number | null>(null);

  const playerByColor = useMemo(() => {
    const map = new Map<PlayerColor, RoomPlayer>();
    for (const p of players) map.set(p.color, p);
    return map;
  }, [players]);

  const renderedTokens = useMemo(() => {
    const items: Array<{
      id: string;
      color: PlayerColor;
      tokenIndex: number;
      relPos: number;
      x: number;
      y: number;
      cellKey: string;
      isSelectable: boolean;
    }> = [];

    for (const color of activeColors) {
      const arr = tokens[color] ?? [-1, -1, -1, -1];
      for (let i = 0; i < 4; i++) {
        const relPos = arr[i];
        const pt = getTokenBoardPoint(color, i, relPos);
        const isSelectable =
          canInteract && color === currentTurnColor && validTokenIndices.includes(i);
        items.push({
          id: `${color}-${i}`,
          color,
          tokenIndex: i,
          relPos,
          x: pt.x * CELL,
          y: pt.y * CELL,
          cellKey: pt.cellKey,
          isSelectable,
        });
      }
    }

    const groups = new Map<string, typeof items>();
    for (const item of items) {
      const list = groups.get(item.cellKey) ?? [];
      list.push(item);
      groups.set(item.cellKey, list);
    }

    return items
      .map((item) => {
        const group = groups.get(item.cellKey) ?? [item];
        const idxInGroup = group.findIndex((g) => g.id === item.id);
        const count = Math.min(group.length, 4);
        const offsets = STACK_OFFSETS[count] ?? STACK_OFFSETS[4];
        const [ox, oy] = offsets[idxInGroup % offsets.length];
        const scale = group.length === 1 ? 1.0 : group.length === 2 ? 0.78 : 0.68;
        return {
          ...item,
          finalX: item.x + ox,
          finalY: item.y + oy,
          scale,
          stackCount: group.length,
        };
      })
      .sort((a, b) => {
        if (a.isSelectable !== b.isSelectable) {
          return Number(a.isSelectable) - Number(b.isSelectable);
        }
        return a.finalY - b.finalY;
      });
  }, [activeColors, canInteract, currentTurnColor, tokens, validTokenIndices]);

  const previewTarget = useMemo(() => {
    if (!canInteract || hoveredTokenIdx === null || diceValue === null) return null;
    if (!validTokenIndices.includes(hoveredTokenIdx)) return null;
    const fromPos = tokens[currentTurnColor][hoveredTokenIdx];
    const targetPos = getTargetPosition(fromPos, diceValue);
    if (targetPos === null) return null;
    const pt = getTokenBoardPoint(currentTurnColor, hoveredTokenIdx, targetPos);
    return { x: pt.x * CELL, y: pt.y * CELL };
  }, [canInteract, currentTurnColor, diceValue, hoveredTokenIdx, tokens, validTokenIndices]);

  const captureBurstPoint = useMemo(() => {
    if (!lastEvent || lastEvent.type !== 'capture' || lastEvent.to_pos === undefined) return null;
    const pt = getTokenBoardPoint(
      lastEvent.actor_color,
      lastEvent.token_index ?? 0,
      lastEvent.to_pos
    );
    return { x: pt.x * CELL, y: pt.y * CELL, key: lastEvent.timestamp };
  }, [lastEvent]);

  return (
    <div className="relative w-full h-full rounded-[13px] sm:rounded-[18px] overflow-hidden bg-[#121315]">
      <svg
        viewBox="0 0 1500 1500"
        className="w-full h-full block"
        role="img"
        aria-label="Interactive metallic Ludo game board (2D view)"
      >
        <defs>
          <clipPath id="lb2d-slab-clip">
            <rect x="0" y="0" width="1500" height="1500" rx="34" />
          </clipPath>
          <clipPath id="lb2d-center-clip">
            <rect x="610" y="610" width="280" height="280" rx="26" />
          </clipPath>
          <linearGradient id="lb2d-metal-base" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#C4C8C9" />
            <stop offset="24%" stopColor="#B6BBBB" />
            <stop offset="50%" stopColor="#AEB3B4" />
            <stop offset="78%" stopColor="#999FA1" />
            <stop offset="100%" stopColor="#848A8C" />
          </linearGradient>
          <radialGradient id="lb2d-cell-pearl" cx="34%" cy="28%" r="74%">
            <stop offset="0%" stopColor="#E2E4E4" />
            <stop offset="58%" stopColor="#D4D7D7" />
            <stop offset="100%" stopColor="#BDC2C3" />
          </radialGradient>
          <radialGradient id="lb2d-cell-safe" cx="34%" cy="28%" r="74%">
            <stop offset="0%" stopColor="#8F9598" />
            <stop offset="58%" stopColor="#777D80" />
            <stop offset="100%" stopColor="#5D6366" />
          </radialGradient>
          <radialGradient id="lb2d-dice-pad" cx="36%" cy="30%" r="74%">
            <stop offset="0%" stopColor="#343940" />
            <stop offset="58%" stopColor="#22262B" />
            <stop offset="100%" stopColor="#14171A" />
          </radialGradient>
          <radialGradient id="lb2d-mini-die" cx="32%" cy="26%" r="76%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="52%" stopColor="#E4E8EB" />
            <stop offset="100%" stopColor="#B8C0C5" />
          </radialGradient>
          <filter id="lb2d-cell-shadow" x="-18%" y="-18%" width="136%" height="142%">
            <feDropShadow dx="0" dy="2.5" stdDeviation="2.2" floodColor="#1A1E21" floodOpacity="0.28" />
          </filter>
          <radialGradient id="lb2d-cell-red" cx="32%" cy="26%" r="76%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="52%" stopColor="#E7EBEE" />
            <stop offset="100%" stopColor="#B8C0C5" />
          </radialGradient>
          <radialGradient id="lb2d-cell-green" cx="32%" cy="26%" r="76%">
            <stop offset="0%" stopColor="#434952" />
            <stop offset="38%" stopColor="#1B1E23" />
            <stop offset="100%" stopColor="#08090B" />
          </radialGradient>
          <radialGradient id="lb2d-cell-yellow" cx="32%" cy="26%" r="76%">
            <stop offset="0%" stopColor="#FAF0D7" />
            <stop offset="52%" stopColor="#D7B882" />
            <stop offset="100%" stopColor="#94743E" />
          </radialGradient>
          <radialGradient id="lb2d-cell-blue" cx="32%" cy="26%" r="76%">
            <stop offset="0%" stopColor="#B5C7D9" />
            <stop offset="50%" stopColor="#62758A" />
            <stop offset="100%" stopColor="#314050" />
          </radialGradient>
          <radialGradient id="lb2d-center-plate" cx="38%" cy="32%" r="74%">
            <stop offset="0%" stopColor="#31353A" />
            <stop offset="58%" stopColor="#1A1D21" />
            <stop offset="100%" stopColor="#0E1012" />
          </radialGradient>
          <MetallicPawnDefs prefix="lb2d" />
        </defs>

        <g clipPath="url(#lb2d-slab-clip)">
          <rect x="0" y="0" width="1500" height="1500" fill="url(#lb2d-metal-base)" />

          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={TRACK_CONNECTORS.outerLoop} stroke="rgba(45, 50, 54, 0.24)" strokeWidth={3.6} />
            <path d={TRACK_CONNECTORS.outerLoop} stroke="rgba(255, 255, 255, 0.68)" strokeWidth={1.8} />
            {TRACK_CONNECTORS.homeSpokes.map((d, idx) => (
              <g key={`spoke-${idx}`}>
                <path d={d} stroke="rgba(45, 50, 54, 0.28)" strokeWidth={3.8} />
                <path d={d} stroke="rgba(255, 255, 255, 0.62)" strokeWidth={1.6} />
              </g>
            ))}
          </g>

          {OUTER_TRACK_COORDS.map(([r, c], trackIdx) => {
            const cx = c * CELL + 50;
            const cy = r * CELL + 50;
            const startCfg = START_SQUARE_CONFIG[trackIdx];
            const isStar = STAR_TRACK_INDICES.has(trackIdx);

            if (startCfg) {
              const startColor = startCfg.color;
              const isDark = startColor === 'green' || startColor === 'blue';
              return (
                <g key={`track-${trackIdx}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={CELL_RADIUS}
                    fill={`url(#lb2d-cell-${startColor})`}
                    stroke={COLOR_META[startColor].cellStroke}
                    strokeWidth={2.2}
                  />
                  <DirectionArrow
                    x={cx}
                    y={cy}
                    rotate={startCfg.arrowRotate}
                    color={isDark ? '#F3F4F6' : '#1E2226'}
                  />
                </g>
              );
            }

            return (
              <g key={`track-${trackIdx}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={CELL_RADIUS}
                  fill={isStar ? 'url(#lb2d-cell-safe)' : 'url(#lb2d-cell-pearl)'}
                  stroke={isStar ? '#4B5053' : '#7D8486'}
                  strokeWidth={isStar ? 3.2 : 3}
                  filter="url(#lb2d-cell-shadow)"
                />
                {!isStar && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={CELL_RADIUS - 3.2}
                    fill="none"
                    stroke="#E2E4E4"
                    strokeOpacity={0.72}
                    strokeWidth={1.4}
                    pointerEvents="none"
                  />
                )}
                {isStar && (
                  <StarEmblem
                    cx={cx}
                    cy={cy}
                    fill="#E2E4E4"
                    stroke="rgba(22, 26, 30, 0.58)"
                  />
                )}
              </g>
            );
          })}

          {HOME_ENTRY_ARROWS.map(({ x, y, rotate, color }) => (
            <DirectionArrow
              key={`entry-arrow-${color}`}
              x={x}
              y={y}
              rotate={rotate}
              color={color === 'yellow' ? '#7E6130' : '#24292E'}
            />
          ))}

          {PLAYER_COLORS.map((color) =>
            HOME_COLUMN_COORDS[color].map(([r, c], idx) => (
              <circle
                key={`home-col-${color}-${idx}`}
                cx={c * CELL + 50}
                cy={r * CELL + 50}
                r={CELL_RADIUS}
                fill={`url(#lb2d-cell-${color})`}
                stroke={COLOR_META[color].cellStroke}
                strokeWidth={2.8}
                filter="url(#lb2d-cell-shadow)"
              />
            ))
          )}

          {YARD_QUADRANTS.map(({ color, x, y }) => {
            const isTurn = currentTurnColor === color;
            const isActive = activeColors.includes(color);
            const player = playerByColor.get(color);
            const meta = COLOR_META[color];
            const dieVal = diceValue ?? 6;
            const miniPips: Record<number, Array<[number, number]>> = {
              1: [[0, 0]],
              2: [[-14, -14], [14, 14]],
              3: [[-14, -14], [0, 0], [14, 14]],
              4: [[-14, -14], [14, -14], [-14, 14], [14, 14]],
              5: [[-14, -14], [14, -14], [0, 0], [-14, 14], [14, 14]],
              6: [[-14, -16], [14, -16], [-14, 0], [14, 0], [-14, 16], [14, 16]],
            };

            return (
              <g key={`yard-${color}`} opacity={isActive ? 1 : 0.42}>
                <rect
                  x={x + 52}
                  y={y + 52}
                  width={496}
                  height={496}
                  rx={44}
                  fill="rgba(255, 255, 255, 0.14)"
                  stroke={isTurn ? '#FFFFFF' : 'rgba(52, 57, 61, 0.28)'}
                  strokeWidth={isTurn ? 4.5 : 2.4}
                />

                {/* Distinct Recessed Dark Gunmetal Dice Staging Pad at Yard Center */}
                <circle
                  cx={x + 300}
                  cy={y + 300}
                  r={64}
                  fill="url(#lb2d-dice-pad)"
                  stroke={isTurn ? '#E2C99A' : '#929899'}
                  strokeWidth={isTurn ? 4.2 : 2.8}
                  filter="url(#lb2d-cell-shadow)"
                />

                {/* High-contrast chrome die resting on the active player's staging pad */}
                {isTurn && (
                  <g transform={`translate(${x + 300}, ${y + 300})`}>
                    <rect
                      x={-34}
                      y={-34}
                      width={68}
                      height={68}
                      rx={14}
                      fill="url(#lb2d-mini-die)"
                      stroke="#6E757A"
                      strokeWidth={2.4}
                    />
                    {(miniPips[dieVal] ?? miniPips[6]).map(([px, py], pIdx) => (
                      <circle key={pIdx} cx={px} cy={py} r={5.4} fill="#08090B" />
                    ))}
                  </g>
                )}

                {HOME_YARD_SLOTS[color].map(([r, c], idx) => (
                  <circle
                    key={`pad-${color}-${idx}`}
                    cx={(c + 0.25) * CELL}
                    cy={(r + 0.25) * CELL}
                    r={46}
                    fill={`url(#lb2d-cell-${color})`}
                    stroke={meta.cellStroke}
                    strokeWidth={2.8}
                    filter="url(#lb2d-cell-shadow)"
                  />
                ))}
                <text
                  x={x + 300}
                  y={y + 518}
                  textAnchor="middle"
                  fill="#14171A"
                  fontSize="28"
                  fontWeight="700"
                  fontFamily="Montserrat, sans-serif"
                >
                  {(player ? player.nickname : meta.label).slice(0, 14)}
                </text>
              </g>
            );
          })}

          <rect
            x="604"
            y="604"
            width="292"
            height="292"
            rx="32"
            fill="url(#lb2d-center-plate)"
            stroke="rgba(255,255,255,0.52)"
            strokeWidth={3}
          />
          <g clipPath="url(#lb2d-center-clip)">
            <polygon points="610,610 610,890 750,750" fill="url(#lb2d-cell-red)" stroke="rgba(255,255,255,0.55)" strokeWidth={2.5} />
            <polygon points="610,610 890,610 750,750" fill="url(#lb2d-cell-green)" stroke="rgba(255,255,255,0.35)" strokeWidth={2.5} />
            <polygon points="890,610 890,890 750,750" fill="url(#lb2d-cell-yellow)" stroke="rgba(255,255,255,0.5)" strokeWidth={2.5} />
            <polygon points="610,890 890,890 750,750" fill="url(#lb2d-cell-blue)" stroke="rgba(255,255,255,0.42)" strokeWidth={2.5} />
          </g>
          <circle cx="750" cy="750" r="52" fill="url(#lb2d-center-plate)" stroke="#E2E4E4" strokeWidth={3.5} />
          <path
            d="M 727 765 L 732 739 L 743 751 L 750 733 L 757 751 L 768 739 L 773 765 Z"
            fill="#E2C99A"
          />

          {previewTarget && (
            <circle
              cx={previewTarget.x}
              cy={previewTarget.y}
              r={40}
              fill="rgba(226, 201, 154, 0.2)"
              stroke="#E2C99A"
              strokeWidth={4.5}
              strokeDasharray="10 7"
              pointerEvents="none"
            />
          )}

          <AnimatePresence>
            {captureBurstPoint && (
              <motion.circle
                key={captureBurstPoint.key}
                cx={captureBurstPoint.x}
                cy={captureBurstPoint.y}
                initial={{ r: 20, opacity: 0.95, strokeWidth: 12 }}
                animate={{ r: 96, opacity: 0, strokeWidth: 2 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                fill="none"
                stroke="#E2C99A"
                pointerEvents="none"
              />
            )}
          </AnimatePresence>

          {renderedTokens.map((t) => {
            const meta = COLOR_META[t.color];
            return (
              <motion.g
                key={t.id}
                initial={false}
                animate={{
                  x: t.finalX,
                  y: t.finalY,
                  scale: t.isSelectable ? t.scale * 1.1 : t.scale,
                }}
                transition={{ type: 'spring', stiffness: 340, damping: 26, mass: 0.7 }}
                onClick={() => {
                  if (t.isSelectable) {
                    setHoveredTokenIdx(null);
                    onSelectToken(t.tokenIndex);
                  }
                }}
                onMouseEnter={() => t.isSelectable && setHoveredTokenIdx(t.tokenIndex)}
                onMouseLeave={() => setHoveredTokenIdx(null)}
                style={{ cursor: t.isSelectable ? 'pointer' : 'default' }}
                role={t.isSelectable ? 'button' : undefined}
                tabIndex={t.isSelectable ? 0 : undefined}
                aria-label={
                  t.isSelectable
                    ? `Move ${meta.label} token ${t.tokenIndex + 1}`
                    : `${meta.label} token ${t.tokenIndex + 1}`
                }
                onKeyDown={(e) => {
                  if (t.isSelectable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setHoveredTokenIdx(null);
                    onSelectToken(t.tokenIndex);
                  }
                }}
              >
                {t.isSelectable && <circle cx={0} cy={0} r={62} fill="transparent" />}
                {t.isSelectable && (
                  <motion.circle
                    cx={0}
                    cy={12}
                    r={42}
                    fill="rgba(226, 201, 154, 0.16)"
                    stroke="#E2C99A"
                    strokeWidth={6}
                    initial={{ scale: 0.9, opacity: 0.95 }}
                    animate={{ scale: [0.92, 1.16, 0.92], opacity: [0.95, 0.42, 0.95] }}
                    transition={{ repeat: Infinity, duration: 1.15, ease: 'easeInOut' }}
                  />
                )}
                <MetallicPawn color={t.color} prefix="lb2d" tokenNumber={t.tokenIndex + 1} showNumber />
              </motion.g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
