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
                ? 'bg-[#1A2540] border-white text-white shadow-md'
                : isTaken
                  ? 'bg-[#0E1525] border-slate-800/80 text-slate-500 opacity-55'
                  : 'bg-[#121A2C] border-slate-800 text-slate-200 hover:border-slate-600'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-4 h-4 rounded-full shrink-0 border border-white/30"
                style={{ backgroundColor: meta.hex }}
              />
              <span className="text-sm font-semibold truncate">{meta.label}</span>
            </span>

            {isSelected && <Check className="w-4 h-4 text-amber-400 shrink-0" />}
            {isTaken && <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
          </button>
        );
      })}
    </div>
  );
}
