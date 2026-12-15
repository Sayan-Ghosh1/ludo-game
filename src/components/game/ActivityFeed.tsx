import React from 'react';
import { ActivityEntry } from '../../hooks/useRealtimeRoom';
import { COLOR_META } from '../../lib/ludoRules';

interface ActivityFeedProps {
  entries: ActivityEntry[];
}

export function ActivityFeed({ entries }: ActivityFeedProps) {
  return (
    <div className="surface-card rounded-2xl p-4">
      <h3 className="font-ui text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A1A1AA] mb-3">
        Match Activity
      </h3>
      {entries.length === 0 ? (
        <p className="font-body text-[13px] text-[#71717A]">Roll the dice to begin the match.</p>
      ) : (
        <ul className="space-y-2.5 max-h-44 overflow-y-auto pr-1">
          {entries.map((entry) => {
            const meta = COLOR_META[entry.event.actor_color];
            const isHighlight =
              entry.event.type === 'capture' ||
              entry.event.type === 'finish' ||
              entry.event.type === 'home_column' ||
              entry.event.type === 'win';
            return (
              <li
                key={entry.id}
                className={`font-body text-[13px] leading-relaxed flex items-start gap-2.5 ${
                  isHighlight ? 'text-white font-medium' : 'text-[#A1A1AA]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 border border-white/25"
                  style={{ background: meta.swatchGradient }}
                  aria-hidden="true"
                />
                <span>{entry.event.message}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
