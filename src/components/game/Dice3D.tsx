import React from 'react';
import { motion } from 'motion/react';
import { PlayerColor } from '../../types/ludo';
import { COLOR_META } from '../../lib/ludoRules';

interface Dice3DProps {
  value: number | null;
  rolling: boolean;
  canRoll: boolean;
  activeColor: PlayerColor;
  onRoll: () => void;
}

const PIP_MAP: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [28, 28],
    [50, 50],
    [72, 72],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [28, 28],
    [72, 28],
    [50, 50],
    [28, 72],
    [72, 72],
  ],
  6: [
    [28, 25],
    [72, 25],
    [28, 50],
    [72, 50],
    [28, 75],
    [72, 75],
  ],
};

export function Dice3D({ value, rolling, canRoll, activeColor, onRoll }: Dice3DProps) {
  const displayValue = value ?? 6;
  const pips = PIP_MAP[displayValue] ?? PIP_MAP[6];
  const colorMeta = COLOR_META[activeColor];

  return (
    <motion.button
      type="button"
      onClick={() => canRoll && onRoll()}
      disabled={!canRoll}
      aria-label={canRoll ? 'Roll dice' : `Dice showing ${displayValue}`}
      animate={
        rolling
          ? {
              rotate: [0, -16, 18, -12, 10, 0],
              scale: [1, 1.1, 0.94, 1.08, 1],
            }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.42, ease: 'easeInOut' }}
      whileTap={canRoll ? { scale: 0.93 } : undefined}
      className={`relative w-18 h-18 sm:w-20 sm:h-20 rounded-2xl p-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
        canRoll
          ? 'cursor-pointer shadow-lg hover:brightness-105'
          : 'cursor-not-allowed opacity-80'
      }`}
      style={{
        background: canRoll
          ? `linear-gradient(145deg, ${colorMeta.lightHex}, ${colorMeta.darkHex})`
          : '#24304A',
      }}
    >
      <div className="w-full h-full rounded-xl bg-gradient-to-br from-white via-slate-50 to-slate-200 shadow-inner flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {pips.map(([cx, cy], idx) => (
            <circle
              key={idx}
              cx={cx}
              cy={cy}
              r={9.5}
              fill={displayValue === 6 ? colorMeta.hex : '#0F172A'}
            />
          ))}
        </svg>
      </div>
    </motion.button>
  );
}
