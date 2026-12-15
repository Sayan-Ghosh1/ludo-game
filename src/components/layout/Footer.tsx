import React from 'react';
import { Crown, Volume2, VolumeX } from 'lucide-react';
import { AppRoute } from '../../types/ludo';
import { useSound } from '../../contexts/SoundContext';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
  onOpenSetup: () => void;
}

export function Footer({ onNavigate, onOpenSetup }: FooterProps) {
  const { muted, toggleMute } = useSound();

  return (
    <footer className="border-t border-slate-800/80 bg-[#090E18] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center">
            <Crown className="w-4 h-4" />
          </span>
          <div>
            <p className="font-display font-bold text-white text-sm">LudoCrown</p>
            <p className="text-xs text-slate-400">
              Real-time online multiplayer Ludo powered by Supabase Realtime.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-400">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'rules' })}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Official Rules
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'create' })}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'local' })}
            className="hover:text-white transition-colors cursor-pointer"
          >
            Pass &amp; Play
          </button>
          <button
            type="button"
            onClick={onOpenSetup}
            className="hover:text-amber-300 transition-colors cursor-pointer"
          >
            Database Setup SQL
          </button>
          <button
            type="button"
            onClick={toggleMute}
            className="inline-flex items-center gap-1.5 hover:text-white transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            {muted ? 'Sound Off' : 'Sound On'}
          </button>
        </div>
      </div>
    </footer>
  );
}
