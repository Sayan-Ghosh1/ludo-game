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
    [29, 29],
    [71, 71],
  ],
  3: [
    [29, 29],
    [50, 50],
    [71, 71],
  ],
  4: [
    [29, 29],
    [71, 29],
    [29, 71],
    [71, 71],
  ],
  5: [
    [29, 29],
    [71, 29],
    [50, 50],
    [29, 71],
    [71, 71],
  ],
  6: [
    [29, 25],
    [71, 25],
    [29, 50],
    [71, 50],
    [29, 75],
    [71, 75],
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
      aria-label={canRoll ? 'Roll metallic dice' : `Metallic dice showing ${displayValue}`}
      animate={
        rolling
          ? {
              rotate: [0, -18, 22, -14, 12, 0],
              scale: [1, 1.09, 0.94, 1.07, 1],
            }
          : { rotate: 0, scale: 1 }
      }
      transition={{ duration: 0.44, ease: 'easeInOut' }}
      whileTap={canRoll ? { scale: 0.93 } : undefined}
      className={`relative w-[78px] h-[78px] sm:w-[86px] sm:h-[86px] rounded-[20px] p-[3px] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E2C99A]/70 shrink-0 ${
        canRoll
          ? 'cursor-pointer shadow-[0_18px_38px_-10px_rgba(0,0,0,0.95),0_0_0_1.5px_rgba(226,201,154,0.45)] hover:brightness-105'
          : 'cursor-not-allowed opacity-85 shadow-[0_10px_24px_-10px_rgba(0,0,0,0.85)]'
      }`}
      style={{
        background: canRoll
          ? `linear-gradient(140deg, ${colorMeta.lightHex} 0%, ${colorMeta.hex} 48%, ${colorMeta.darkHex} 100%)`
          : 'linear-gradient(140deg, #4B5056 0%, #272A2E 55%, #16181A 100%)',
      }}
    >
      <div className="relative w-full h-full rounded-[17.5px] overflow-hidden bg-[#AEB2B3]">
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            {/* Polished Chrome Cube Outer Bevel */}
            <linearGradient id="dice-chrome-outer" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="18%" stopColor="#DDE1E4" />
              <stop offset="42%" stopColor="#9FA5AA" />
              <stop offset="68%" stopColor="#666C71" />
              <stop offset="86%" stopColor="#C8CDD1" />
              <stop offset="100%" stopColor="#585E63" />
            </linearGradient>

            {/* Satin Silver Domed Top Face (higher contrast for obsidian pips) */}
            <radialGradient id="dice-chrome-face" cx="30%" cy="24%" r="78%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="30%" stopColor="#ECEFF1" />
              <stop offset="64%" stopColor="#CFD4D8" />
              <stop offset="90%" stopColor="#AEB5BA" />
              <stop offset="100%" stopColor="#8E969C" />
            </radialGradient>

            {/* High-Contrast Specular Corner Sheen (matching chrome dice reflection) */}
            <linearGradient id="dice-specular-arc" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
              <stop offset="35%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="70%" stopColor="#14171A" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.4" />
            </linearGradient>

            {/* Deep Milled Obsidian Pip */}
            <radialGradient id="dice-pip-obsidian" cx="62%" cy="64%" r="65%">
              <stop offset="0%" stopColor="#1E2125" />
              <stop offset="38%" stopColor="#090A0C" />
              <stop offset="100%" stopColor="#020304" />
            </radialGradient>
          </defs>

          {/* Outer Chrome Chamfer Body */}
          <rect x="0" y="0" width="100" height="100" rx="22" fill="url(#dice-chrome-outer)" />

          {/* Subtle dark mirror reflection corner accent on bevel */}
          <path
            d="M 10 86 Q 48 96 88 86 L 84 94 Q 50 100 14 94 Z"
            fill="#14171A"
            opacity="0.32"
          />

          {/* Recessed Domed Brushed Chrome Inner Face */}
          <rect
            x="6.5"
            y="6.5"
            width="87"
            height="87"
            rx="17"
            fill="url(#dice-chrome-face)"
            stroke="url(#dice-specular-arc)"
            strokeWidth="2.2"
          />

          {/* Crisp Upper-Left Specular Edge Glint */}
          <path
            d="M 18 12.5 L 74 12.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.82"
          />
          <path
            d="M 12.5 22 L 12.5 64"
            stroke="#FFFFFF"
            strokeWidth="1.8"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Recessed Dark Obsidian Pips with Fine Lower Rim Highlight */}
          {pips.map(([cx, cy], idx) => (
            <g key={idx}>
              {/* Subtle bright lower-right machined bevel rim around each recessed pip */}
              <circle
                cx={cx + 0.9}
                cy={cy + 1.1}
                r={9.2}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity={0.72}
                strokeWidth={1.4}
              />
              {/* Deep milled pip cavity */}
              <circle
                cx={cx}
                cy={cy}
                r={9.2}
                fill="url(#dice-pip-obsidian)"
                stroke="#040506"
                strokeWidth={1}
              />
              {/* Subtle champagne glint on a rolled 6 */}
              {displayValue === 6 && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={9.2}
                  fill="none"
                  stroke="#E2C99A"
                  strokeOpacity={0.55}
                  strokeWidth={1.2}
                />
              )}
            </g>
          ))}
        </svg>
      </div>
    </motion.button>
  );
}
