import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  COLOR_META,
  HOME_COLUMN_COORDS,
  HOME_YARD_SLOTS,
  OUTER_TRACK_COORDS,
  PLAYER_COLORS,
  STAR_TRACK_INDICES,
  getTokenBoardPoint,
} from '../../lib/ludoRules';
import { PlayerColor } from '../../types/ludo';

const CELL = 100;

interface DemoToken {
  color: PlayerColor;
  idx: number;
  pos: number;
}

const INITIAL_DEMO: DemoToken[] = [
  { color: 'red', idx: 0, pos: 14 },
  { color: 'red', idx: 1, pos: 52 },
  { color: 'red', idx: 2, pos: -1 },
  { color: 'red', idx: 3, pos: -1 },
  { color: 'green', idx: 0, pos: 19 },
  { color: 'green', idx: 1, pos: 4 },
  { color: 'green', idx: 2, pos: -1 },
  { color: 'green', idx: 3, pos: -1 },
  { color: 'yellow', idx: 0, pos: 28 },
  { color: 'yellow', idx: 1, pos: 53 },
  { color: 'yellow', idx: 2, pos: -1 },
  { color: 'yellow', idx: 3, pos: -1 },
  { color: 'blue', idx: 0, pos: 9 },
  { color: 'blue', idx: 1, pos: 37 },
  { color: 'blue', idx: 2, pos: -1 },
  { color: 'blue', idx: 3, pos: -1 },
];

export function ShowcaseBoard() {
  const [demoTokens, setDemoTokens] = useState<DemoToken[]>(INITIAL_DEMO);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    const activeIds = [0, 4, 8, 12];
    const timer = window.setInterval(() => {
      setStepIdx((prev) => {
        const nextStep = (prev + 1) % activeIds.length;
        const targetIndex = activeIds[nextStep];
        setDemoTokens((curr) =>
          curr.map((tok, i) => {
            if (i !== targetIndex) return tok;
            const nextPos = tok.pos >= 50 ? 2 : tok.pos + 3;
            return { ...tok, pos: nextPos };
          })
        );
        return nextStep;
      });
    }, 1500);
    return () => window.clearInterval(timer);
  }, []);

  const activeColor = PLAYER_COLORS[stepIdx % 4];

  const startSquareColorByIdx: Record<number, PlayerColor> = {
    0: 'red',
    13: 'green',
    26: 'yellow',
    39: 'blue',
  };

  return (
    <div className="relative w-full max-w-[500px] aspect-square mx-auto select-none">
      <div className="w-full h-full rounded-2xl p-2.5 bg-[#151E32] border border-slate-700/70 shadow-2xl">
        <svg
          viewBox="0 0 1500 1500"
          className="w-full h-full rounded-xl overflow-hidden bg-[#F8FAFC] block"
          aria-label="Animated Ludo board preview"
        >
          <rect x="0" y="0" width="1500" height="1500" fill="#F1F5F9" />

          {OUTER_TRACK_COORDS.map(([r, c], trackIdx) => {
            const startColor = startSquareColorByIdx[trackIdx];
            const isStar = STAR_TRACK_INDICES.has(trackIdx);
            return (
              <g key={trackIdx}>
                <rect
                  x={c * CELL}
                  y={r * CELL}
                  width={CELL}
                  height={CELL}
                  fill={startColor ? COLOR_META[startColor].hex : '#FFFFFF'}
                  stroke="#CBD5E1"
                  strokeWidth={2.5}
                />
                {isStar && (
                  <circle cx={c * CELL + 50} cy={r * CELL + 50} r={14} fill="#CBD5E1" />
                )}
              </g>
            );
          })}

          {PLAYER_COLORS.map((color) =>
            HOME_COLUMN_COORDS[color].map(([r, c], idx) => (
              <rect
                key={`hc-${color}-${idx}`}
                x={c * CELL}
                y={r * CELL}
                width={CELL}
                height={CELL}
                fill={COLOR_META[color].hex}
                stroke="#F8FAFC"
                strokeWidth={2.5}
              />
            ))
          )}

          {(
            [
              { color: 'red' as PlayerColor, x: 0, y: 0 },
              { color: 'green' as PlayerColor, x: 900, y: 0 },
              { color: 'yellow' as PlayerColor, x: 900, y: 900 },
              { color: 'blue' as PlayerColor, x: 0, y: 900 },
            ] as const
          ).map(({ color, x, y }) => (
            <g key={color}>
              <rect x={x} y={y} width={600} height={600} fill={COLOR_META[color].hex} stroke="#0F172A" strokeWidth={4} />
              {activeColor === color && (
                <rect
                  x={x + 14}
                  y={y + 14}
                  width={572}
                  height={572}
                  rx={24}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={8}
                  strokeOpacity={0.9}
                />
              )}
              <rect x={x + 88} y={y + 88} width={424} height={424} rx={40} fill="#F8FAFC" />
              {HOME_YARD_SLOTS[color].map(([r, c], idx) => (
                <circle
                  key={idx}
                  cx={(c + 0.25) * CELL}
                  cy={(r + 0.25) * CELL}
                  r={50}
                  fill={COLOR_META[color].hex}
                  fillOpacity={0.14}
                  stroke={COLOR_META[color].hex}
                  strokeWidth={4}
                  strokeOpacity={0.45}
                />
              ))}
            </g>
          ))}

          <polygon points="600,600 600,900 750,750" fill={COLOR_META.red.hex} stroke="#FFF" strokeWidth={4} />
          <polygon points="600,600 900,600 750,750" fill={COLOR_META.green.hex} stroke="#FFF" strokeWidth={4} />
          <polygon points="900,600 900,900 750,750" fill={COLOR_META.yellow.hex} stroke="#FFF" strokeWidth={4} />
          <polygon points="600,900 900,900 750,750" fill={COLOR_META.blue.hex} stroke="#FFF" strokeWidth={4} />
          <circle cx="750" cy="750" r="42" fill="#0F172A" stroke="#F8FAFC" strokeWidth={5} />
          <path d="M 730 762 L 734 740 L 744 750 L 750 735 L 756 750 L 766 740 L 770 762 Z" fill="#FBBF24" />

          {demoTokens.map((t) => {
            const pt = getTokenBoardPoint(t.color, t.idx, t.pos);
            return (
              <motion.g
                key={`${t.color}-${t.idx}`}
                initial={false}
                animate={{ x: pt.x * CELL, y: pt.y * CELL }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
              >
                <circle
                  cx={0}
                  cy={0}
                  r={30}
                  fill={COLOR_META[t.color].hex}
                  stroke="#FFFFFF"
                  strokeWidth={6}
                />
                <circle cx={-7} cy={-8} r={5.5} fill="rgba(255,255,255,0.6)" />
              </motion.g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
