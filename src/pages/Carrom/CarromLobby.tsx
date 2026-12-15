import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  Play,
  Users,
} from 'lucide-react';
import { AppRoute } from '../../types/ludo';
import { STRIKER_THEMES, StrikerColor } from '../../types/carrom';
import { useAuth } from '../../contexts/AuthContext';
import { useSound } from '../../contexts/SoundContext';
import { useCarromRealtime } from '../../hooks/useCarromRealtime';
import {
  leaveCarromRoom,
  selectCarromStrikerColor,
  startCarromGame,
} from '../../services/carromService';
import { buildCarromInviteUrl, getInitials } from '../../utils/format';
import { mapSupabaseError } from '../../utils/errorMessages';

interface CarromLobbyProps {
  roomCode: string;
  onNavigate: (route: AppRoute) => void;
  onNotify: (title: string, description?: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const STRIKER_OPTIONS: StrikerColor[] = ['ivory', 'obsidian', 'gold', 'crimson'];

export function CarromLobby({ roomCode, onNavigate, onNotify }: CarromLobbyProps) {
  const { userId, nickname } = useAuth();
  const { playSound } = useSound();

  const { room, players, presenceUsers, connectionState, loading, error } = useCarromRealtime({
    roomCode,
    userId,
    nickname,
  });

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [starting, setStarting] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [changingColor, setChangingColor] = useState(false);

  // Auto-transition to live match once host starts the game
  useEffect(() => {
    if (room && (room.status === 'playing' || room.status === 'finished')) {
      onNavigate({ page: 'carrom-game', mode: 'online', roomCode: room.code });
    }
  }, [room, onNavigate]);

  const myPlayer = players.find((p) => p.user_id === userId) ?? null;
  const isHost = Boolean(room && userId && room.host_id === userId);
  const canStart = isHost && players.length === 2 && !starting;

  const handleCopyCode = async () => {
    if (!room) return;
    playSound('click');
    try {
      await navigator.clipboard.writeText(room.code);
      setCopiedCode(true);
      onNotify('Room code copied', room.code, 'success');
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      onNotify('Room code', room.code, 'info');
    }
  };

  const handleCopyInvite = async () => {
    if (!room) return;
    playSound('click');
    const url = buildCarromInviteUrl(room.code);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      onNotify('Invitation link copied', 'Share it with your friend to join directly', 'success');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      onNotify('Share link', url, 'info');
    }
  };

  const handleSelectStriker = async (color: StrikerColor) => {
    if (!room || changingColor || myPlayer?.striker_color === color) return;
    playSound('click');
    setChangingColor(true);
    try {
      await selectCarromStrikerColor(room.id, color);
    } catch (err) {
      onNotify('Unable to update striker', mapSupabaseError(err).message, 'error');
    } finally {
      setChangingColor(false);
    }
  };

  const handleStart = async () => {
    if (!room || !canStart) return;
    playSound('click');
    setStarting(true);
    try {
      await startCarromGame(room.id);
      onNavigate({ page: 'carrom-game', mode: 'online', roomCode: room.code });
    } catch (err) {
      onNotify('Could not start match', mapSupabaseError(err).message, 'error');
      setStarting(false);
    }
  };

  const handleLeave = async () => {
    if (!room || leaving) return;
    playSound('click');
    setLeaving(true);
    try {
      await leaveCarromRoom(room.id);
    } catch {
      // navigate home regardless
    } finally {
      onNavigate({ page: 'carrom' });
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-3">
        <div className="w-8 h-8 mx-auto rounded-full border-2 border-white/20 border-t-[#E2C99A] animate-spin" />
        <p className="font-ui text-sm text-[#A1A1AA]">Connecting to Carrom lobby...</p>
      </div>
    );
  }

  if (error || !room) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        <h1 className="font-heading text-2xl font-medium text-white">Room Unavailable</h1>
        <p className="font-body text-sm text-[#A1A1AA]">
          {error || 'This Carrom lobby is no longer active.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'carrom' })}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#050505] font-ui text-xs font-semibold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Carrom Club
        </button>
      </div>
    );
  }

  const whitePlayer = players.find((p) => p.side === 'white') ?? null;
  const blackPlayer = players.find((p) => p.side === 'black') ?? null;

