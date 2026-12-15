import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, RefreshCw, Trophy } from 'lucide-react';
import { AppRoute, MatchHistoryItem } from '../types/ludo';
import { useAuth } from '../contexts/AuthContext';
import { COLOR_META } from '../lib/ludoRules';
import { fetchPlayerHistory } from '../services/roomService';
import { formatRelativeTime, formatWinRate } from '../utils/format';
import { Avatar } from '../components/common/Avatar';
import { ErrorBanner } from '../components/common/ErrorBanner';
import { FriendlyError, mapSupabaseError } from '../utils/errorMessages';

interface StatsProps {
  onNavigate: (route: AppRoute) => void;
}

export function Stats({ onNavigate }: StatsProps) {
  const { profile, nickname, saveNickname, refreshProfile, userId, setShowSetupModal } = useAuth();
  const [draftName, setDraftName] = useState(nickname);
  const [savedNotice, setSavedNotice] = useState(false);
  const [history, setHistory] = useState<MatchHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [error, setError] = useState<FriendlyError | null>(null);

  useEffect(() => {
    setDraftName(nickname);
  }, [nickname]);

  const loadData = async () => {
    if (!userId) return;
    setLoadingHistory(true);
    setError(null);
    try {
      await refreshProfile();
      const rows = await fetchPlayerHistory(15);
      setHistory(rows);
    } catch (err) {
      setError(mapSupabaseError(err));
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    const res = await saveNickname(draftName);
    if (res) {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  const gamesPlayed = profile?.games_played ?? 0;
  const gamesWon = profile?.games_won ?? 0;
  const gamesLost = Math.max(0, gamesPlayed - gamesWon);
  const captures = profile?.total_captures ?? 0;
  const winRatio = gamesPlayed > 0 ? Math.round((gamesWon / gamesPlayed) * 100) : 0;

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

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-[2.25rem] font-medium tracking-[-0.015em] text-white leading-tight">
              Player Dashboard
            </h1>
            <p className="font-body text-sm sm:text-[15px] text-[#A1A1AA] mt-1.5">
              Your online career performance and recent match results.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            disabled={loadingHistory}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.08] text-xs font-medium text-zinc-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>

        <ErrorBanner
          error={error}
          onDismiss={() => setError(null)}
          onOpenSetup={() => setShowSetupModal(true)}
        />

        {/* Profile & Nickname Editor */}
        <form
          onSubmit={handleSaveName}
          className="surface-card rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
        >
          <div className="flex items-center gap-4">
            <Avatar nickname={draftName || 'Player'} color={profile?.avatar_color ?? 'red'} size="lg" />
            <div>
              <p className="text-xs text-[#71717A] font-mono">
                {userId ? `Anonymous Guest · ${userId.slice(0, 8).toUpperCase()}` : 'Guest Profile'}
              </p>
              <p className="font-ui text-lg font-semibold tracking-[-0.01em] text-white mt-0.5">
                {profile?.nickname ?? nickname}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            <input
              type="text"
              maxLength={24}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder="Update nickname"
              className="flex-1 sm:w-52 px-3.5 py-2.5 rounded-xl bg-[#0A0A0A] border border-white/[0.09] text-white placeholder-[#71717A] text-sm focus:outline-none focus:border-white/30"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-semibold text-sm whitespace-nowrap cursor-pointer"
            >
              {savedNotice && <Check className="w-4 h-4" />}
              {savedNotice ? 'Saved' : 'Save'}
            </button>
          </div>
        </form>

        {/* Minimalist KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Games Played', value: String(gamesPlayed), sub: `${gamesWon}W · ${gamesLost}L` },
            { label: 'Victories', value: String(gamesWon), sub: 'Completed wins' },
            { label: 'Win Rate', value: formatWinRate(gamesWon, gamesPlayed), sub: 'Career ratio' },
            { label: 'Captures', value: String(captures), sub: 'Opponents sent home' },
          ].map((metric) => (
            <div key={metric.label} className="surface-card rounded-2xl p-5 space-y-1.5">
              <p className="font-ui text-xs font-medium tracking-[0.02em] text-[#71717A]">{metric.label}</p>
              <p className="font-numeric text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-white">
                {metric.value}
              </p>
              <p className="font-body text-xs text-[#A1A1AA]">{metric.sub}</p>
            </div>
          ))}
        </div>

        {/* Win / Loss Visual Breakdown Bar */}
        <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-ui font-medium text-white">Win / Loss Distribution</span>
            <span className="font-numeric text-[#A1A1AA]">
              {gamesWon} Won · {gamesLost} Lost ({winRatio}%)
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#1C1C1F] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#E2C99A] transition-all duration-500"
              style={{ width: `${winRatio}%` }}
            />
          </div>
        </div>

        {/* Recent Match History */}
        <div className="surface-card rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
            <h2 className="font-heading text-lg font-medium text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#E2C99A]" />
              Recent Match History
            </h2>
            <span className="font-numeric text-xs text-[#71717A]">{history.length} matches</span>
          </div>

          {history.length === 0 ? (
            <div className="p-9 text-center space-y-1.5">
              <p className="font-ui text-sm text-zinc-200 font-medium">No completed online matches yet</p>
              <p className="font-body text-xs text-[#71717A]">
                Finish an online private or public game and your results will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#0A0A0A] font-ui text-[11px] uppercase tracking-[0.08em] text-[#71717A] border-b border-white/[0.07]">
                  <tr>
                    <th className="px-5 py-3 font-medium">Room</th>
                    <th className="px-5 py-3 font-medium">Result</th>
                    <th className="px-5 py-3 font-medium">Color</th>
                    <th className="px-5 py-3 font-medium">Winner</th>
                    <th className="px-5 py-3 font-medium">Players</th>
                    <th className="px-5 py-3 font-medium">Finished</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] font-ui">
                  {history.map((item) => (
                    <tr key={item.room_id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#E2C99A]">
                        {item.room_code}
                      </td>
                      <td className="px-5 py-3.5 font-medium">
                        <span className={item.won ? 'text-emerald-400' : 'text-[#A1A1AA]'}>
                          {item.won ? 'Victory' : 'Defeat'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`font-medium ${COLOR_META[item.player_color].textClass}`}>
                          {COLOR_META[item.player_color].label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-zinc-200 font-medium">{item.winner_nickname}</td>
                      <td className="px-5 py-3.5 font-numeric text-xs text-[#A1A1AA]">
                        {item.player_count}
                      </td>
                      <td className="px-5 py-3.5 font-body text-xs text-[#71717A]">
                        {formatRelativeTime(item.finished_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
