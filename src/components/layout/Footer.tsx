import React from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { AppRoute } from '../../types/ludo';
import { useSound } from '../../contexts/SoundContext';
import { BrandLogo } from '../common/BrandLogo';

interface FooterProps {
  onNavigate: (route: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { muted, toggleMute } = useSound();

  return (
    <footer className="border-t border-white/[0.07] bg-[#050505] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'home' })}
            aria-label="LudoCrown Home"
            className="inline-flex items-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-lg transition-transform hover:scale-[1.02]"
          >
            <BrandLogo size="sm" />
          </button>
          <p className="font-body text-xs text-[#71717A] max-w-xs">
            Real-time online multiplayer Ludo across every device.
          </p>
        </div>

        <div className="flex items-center gap-3 select-none">
          <span className="hidden sm:block h-px w-6 bg-gradient-to-r from-transparent to-[#E2C99A]/45" />
          <div className="flex items-baseline gap-2">
            <span className="font-ui text-[10px] font-medium uppercase tracking-[0.26em] text-[#71717A]">
              Made by
            </span>
            <span className="font-accent text-[28px] leading-none tracking-[0.02em] bg-gradient-to-r from-[#F6EAD2] via-[#E2C99A] to-[#C29F63] bg-clip-text text-transparent drop-shadow-[0_0_14px_rgba(226,201,154,0.24)] pr-1">
              Sayan
            </span>
          </div>
          <span className="hidden sm:block h-px w-6 bg-gradient-to-l from-transparent to-[#E2C99A]/45" />
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 font-ui text-xs font-medium tracking-[0.015em] text-[#A1A1AA]">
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
