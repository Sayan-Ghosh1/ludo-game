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
      className={`${SIZE_MAP[size]} rounded-xl font-display font-bold text-white flex items-center justify-center shrink-0 shadow-sm border border-white/15`}
      style={{
        background: `linear-gradient(135deg, ${meta.lightHex}, ${meta.darkHex})`,
      }}
      aria-hidden="true"
    >
      {getInitials(nickname)}
    </div>
  );
}
