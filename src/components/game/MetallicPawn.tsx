import React from 'react';
import { PlayerColor } from '../../types/ludo';

interface MetallicPawnDefsProps {
  prefix: string;
}

/**
 * Shared SVG <defs> gradients & shadows for the 4 sculpted metallic pawn finishes.
 * Uses a unique prefix so main LudoBoard and ShowcaseBoard never collide on SVG IDs.
 */
export function MetallicPawnDefs({ prefix }: MetallicPawnDefsProps) {
  return (
    <>
      {/* 1. Chrome Silver (red) — mirror-polished bright aluminium/chrome */}
      <linearGradient id={`${prefix}-body-red`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#6D747B" />
        <stop offset="16%" stopColor="#E9ECEF" />
        <stop offset="30%" stopColor="#FFFFFF" />
        <stop offset="48%" stopColor="#A6ADB4" />
        <stop offset="68%" stopColor="#596066" />
        <stop offset="86%" stopColor="#D7DCE0" />
        <stop offset="100%" stopColor="#7C838A" />
      </linearGradient>
      <radialGradient id={`${prefix}-head-red`} cx="34%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="28%" stopColor="#F1F4F6" />
        <stop offset="56%" stopColor="#A9B0B7" />
        <stop offset="82%" stopColor="#5A6168" />
        <stop offset="100%" stopColor="#C8CFD5" />
      </radialGradient>

      {/* 2. Obsidian Black (green) — glossy dark black-chrome */}
      <linearGradient id={`${prefix}-body-green`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#050607" />
        <stop offset="16%" stopColor="#2D3238" />
        <stop offset="28%" stopColor="#6E7782" />
        <stop offset="40%" stopColor="#14171B" />
        <stop offset="64%" stopColor="#030405" />
        <stop offset="84%" stopColor="#3B414A" />
        <stop offset="100%" stopColor="#090B0D" />
      </linearGradient>
      <radialGradient id={`${prefix}-head-green`} cx="33%" cy="27%" r="72%">
        <stop offset="0%" stopColor="#8E98A4" />
        <stop offset="24%" stopColor="#2F353C" />
        <stop offset="55%" stopColor="#0D0F12" />
        <stop offset="84%" stopColor="#040506" />
        <stop offset="100%" stopColor="#323840" />
      </radialGradient>

      {/* 3. Champagne Gold (yellow) — warm satin & mirror champagne gold */}
      <linearGradient id={`${prefix}-body-yellow`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#6C5228" />
        <stop offset="16%" stopColor="#E6CE9E" />
        <stop offset="30%" stopColor="#FFF8E6" />
        <stop offset="48%" stopColor="#B89457" />
        <stop offset="68%" stopColor="#5D441F" />
        <stop offset="86%" stopColor="#DFC48F" />
        <stop offset="100%" stopColor="#7C5E30" />
      </linearGradient>
      <radialGradient id={`${prefix}-head-yellow`} cx="34%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#FFFDF5" />
        <stop offset="26%" stopColor="#EBD5A9" />
        <stop offset="56%" stopColor="#AC874B" />
        <stop offset="83%" stopColor="#5B421D" />
        <stop offset="100%" stopColor="#C9A86B" />
      </radialGradient>

      {/* 4. Steel Platinum (blue) — cool gunmetal-titanium platinum */}
      <linearGradient id={`${prefix}-body-blue`} x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#232E3B" />
        <stop offset="16%" stopColor="#9DB2C7" />
        <stop offset="30%" stopColor="#E4EEF7" />
        <stop offset="48%" stopColor="#5A6E82" />
        <stop offset="68%" stopColor="#263342" />
        <stop offset="86%" stopColor="#8DA3B8" />
        <stop offset="100%" stopColor="#324152" />
      </linearGradient>
      <radialGradient id={`${prefix}-head-blue`} cx="34%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#F0F6FC" />
        <stop offset="28%" stopColor="#9AB0C4" />
        <stop offset="58%" stopColor="#4A5D70" />
        <stop offset="84%" stopColor="#1F2A36" />
        <stop offset="100%" stopColor="#6B8094" />
      </radialGradient>

      {/* Realistic ground contact shadow beneath each pawn */}
      <radialGradient id={`${prefix}-contact-shadow`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#090B0E" stopOpacity="0.58" />
        <stop offset="58%" stopColor="#090B0E" stopOpacity="0.28" />
        <stop offset="100%" stopColor="#090B0E" stopOpacity="0" />
      </radialGradient>

      {/* Subtle directional drop shadow for the sculpted pawn silhouette */}
      <filter id={`${prefix}-pawn-drop`} x="-45%" y="-30%" width="190%" height="185%">
        <feDropShadow dx="2" dy="6" stdDeviation="4" floodColor="#0B0D10" floodOpacity="0.34" />
      </filter>
    </>
  );
}

const PAWN_STYLE_ACCENT: Record<
  PlayerColor,
  {
    stroke: string;
    collarHighlight: string;
    rimUnder: string;
    badgeBg: string;
    badgeText: string;
    badgeBorder: string;
  }
> = {
  red: {
    stroke: 'rgba(28, 33, 38, 0.72)',
    collarHighlight: 'rgba(255, 255, 255, 0.92)',
    rimUnder: '#485058',
    badgeBg: '#F6F8F9',
    badgeText: '#14171A',
    badgeBorder: 'rgba(42, 48, 54, 0.65)',
  },
  green: {
    stroke: 'rgba(255, 255, 255, 0.34)',
    collarHighlight: 'rgba(215, 223, 232, 0.65)',
    rimUnder: '#3F4650',
    badgeBg: '#0E1013',
    badgeText: '#F3F4F6',
    badgeBorder: 'rgba(255, 255, 255, 0.42)',
  },
  yellow: {
    stroke: 'rgba(58, 40, 14, 0.72)',
    collarHighlight: 'rgba(255, 249, 232, 0.9)',
    rimUnder: '#8A6B35',
    badgeBg: '#231B0F',
    badgeText: '#F8E7C1',
    badgeBorder: 'rgba(232, 206, 156, 0.72)',
  },
  blue: {
    stroke: 'rgba(16, 24, 34, 0.75)',
    collarHighlight: 'rgba(226, 238, 249, 0.82)',
    rimUnder: '#3B5066',
    badgeBg: '#1B2633',
    badgeText: '#E2ECF5',
    badgeBorder: 'rgba(176, 198, 218, 0.64)',
  },
};

interface MetallicPawnProps {
  color: PlayerColor;
  prefix: string;
  tokenNumber?: number;
  showNumber?: boolean;
}

/**
 * Sculpted metallic tabletop pawn rendered in local SVG coordinates centered on the
 * playing cell at (0, 0). The weighted base anchors cleanly on the circular medallion
 * while the tapered neck, collar ring, and spherical head rise slightly upward for
 * authentic physical depth.
 */
export function MetallicPawn({
  color,
  prefix,
  tokenNumber,
  showNumber = true,
}: MetallicPawnProps) {
  const accent = PAWN_STYLE_ACCENT[color];
  const bodyFill = `url(#${prefix}-body-${color})`;
  const headFill = `url(#${prefix}-head-${color})`;

  return (
    <g transform="translate(0, 10) scale(1.08)">
      {/* Elliptical ground contact shadow anchored on the cell */}
      <ellipse cx={2} cy={22} rx={30} ry={12.5} fill={`url(#${prefix}-contact-shadow)`} />

      <g filter={`url(#${prefix}-pawn-drop)`}>
        {/* Subtle weighted bottom felt/bevel rim */}
        <ellipse
          cx={0}
          cy={20}
          rx={25.5}
          ry={8.2}
          fill={accent.rimUnder}
          stroke={accent.stroke}
          strokeWidth={1.35}
        />

        {/* Lower cylindrical base pedestal */}
        <path
          d="M -25 18 C -25 24, 25 24, 25 18 L 25 12 C 25 18, -25 18, -25 12 Z"
          fill={bodyFill}
          stroke={accent.stroke}
          strokeWidth={1.35}
        />

        {/* Domed shoulder & concave tapered pawn torso */}
        <path
          d="M -25 12
             C -25 3, -15 -1, -11 -8
             C -8.5 -13, -8.5 -19, -8.8 -24
             L 8.8 -24
             C 8.5 -19, 8.5 -13, 11 -8
             C 15 -1, 25 3, 25 12
             C 25 17.8, -25 17.8, -25 12 Z"
          fill={bodyFill}
          stroke={accent.stroke}
          strokeWidth={1.4}
        />

        {/* Crisp stepped metallic ring groove around base */}
        <path
          d="M -23.5 11.5 C -12 16, 12 16, 23.5 11.5"
          fill="none"
          stroke={accent.collarHighlight}
          strokeWidth={1.5}
          strokeLinecap="round"
          opacity={0.75}
        />

        {/* Vertical specular reflection streak along the tapered torso */}
        <path
          d="M -8.5 12 C -9 4, -6 -4, -4.5 -21"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={2.6}
          strokeLinecap="round"
          opacity={color === 'green' ? 0.38 : 0.56}
        />

        {/* Sculpted flared collar ring beneath neck */}
        <ellipse
          cx={0}
          cy={-24.5}
          rx={15.2}
          ry={4.8}
          fill={bodyFill}
          stroke={accent.stroke}
          strokeWidth={1.3}
        />
        <path
          d="M -12 -25.4 C -4 -23.4, 4 -23.4, 12 -25.4"
          fill="none"
          stroke={accent.collarHighlight}
          strokeWidth={1.4}
          strokeLinecap="round"
          opacity={0.85}
        />

        {/* Proportionally enlarged spherical polished metallic head */}
        <circle
          cx={0}
          cy={-41.8}
          r={16.5}
          fill={headFill}
          stroke={accent.stroke}
          strokeWidth={1.4}
        />

        {/* Crisp crescent studio reflection on upper-left of sphere */}
        <ellipse
          cx={-5.6}
          cy={-47.2}
          rx={5.2}
          ry={3.1}
          transform="rotate(-32 -5.6 -47.2)"
          fill="#FFFFFF"
          opacity={color === 'green' ? 0.65 : 0.88}
        />
        {/* Secondary soft rim bounce light on lower-right of sphere */}
        <path
          d="M 4.8 -31 A 13 13 0 0 0 12.5 -38"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={1.6}
          strokeLinecap="round"
          opacity={color === 'green' ? 0.3 : 0.48}
        />
      </g>

      {/* Clean engraved token index badge anchored on the lower pedestal */}
      {showNumber && tokenNumber !== undefined && (
        <g pointerEvents="none" transform="translate(0, 7)">
          <circle
            cx={0}
            cy={0}
            r={11.5}
            fill={accent.badgeBg}
            stroke={accent.badgeBorder}
            strokeWidth={1.4}
          />
          <text
            x={0}
            y={4.5}
            textAnchor="middle"
            fill={accent.badgeText}
            fontSize="14"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            {tokenNumber}
          </text>
        </g>
      )}
    </g>
  );
}
