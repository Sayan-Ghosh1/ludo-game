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
        'Rolling three consecutive 6s forfeits that third turn and passes play clockwise.',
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
        'Landing on an opponent’s token on any non-safe outer square captures it and sends it back to its home yard.',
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
        'Bringing a token home awards a bonus turn. The first player to finish all 4 tokens wins.',
      ],
    },
  ];

  return (
    <div className="ambient-stage">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'home' })}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </button>

        <div className="space-y-2">
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-[-0.015em] text-white leading-tight">
            How to Play LudoCrown
          </h1>
          <p className="font-body text-sm sm:text-base text-[#A1A1AA] max-w-2xl leading-relaxed">
            Traditional Ludo rules enforced automatically across online multiplayer rooms and local
            Pass &amp; Play matches.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sections.map((section) => {
            const Icon = section.icon;
            return (
              <div key={section.title} className="surface-card rounded-2xl p-6 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#181818] border border-white/[0.08] flex items-center justify-center text-[#E2C99A] shrink-0">
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <h2 className="font-heading text-lg font-medium text-white">{section.title}</h2>
                </div>

                <ul className="space-y-2.5 font-body text-[15px] text-[#A1A1AA] leading-relaxed">
                  {section.points.map((pt, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-[#E2C99A] mt-1">·</span>
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
