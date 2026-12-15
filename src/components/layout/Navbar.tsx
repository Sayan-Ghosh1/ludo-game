import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AppRoute } from '../../types/ludo';
import { BrandLogo } from '../common/BrandLogo';

interface NavbarProps {
  currentPage: AppRoute['page'];
  onNavigate: (route: AppRoute) => void;
  onQuickPlay: () => void;
}

export function Navbar({ currentPage, onNavigate, onQuickPlay }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ label: string; route: AppRoute; key: string; matchPages: AppRoute['page'][] }> = [
    { label: 'Ludo', route: { page: 'ludo' }, key: 'ludo', matchPages: ['ludo', 'create', 'lobby', 'game', 'local'] },
    { label: 'Carrom', route: { page: 'carrom' }, key: 'carrom', matchPages: ['carrom', 'carrom-lobby', 'carrom-game'] },
    { label: 'Join Room', route: { page: 'join' }, key: 'join', matchPages: ['join'] },
    { label: 'Stats', route: { page: 'stats' }, key: 'stats', matchPages: ['stats'] },
  ];

  const handleLink = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#050505]/80 backdrop-blur-xl border-b border-white/[0.07]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Logo */}
        <button
          type="button"
          onClick={() => handleLink({ page: 'home' })}
          aria-label="LudoCrown Home"
          className="inline-flex items-center shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 rounded-xl transition-transform hover:scale-[1.02]"
        >
          <BrandLogo size="md" />
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-8 font-ui text-[13px] font-medium tracking-[0.02em]">
          {navItems.map((item) => {
            const active = item.matchPages.includes(currentPage);
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleLink(item.route)}
                className={`relative whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  active ? 'text-white' : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[19px] h-[1.5px] bg-[#E2C99A] rounded-full" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Crisp white primary pill CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onQuickPlay();
            }}
            className="px-4 py-2 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui font-semibold text-xs sm:text-[13px] tracking-[0.015em] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Play Online
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="md:hidden border-t border-white/[0.07] bg-[#0A0A0A] px-4 py-3 space-y-1 font-ui">
          <button
            type="button"
            onClick={() => handleLink({ page: 'home' })}
            className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
              currentPage === 'home' ? 'bg-white/[0.08] text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            Home
          </button>
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleLink(item.route)}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                item.matchPages.includes(currentPage)
                  ? 'bg-white/[0.08] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      )}
    </header>
  );
}
