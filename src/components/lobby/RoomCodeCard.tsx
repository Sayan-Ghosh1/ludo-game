import React, { useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { buildInviteUrl } from '../../utils/format';

interface RoomCodeCardProps {
  code: string;
  onNotify?: (title: string, description?: string) => void;
}

export function RoomCodeCard({ code, onNotify }: RoomCodeCardProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      onNotify?.('Room code copied', `Share ${code} with your friends to join.`);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleShareInvite = async () => {
    const url = buildInviteUrl(code);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my LudoCrown match',
          text: `Join my Ludo room using code ${code}`,
          url,
        });
        return;
      } catch {
        // user cancelled share sheet -> fallback to copy link
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      onNotify?.('Invite link copied', 'Send the link directly to friends on any device.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-2xl bg-[#121A2C] border border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <p className="text-xs font-medium text-slate-400">Room Invitation Code</p>
        <p className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.22em] text-amber-400 mt-1 tabular-nums">
          {code}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          {copiedCode ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
          {copiedCode ? 'Copied' : 'Copy Code'}
        </button>

        <button
          type="button"
          onClick={handleShareInvite}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
        >
          {copiedLink ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
          {copiedLink ? 'Link Copied' : 'Share Invite'}
        </button>
      </div>
    </div>
  );
}