  return (
    <div className="ambient-stage">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        {/* Top Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="font-ui text-xs text-[#A1A1AA]">
              Carrom Online Lobby · {connectionState === 'connected' ? 'Realtime Synced' : 'Connecting...'}
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-white">
              Waiting for Opponent
            </h1>
          </div>

          <button
            type="button"
            onClick={handleLeave}
            disabled={leaving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#141414] hover:bg-[#1E1E1E] border border-white/[0.1] text-zinc-300 hover:text-white font-ui text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Leave Lobby
          </button>
        </div>

        {/* Invite Code Card */}
        <div className="surface-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1">
            <span className="font-ui text-xs text-[#A1A1AA]">Private Room Code</span>
            <div className="font-mono text-3xl sm:text-4xl font-semibold tracking-[0.22em] text-[#E2C99A]">
              {room.code}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleCopyCode}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.12] text-white font-ui text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedCode ? <Check className="w-3.5 h-3.5 text-[#E2C99A]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Code Copied' : 'Copy Code'}
            </button>
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
              {copiedLink ? 'Invite Link Copied' : 'Copy Invite Link'}
            </button>
          </div>
        </div>

        {/* Two Player Seats */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(
            [
              { side: 'white' as const, label: 'White Coins · Breaks First', player: whitePlayer },
              { side: 'black' as const, label: 'Black Coins · Second Turn', player: blackPlayer },
            ] as const
          ).map((seat) => {
            const p = seat.player;
            const online = Boolean(p && presenceUsers[p.user_id]);
            const isSeatHost = Boolean(p && room.host_id === p.user_id);
            const isMe = Boolean(p && p.user_id === userId);
            const strikerTheme = p ? STRIKER_THEMES[p.striker_color] : null;

            return (
              <div
                key={seat.side}
                className="surface-card rounded-2xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-4 h-4 rounded-full border ${
                        seat.side === 'white'
                          ? 'bg-[#F5EBD6] border-[#B8A27A]'
                          : 'bg-[#18181B] border-white/30'
                      }`}
                    />
                    <span className="font-ui text-xs font-medium text-[#A1A1AA]">
                      {seat.label}
                    </span>
                  </div>
                  {p && (
                    <span className="font-ui text-xs text-[#A1A1AA]">
                      {online ? 'Online' : 'Joined'}
                    </span>
                  )}
                </div>

                {p ? (
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-11 h-11 rounded-full bg-[#1C1C20] border border-white/[0.12] flex items-center justify-center font-ui text-sm font-semibold text-white shrink-0">
                        {getInitials(p.nickname)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-heading text-lg font-medium text-white truncate">
                            {p.nickname}
                          </span>
                          {isSeatHost && <Crown className="w-4 h-4 text-[#E2C99A] shrink-0" />}
                        </div>
                        <p className="font-body text-xs text-[#71717A]">
                          {isMe ? 'You' : 'Opponent'} · Striker: {strikerTheme?.label}
                        </p>
                      </div>
                    </div>

                    {strikerTheme && (
                      <span
                        className={`w-7 h-7 rounded-full border border-white/20 shrink-0 ${strikerTheme.swatchClass}`}
                        title={strikerTheme.label}
                      />
                    )}
                  </div>
                ) : (
                  <div className="py-4 flex items-center gap-3 text-[#71717A]">
                    <Users className="w-5 h-5" />
                    <span className="font-body text-sm">
                      Waiting for second player to join with code {room.code}...
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Striker Color Selection */}
        {myPlayer && (
          <div className="surface-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-0.5">
              <h2 className="font-heading text-base font-medium text-white">
                Choose Your Striker Finish
              </h2>
              <p className="font-body text-xs text-[#A1A1AA]">
                Selected: {STRIKER_THEMES[myPlayer.striker_color].label}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              {STRIKER_OPTIONS.map((key) => {
                const theme = STRIKER_THEMES[key];
                const active = myPlayer.striker_color === key;
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={changingColor}
                    onClick={() => handleSelectStriker(key)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-full border text-xs font-ui font-medium transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#050505] border-white'
                        : 'bg-[#161618] text-zinc-300 border-white/[0.1] hover:border-white/[0.22]'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${theme.swatchClass}`} />
                    <span className="hidden sm:inline">{theme.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Host Start Action */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <p className="font-body text-sm text-[#A1A1AA]">
            {players.length < 2
              ? 'Share the room code or invite link above to bring your opponent into the table.'
              : isHost
                ? 'Both players are ready. Start the Carrom match whenever you like.'
                : 'Both players are seated. Waiting for the host to start the match...'}
          </p>

          {isHost && (
            <button
              type="button"
              onClick={handleStart}
              disabled={!canStart}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-ui font-semibold text-sm transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="w-4 h-4 fill-current" />
              {starting ? 'Starting Match...' : 'Start Carrom Match'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
