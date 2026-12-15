import React from 'react';
import { Crown, Wifi, WifiOff } from 'lucide-react';
import { RoomPlayer } from '../../types/ludo';
import { COLOR_META } from '../../lib/ludoRules';
import { Avatar } from '../common/Avatar';

interface PlayerCardProps {
  player: RoomPlayer;
  isCurrentTurn: boolean;
  isYou: boolean;
  isHost?: boolean;
  isOnline: boolean;
  finishedCount: number;
  compact?: boolean;
}

export function PlayerCard({
  player,
  isCurrentTurn,
  isYou,
  isHost,
  isOnline,
  finishedCount,
  compact = false,
}: PlayerCardProps) {
  const meta = COLOR_META[player.color];

  return (
    <div
      className={`rounded-2xl border transition-all ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3'
      } ${
        isCurrentTurn
          ? 'bg-[#171717] border-white/[0.22] shadow-[0_12px_32px_-16px_rgba(0,0,0,0.9)]'
          : 'bg-[#111111] border-white/[0.07]'
      }`}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar nickname={player.nickname} color={player.color} size={compact ? 'sm' : 'md'} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-ui font-semibold text-sm text-white truncate">
                {player.nickname}
              </span>
              {isYou && (
                <span className="font-ui text-xs font-medium text-[#E2C99A] shrink-0">(You)</span>
              )}
              {isHost && <Crown className="w-3.5 h-3.5 text-[#E2C99A] shrink-0" aria-label="Host" />}
            </div>
            <div className="flex items-center gap-2 font-ui text-xs text-[#71717A] mt-0.5">
              <span className={`font-medium ${meta.textClass}`}>{meta.label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-numeric text-[#A1A1AA]">{finishedCount}/4 home</span>
              {isCurrentTurn && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-white font-medium">Playing</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1" aria-label={`${finishedCount} of 4 tokens finished`}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="w-2.5 h-2.5 rounded-full border transition-colors"
                style={{
                  background: i < finishedCount ? meta.swatchGradient : 'transparent',
                  borderColor: i < finishedCount ? meta.lightHex : 'rgba(255,255,255,0.2)',
                }}
              />
            ))}
          </div>

          {isOnline ? (
            <Wifi className="w-3.5 h-3.5 text-emerald-400" aria-label="Online" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-zinc-600" aria-label="Disconnected" />
          )}
        </div>
      </div>
    </div>
  );
}
