import React from 'react';
import { motion } from 'motion/react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { RoomPlayer } from '../../types/ludo';
import { COLOR_META } from '../../lib/ludoRules';
import { Avatar } from '../common/Avatar';

interface VictoryModalProps {
  winner: RoomPlayer;
  isWinnerYou: boolean;
  onRematch: () => void;
  onReturnHome: () => void;
  busy?: boolean;
}

const CONFETTI_PIECES = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  x: (i % 6) * 18 - 45 + (i % 3) * 6,
  delay: (i % 5) * 0.08,
  color: ['#E2E4E4', '#E2C99A', '#94A3B8', '#FFFFFF'][i % 4],
}));

export function VictoryModal({
  winner,
  isWinnerYou,
  onRematch,
  onReturnHome,
  busy = false,
}: VictoryModalProps) {
  const meta = COLOR_META[winner.color];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-heading"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-md rounded-3xl bg-[#111111] border border-white/[0.12] p-7 text-center shadow-2xl overflow-hidden"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 overflow-hidden">
          {CONFETTI_PIECES.map((piece) => (
            <motion.span
              key={piece.id}
              initial={{ y: -12, x: `${50 + piece.x}%`, opacity: 0.9, rotate: 0 }}
              animate={{ y: 110, opacity: 0, rotate: 240 }}
              transition={{ duration: 1.9, delay: piece.delay, repeat: Infinity, repeatDelay: 1.5 }}
              className="absolute top-0 left-1/2 w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: piece.color }}
            />
          ))}
        </div>

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-[#181818] border border-white/[0.1] flex items-center justify-center mb-4">
            <Trophy className="w-6 h-6 text-[#E2C99A]" />
          </div>

          <p className="font-accent text-3xl sm:text-[2.15rem] text-[#E2C99A] leading-none">
            {isWinnerYou ? 'Victory Achieved' : 'Match Complete'}
          </p>
          <h2
            id="victory-heading"
            className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.01em] text-white mt-2"
          >
            {winner.nickname} Wins
          </h2>

          <div className="mt-5 flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#0A0A0A] border border-white/[0.08]">
            <Avatar nickname={winner.nickname} color={winner.color} size="md" />
            <div className="text-left">
              <div className="font-ui text-sm font-semibold text-white">{winner.nickname}</div>
              <div className={`font-ui text-xs font-medium ${meta.textClass}`}>
                {meta.label} · All 4 tokens finished
              </div>
            </div>
          </div>

          <div className="mt-6 w-full flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={onRematch}
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-semibold text-sm transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {busy ? 'Resetting...' : 'Play Again'}
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Return Home
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
