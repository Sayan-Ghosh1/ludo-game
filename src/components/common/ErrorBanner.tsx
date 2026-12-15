import React from 'react';
import { AlertTriangle, Database, X } from 'lucide-react';
import { FriendlyError } from '../../utils/errorMessages';

interface ErrorBannerProps {
  error: FriendlyError | null;
  onDismiss?: () => void;
  onOpenSetup?: () => void;
}

export function ErrorBanner({ error, onDismiss, onOpenSetup }: ErrorBannerProps) {
  if (!error) return null;

  return (
    <div
      role="alert"
      className="rounded-2xl bg-[#1A0D10] border border-rose-500/25 px-4 py-3.5 text-sm text-rose-100 flex items-start justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
        <div className="space-y-2">
          <p className="leading-relaxed text-zinc-200">{error.message}</p>
          {error.needsSetup && onOpenSetup && (
            <button
              type="button"
              onClick={onOpenSetup}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E2C99A] hover:text-white underline underline-offset-2 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              View Supabase SQL Setup Guide
            </button>
          )}
        </div>
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="text-zinc-400 hover:text-white p-1 rounded-lg transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
