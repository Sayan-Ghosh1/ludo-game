import React from 'react';
import { ActivityEntry } from '../../hooks/useRealtimeRoom';
import { COLOR_META } from '../../lib/ludoRules';

interface ActivityFeedProps {
  entries: ActivityEntry[];
}

export function ActivityFeed({ entries }: ActivityFeedProps) {
  return (
    <div className="rounded-xl bg-[#121A2C] border border-slate-800/90 p-4">
      <h3 className="text-sm font-semibold text-slate-200 mb-3">Match Activity</h3>
      {entries.length === 0 ? (
        <p className="text-xs text-slate-500">Roll the dice to begin the match.</p>
      ) : (
        <ul className="space-y-2 max-h-44 overflow-y-auto pr-1">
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
                className={`text-xs leading-relaxed flex items-start gap-2 ${
                  isHighlight ? 'text-slate-100 font-medium' : 'text-slate-400'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                  style={{ backgroundColor: meta.hex }}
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
