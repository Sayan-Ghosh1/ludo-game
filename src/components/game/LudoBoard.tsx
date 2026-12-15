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

interface LudoBoardProps {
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

function StarIcon({ cx, cy, fill = '#94A3B8' }: { cx: number; cy: number; fill?: string }) {
  const points: string[] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 28 : 12;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    points.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
  }
  return <polygon points={points.join(' ')} fill={fill} opacity={0.85} />;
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
        d="M -18 0 L 14 0 M 4 -12 L 16 0 L 4 12"
        stroke={color}
        strokeWidth={6}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        opacity={0.9}
      />
    </g>
  );
}

const STACK_OFFSETS: Record<number, Array<[number, number]>> = {
  1: [[0, 0]],
  2: [
    [-19, -12],
    [19, 12],
  ],
  3: [
    [0, -20],
    [-20, 15],
    [20, 15],
  ],
  4: [
    [-19, -19],
    [19, -19],
    [-19, 19],
    [19, 19],
  ],
};

export function LudoBoard({
  tokens,
  activeColors,
  players,
  currentTurnColor,
  validTokenIndices,
  canInteract,
  diceValue,
  lastEvent,
  onSelectToken,
}: LudoBoardProps) {
  const [hoveredTokenIdx, setHoveredTokenIdx] = useState<number | null>(null);

  const playerByColor = useMemo(() => {
    const map = new Map<PlayerColor, RoomPlayer>();
    for (const p of players) map.set(p.color, p);
    return map;
  }, [players]);

  // Compute grouped positions so tokens sharing a square fan out cleanly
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
        const scale = group.length === 1 ? 1 : group.length === 2 ? 0.84 : 0.74;
        return {
          ...item,
          finalX: item.x + ox,
          finalY: item.y + oy,
          scale,
          stackCount: group.length,
        };
      })
      // Render selectable tokens last so they always sit cleanly on top for tapping/clicking
      .sort((a, b) => Number(a.isSelectable) - Number(b.isSelectable));
  }, [activeColors, canInteract, currentTurnColor, tokens, validTokenIndices]);

  // Destination preview marker when hovering a selectable token
  const previewTarget = useMemo(() => {
    if (!canInteract || hoveredTokenIdx === null || diceValue === null) return null;
    if (!validTokenIndices.includes(hoveredTokenIdx)) return null;
    const fromPos = tokens[currentTurnColor][hoveredTokenIdx];
    const targetPos = getTargetPosition(fromPos, diceValue);
    if (targetPos === null) return null;
    const pt = getTokenBoardPoint(currentTurnColor, hoveredTokenIdx, targetPos);
    return { x: pt.x * CELL, y: pt.y * CELL };
  }, [canInteract, currentTurnColor, diceValue, hoveredTokenIdx, tokens, validTokenIndices]);

  // Capture burst position
  const captureBurstPoint = useMemo(() => {
    if (!lastEvent || lastEvent.type !== 'capture' || lastEvent.to_pos === undefined) return null;
    const pt = getTokenBoardPoint(
      lastEvent.actor_color,
      lastEvent.token_index ?? 0,
      lastEvent.to_pos
    );
    return { x: pt.x * CELL, y: pt.y * CELL, key: lastEvent.timestamp };
  }, [lastEvent]);

  const startSquareColorByIdx: Record<number, PlayerColor> = {
    0: 'red',
    13: 'green',
    26: 'yellow',
    39: 'blue',
  };

  return (
    <div className="relative w-full max-w-[640px] aspect-square mx-auto select-none">
      <div className="w-full h-full rounded-2xl p-2 sm:p-2.5 bg-[#161F33] border border-slate-700/70 shadow-2xl">
        <svg
          viewBox="0 0 1500 1500"
          className="w-full h-full rounded-xl overflow-hidden bg-[#F8FAFC] block"
          role="img"
          aria-label="Interactive Ludo game board"
        >
          <defs>
            {PLAYER_COLORS.map((color) => (
              <radialGradient key={color} id={`pawn-grad-${color}`} cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor={COLOR_META[color].lightHex} />
                <stop offset="55%" stopColor={COLOR_META[color].hex} />
                <stop offset="100%" stopColor={COLOR_META[color].darkHex} />
              </radialGradient>
            ))}
            <filter id="pawn-shadow" x="-30%" y="-20%" width="160%" height="160%">
              <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#0F172A" floodOpacity="0.4" />
            </filter>
          </defs>

          {/* Base Board Background */}
          <rect x="0" y="0" width="1500" height="1500" fill="#F1F5F9" />

          {/* 52 Outer Track Squares */}
          {OUTER_TRACK_COORDS.map(([r, c], trackIdx) => {
            const startColor = startSquareColorByIdx[trackIdx];
            const isStar = STAR_TRACK_INDICES.has(trackIdx);
            const fill = startColor ? COLOR_META[startColor].hex : '#FFFFFF';
            return (
              <g key={`track-${trackIdx}`}>
                <rect
                  x={c * CELL}
                  y={r * CELL}
                  width={CELL}
                  height={CELL}
                  fill={fill}
                  stroke="#CBD5E1"
                  strokeWidth={2.5}
                />
                {isStar && <StarIcon cx={c * CELL + 50} cy={r * CELL + 50} fill="#94A3B8" />}
                {startColor && (
                  <StarIcon cx={c * CELL + 50} cy={r * CELL + 50} fill="rgba(255,255,255,0.45)" />
                )}
              </g>
            );
          })}

          {/* Home Column Entry Arrows on squares (7,0), (0,7), (7,14), (14,7) */}
          <DirectionArrow x={50} y={750} rotate={0} color={COLOR_META.red.hex} />
          <DirectionArrow x={750} y={50} rotate={90} color={COLOR_META.green.hex} />
          <DirectionArrow x={1450} y={750} rotate={180} color={COLOR_META.yellow.hex} />
          <DirectionArrow x={750} y={1450} rotate={270} color={COLOR_META.blue.hex} />

          {/* 4 Colored Home Columns (5 cells each) */}
          {PLAYER_COLORS.map((color) =>
            HOME_COLUMN_COORDS[color].map(([r, c], idx) => (
              <rect
                key={`home-col-${color}-${idx}`}
                x={c * CELL}
                y={r * CELL}
                width={CELL}
                height={CELL}
                fill={COLOR_META[color].hex}
                fillOpacity={0.92}
                stroke="#F8FAFC"
                strokeWidth={2.5}
              />
            ))
          )}

          {/* 4 Corner Home Yards (6x6 each) */}
          {(
            [
              { color: 'red' as PlayerColor, x: 0, y: 0 },
              { color: 'green' as PlayerColor, x: 900, y: 0 },
              { color: 'yellow' as PlayerColor, x: 900, y: 900 },
              { color: 'blue' as PlayerColor, x: 0, y: 900 },
            ] as const
          ).map(({ color, x, y }) => {
            const isTurn = currentTurnColor === color;
            const isActive = activeColors.includes(color);
            const player = playerByColor.get(color);
            const meta = COLOR_META[color];

            return (
              <g key={`yard-${color}`} opacity={isActive ? 1 : 0.45}>
                {/* Outer colored yard */}
                <rect
                  x={x}
                  y={y}
                  width={600}
                  height={600}
                  fill={meta.hex}
                  stroke="#0F172A"
                  strokeWidth={4}
                />
                {/* Active turn highlight frame */}
                {isTurn && (
                  <rect
                    x={x + 14}
                    y={y + 14}
                    width={572}
                    height={572}
                    rx={24}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={10}
                    strokeOpacity={0.95}
                  />
                )}
                {/* Inner white resting box */}
                <rect
                  x={x + 88}
                  y={y + 88}
                  width={424}
                  height={424}
                  rx={40}
                  fill="#F8FAFC"
                  stroke="rgba(15,23,42,0.12)"
                  strokeWidth={4}
                />
                {/* 4 Token Resting Circles */}
                {HOME_YARD_SLOTS[color].map(([r, c], idx) => (
                  <circle
                    key={`pad-${color}-${idx}`}
                    cx={(c + 0.25) * CELL}
                    cy={(r + 0.25) * CELL}
                    r={52}
                    fill={meta.hex}
                    fillOpacity={0.14}
                    stroke={meta.hex}
                    strokeWidth={5}
                    strokeOpacity={0.5}
                  />
                ))}
                {/* Subtle Player Label inside Yard */}
                {player && (
                  <text
                    x={x + 300}
                    y={y + 564}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="30"
                    fontWeight="700"
                    fontFamily="Outfit, sans-serif"
                    style={{ textShadow: '0 1px 2px rgba(0,0,0,0.35)' }}
                  >
                    {player.nickname.slice(0, 14)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Center 3x3 Finishing Area (4 colored triangles) */}
          <g>
            <polygon
              points="600,600 600,900 750,750"
              fill={COLOR_META.red.hex}
              stroke="#FFFFFF"
              strokeWidth={4}
            />
            <polygon
              points="600,600 900,600 750,750"
              fill={COLOR_META.green.hex}
              stroke="#FFFFFF"
              strokeWidth={4}
            />
            <polygon
              points="900,600 900,900 750,750"
              fill={COLOR_META.yellow.hex}
              stroke="#FFFFFF"
              strokeWidth={4}
            />
            <polygon
              points="600,900 900,900 750,750"
              fill={COLOR_META.blue.hex}
              stroke="#FFFFFF"
              strokeWidth={4}
            />
            {/* Center Crown Medallion */}
            <circle cx="750" cy="750" r="44" fill="#0F172A" stroke="#F8FAFC" strokeWidth={5} />
            <path
              d="M 730 762 L 734 740 L 744 750 L 750 735 L 756 750 L 766 740 L 770 762 Z"
              fill="#FBBF24"
            />
          </g>

          {/* Hover destination preview indicator */}
          {previewTarget && (
            <g pointerEvents="none">
              <circle
                cx={previewTarget.x}
                cy={previewTarget.y}
                r={36}
                fill={COLOR_META[currentTurnColor].hex}
                fillOpacity={0.22}
                stroke={COLOR_META[currentTurnColor].hex}
                strokeWidth={5}
                strokeDasharray="10 7"
              />
            </g>
          )}

          {/* Capture Ripple Animation */}
          <AnimatePresence>
            {captureBurstPoint && (
              <motion.circle
                key={captureBurstPoint.key}
                cx={captureBurstPoint.x}
                cy={captureBurstPoint.y}
                initial={{ r: 20, opacity: 0.95, strokeWidth: 14 }}
                animate={{ r: 95, opacity: 0, strokeWidth: 2 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                fill="none"
                stroke="#F59E0B"
                pointerEvents="none"
              />
            )}
          </AnimatePresence>

          {/* Animated Tokens Layer */}
          {renderedTokens.map((t) => {
            const meta = COLOR_META[t.color];
            return (
              <motion.g
                key={t.id}
                initial={false}
                animate={{
                  x: t.finalX,
                  y: t.finalY,
                  scale: t.isSelectable ? t.scale * 1.08 : t.scale,
                }}
                transition={{
                  type: 'spring',
                  stiffness: 340,
                  damping: 26,
                  mass: 0.7,
                }}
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
                {/* Invisible generous touch hit area when selectable */}
                {t.isSelectable && <circle cx={0} cy={0} r={54} fill="transparent" />}

                {/* Pulsing selection halo for valid moves */}
                {t.isSelectable && (
                  <motion.circle
                    cx={0}
                    cy={0}
                    r={44}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth={7}
                    initial={{ scale: 0.9, opacity: 0.95 }}
                    animate={{ scale: [0.92, 1.18, 0.92], opacity: [0.95, 0.45, 0.95] }}
                    transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
                  />
                )}

                {/* Sculpted Pawn Body */}
                <g filter="url(#pawn-shadow)">
                  <circle
                    cx={0}
                    cy={0}
                    r={33}
                    fill={`url(#pawn-grad-${t.color})`}
                    stroke="#FFFFFF"
                    strokeWidth={6}
                  />
                  <circle cx={0} cy={0} r={19} fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth={3} />
                  <circle cx={-8} cy={-9} r={6} fill="rgba(255,255,255,0.6)" />
                </g>

                {/* Token Number for unambiguous selection */}
                <text
                  x={0}
                  y={9}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="24"
                  fontWeight="800"
                  fontFamily="JetBrains Mono, monospace"
                  pointerEvents="none"
                >
                  {t.tokenIndex + 1}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
