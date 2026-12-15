import React from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { ConnectionState } from '../../types/ludo';

interface ConnectionBadgeProps {
  state: ConnectionState;
  onRetry?: () => void;
}

export function ConnectionBadge({ state, onRetry }: ConnectionBadgeProps) {
  const config: Record<
    ConnectionState,
    { label: string; textClass: string; icon: React.ReactNode }
  > = {
    connected: {
      label: 'Live Sync',
      textClass: 'text-emerald-400',
      icon: <Wifi className="w-3.5 h-3.5 text-emerald-400" />,
    },
    connecting: {
      label: 'Connecting...',
      textClass: 'text-amber-300',
      icon: <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin" />,
    },
    reconnecting: {
      label: 'Reconnecting...',
      textClass: 'text-amber-300',
      icon: <RefreshCw className="w-3.5 h-3.5 text-amber-300 animate-spin" />,
    },
    disconnected: {
      label: 'Offline',
      textClass: 'text-rose-400',
      icon: <WifiOff className="w-3.5 h-3.5 text-rose-400" />,
    },
  };

  const current = config[state];

  return (
    <div className="inline-flex items-center gap-2 text-xs font-medium whitespace-nowrap">
      {current.icon}
      <span className={current.textClass}>{current.label}</span>
      {state === 'disconnected' && onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-amber-400 hover:text-amber-300 underline underline-offset-2 ml-1 cursor-pointer"
        >
          Retry
        </button>
      )}
    </div>
  );
}
