import React from 'react';
import { Check, Lock } from 'lucide-react';
import { PlayerColor } from '../../types/ludo';
import { COLOR_META, PLAYER_COLORS } from '../../lib/ludoRules';

interface ColorPickerProps {
  selectedColor: PlayerColor;
  takenColors?: PlayerColor[];
  disabled?: boolean;
  onSelect: (color: PlayerColor) => void;
}

export function ColorPicker({
  selectedColor,
  takenColors = [],
  disabled = false,
  onSelect,
}: ColorPickerProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {PLAYER_COLORS.map((color) => {
        const meta = COLOR_META[color];
        const isSelected = selectedColor === color;
        const isTaken = takenColors.includes(color) && !isSelected;

        return (
          <button
            key={color}
            type="button"
            disabled={disabled || isTaken}
            onClick={() => onSelect(color)}
            className={`relative flex items-center justify-between gap-2 px-3.5 py-3 rounded-xl border text-left transition-all cursor-pointer disabled:cursor-not-allowed ${
              isSelected
                ? 'bg-[#1A1A1A] border-white/40 text-white'
                : isTaken
                  ? 'bg-[#0A0A0A] border-white/[0.05] text-zinc-600 opacity-55'
                  : 'bg-[#0E0E0E] border-white/[0.08] text-zinc-300 hover:border-white/[0.18] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-4 h-4 rounded-full shrink-0 border border-white/30 shadow-[inset_0_1px_2px_rgba(255,255,255,0.45)]"
                style={{ background: meta.swatchGradient }}
              />
              <span className="text-sm font-medium truncate">{meta.label}</span>
            </span>

            {isSelected && <Check className="w-4 h-4 text-[#E2C99A] shrink-0" />}
            {isTaken && <Lock className="w-3.5 h-3.5 text-zinc-600 shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}
