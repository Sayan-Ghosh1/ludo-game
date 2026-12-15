import React from 'react';
import { PlayerColor } from '../../types/ludo';
import { COLOR_META } from '../../lib/ludoRules';
import { getInitials } from '../../utils/format';

interface AvatarProps {
  nickname: string;
  color: PlayerColor;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
};

export function Avatar({ nickname, color, size = 'md' }: AvatarProps) {
  const meta = COLOR_META[color];
  return (
    <div
      className={`relative ${SIZE_MAP[size]} rounded-full bg-[#181818] border border-white/[0.12] font-ui font-semibold tracking-[0.02em] text-white flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      <span>{getInitials(nickname)}</span>
      <span
        className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-[1.5px] border-white/35 shadow-sm"
        style={{ background: meta.swatchGradient }}
      />
    </div>
  );
}
