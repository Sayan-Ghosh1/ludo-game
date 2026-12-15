import React from 'react';
import { ArrowLeft, Crown, Dice6, Shield, Swords } from 'lucide-react';
import { AppRoute } from '../types/ludo';

interface HowToPlayProps {
  onNavigate: (route: AppRoute) => void;
}

export function HowToPlay({ onNavigate }: HowToPlayProps) {
  const sections = [
    {
      icon: Dice6,
      title: 'Entering the Board & Rolling 6s',
      points: [
        'All four of your tokens begin inside your colored corner home yard.',
        'You must roll a 6 to deploy a token from your home yard onto your colored starting square.',
        'Rolling a 6 always awards a bonus turn immediately after you make your move.',
        'Classic anti-stall rule: rolling three consecutive 6s forfeits that third turn and passes play clockwise.',
      ],
    },
    {
      icon: Shield,
      title: 'Safe Squares & Movement',
      points: [
        'Tokens travel clockwise around the 52-square shared outer track.',
        'There are 8 safe squares on the outer track: the 4 colored starting squares and the 4 star squares.',
        'Tokens resting on a safe square can never be captured—multiple colors can share a safe square peacefully.',
        'If a dice roll produces zero legal moves, your turn skips automatically so matches never stall.',
      ],
    },
    {
      icon: Swords,
      title: 'Capturing Opponents',
      points: [
        'Landing on an opponent’s token on any non-safe outer square captures it and sends it straight back to its home yard.',
        'Capturing an opponent immediately rewards you with an extra bonus dice roll.',
        'Your own tokens can safely share squares together without capturing one another.',
      ],
    },
    {
      icon: Crown,
      title: 'Home Column & Winning',
      points: [
        'After completing a full circuit of the outer track, your token turns into your private 5-square colored home column.',
        'Opponents can never enter your home column—tokens inside are completely protected.',
        'You must roll the exact number needed to land directly inside the center finishing triangle.',
        'Bringing a token home awards a bonus turn. The first player to finish all 4 tokens wins the match!',
      ],
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'home' })}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-white transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </button>

      <div className="space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          How to Play LudoCrown
        </h1>
        <p className="text-sm sm:text-base text-slate-400 max-w-2xl leading-relaxed">
          Official traditional Ludo rules enforced automatically across both online Supabase
          multiplayer rooms and local Pass &amp; Play matches.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <div
              key={section.title}
              className="rounded-2xl bg-[#121A2C] border border-slate-800 p-6 space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-400/20 flex items-center justify-center text-amber-400 shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="font-display text-lg font-bold text-white">{section.title}</h2>
              </div>

              <ul className="space-y-2.5 text-sm text-slate-300 leading-relaxed">
                {section.points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="font-mono text-xs text-amber-400 mt-1">·</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-[#121A2C] border border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold text-white">Ready to test your strategy?</h3>
          <p className="text-sm text-slate-400 mt-0.5">
            Create a private room for friends or jump into Pass &amp; Play right now.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'create' })}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm whitespace-nowrap cursor-pointer"
          >
            Create Room
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'local' })}
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm whitespace-nowrap cursor-pointer"
          >
            Pass &amp; Play
          </button>
        </div>
      </div>
    </div>
  );
}
