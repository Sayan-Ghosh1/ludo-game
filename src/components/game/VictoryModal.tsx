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
  color: ['#E11D48', '#10B981', '#F59E0B', '#2563EB'][i % 4],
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="victory-heading"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-md rounded-2xl bg-[#131C30] border border-slate-700/80 p-7 text-center shadow-2xl overflow-hidden"
      >
        {/* Subtle celebratory falling confetti */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-28 overflow-hidden">
          {CONFETTI_PIECES.map((piece) => (
            <motion.span
              key={piece.id}
              initial={{ y: -12, x: `${50 + piece.x}%`, opacity: 1, rotate: 0 }}
              animate={{ y: 110, opacity: 0, rotate: 240 }}
              transition={{ duration: 1.8, delay: piece.delay, repeat: Infinity, repeatDelay: 1.4 }}
              className="absolute top-0 left-1/2 w-2 h-2 rounded-xs"
              style={{ backgroundColor: piece.color }}
            />
          ))}
        </div>

        <div className="relative z-10 flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center mb-4">
            <Trophy className="w-7 h-7 text-amber-400" />
          </div>

          <p className="text-sm font-medium text-amber-400">
            {isWinnerYou ? 'Victory Achieved' : 'Match Complete'}
          </p>
          <h2 id="victory-heading" className="text-2xl sm:text-3xl font-bold text-white mt-1">
            {winner.nickname} Wins!
          </h2>

          <div className="mt-5 flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0D1424] border border-slate-800">
            <Avatar nickname={winner.nickname} color={winner.color} size="md" />
            <div className="text-left">
              <div className="text-sm font-semibold text-slate-100">{winner.nickname}</div>
              <div className={`text-xs font-medium ${meta.textClass}`}>
                {meta.label} Team · All 4 tokens finished
              </div>
            </div>
          </div>

          <div className="mt-6 w-full flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onRematch}
              disabled={busy}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {busy ? 'Resetting...' : 'Play Again'}
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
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
