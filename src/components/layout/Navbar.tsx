import React, { useState } from 'react';
import { Crown, Menu, X } from 'lucide-react';
import { AppRoute } from '../../types/ludo';

interface NavbarProps {
  currentPage: AppRoute['page'];
  onNavigate: (route: AppRoute) => void;
  onQuickPlay: () => void;
}

export function Navbar({ currentPage, onNavigate, onQuickPlay }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ label: string; route: AppRoute; key: AppRoute['page'] }> = [
    { label: 'Create Room', route: { page: 'create' }, key: 'create' },
    { label: 'Join Room', route: { page: 'join' }, key: 'join' },
    { label: 'Pass & Play', route: { page: 'local' }, key: 'local' },
    { label: 'How to Play', route: { page: 'rules' }, key: 'rules' },
    { label: 'Stats', route: { page: 'stats' }, key: 'stats' },
  ];

  const handleLink = (route: AppRoute) => {
    setMobileOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0B101B]/90 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLink({ page: 'home' })}
          className="inline-flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-lg"
        >
          <span className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
            <Crown className="w-4.5 h-4.5" />
          </span>
          <span>LudoCrown</span>
        </button>

        {/* Zone 2: 5 concise single-line text links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const active = currentPage === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleLink(item.route)}
                className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 ${
                  active
                    ? 'text-amber-400 underline underline-offset-8 decoration-2'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary CTA button (+ mobile menu button on small viewports) */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onQuickPlay();
            }}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Play Online
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="md:hidden border-t border-slate-800 bg-[#0E1525] px-4 py-3 space-y-1">
          <button
            type="button"
            onClick={() => handleLink({ page: 'home' })}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
              currentPage === 'home' ? 'bg-slate-800 text-amber-400' : 'text-slate-300'
            }`}
          >
            Home
          </button>
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleLink(item.route)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                currentPage === item.key ? 'bg-slate-800 text-amber-400' : 'text-slate-300'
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
