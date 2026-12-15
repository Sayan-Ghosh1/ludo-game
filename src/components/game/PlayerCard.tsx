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
      className={`rounded-xl border transition-all ${
        compact ? 'px-3 py-2.5' : 'px-4 py-3'
      } ${
        isCurrentTurn
          ? 'bg-[#19253D] border-amber-400/80 shadow-md'
          : 'bg-[#121A2C] border-slate-800/90'
      }`}
    >
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar nickname={player.nickname} color={player.color} size={compact ? 'sm' : 'md'} />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-sm text-slate-100 truncate">
                {player.nickname}
              </span>
              {isYou && (
                <span className="text-xs font-medium text-amber-400 shrink-0">(You)</span>
              )}
              {isHost && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-label="Host" />}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span className={`font-medium ${meta.textClass}`}>{meta.label}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{finishedCount}/4 home</span>
              {isCurrentTurn && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-semibold">Playing</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* 4-token finish tracker */}
          <div className="flex items-center gap-1" aria-label={`${finishedCount} of 4 tokens finished`}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className="w-2.5 h-2.5 rounded-full border transition-colors"
                style={{
                  backgroundColor: i < finishedCount ? meta.hex : 'transparent',
                  borderColor: i < finishedCount ? meta.lightHex : '#475569',
                }}
              />
            ))}
          </div>

          {isOnline ? (
            <Wifi className="w-3.5 h-3.5 text-emerald-400" aria-label="Online" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-slate-500" aria-label="Disconnected" />
          )}
        </div>
      </div>
    </div>
  );
}
