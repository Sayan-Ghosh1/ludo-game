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
  const captures = profile?.total_captures ?? 0;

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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Player Profile &amp; Stats</h1>
          <p className="text-sm text-slate-400 mt-1">
            Your online career record and recent completed matches stored in Supabase.
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loadingHistory}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
          Refresh Stats
        </button>
      </div>

      <ErrorBanner
        error={error}
        onDismiss={() => setError(null)}
        onOpenSetup={() => setShowSetupModal(true)}
      />

      {/* Profile Header + Nickname Editor */}
      <form
        onSubmit={handleSaveName}
        className="rounded-2xl bg-[#121A2C] border border-slate-800 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
      >
        <div className="flex items-center gap-4">
          <Avatar nickname={draftName || 'Player'} color={profile?.avatar_color ?? 'red'} size="lg" />
          <div>
            <p className="text-xs text-slate-400">
              {userId ? `Anonymous Guest · ID ${userId.slice(0, 8).toUpperCase()}` : 'Guest Profile'}
            </p>
            <p className="font-display text-lg font-bold text-white">{profile?.nickname ?? nickname}</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <input
            type="text"
            maxLength={24}
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder="Update nickname"
            className="flex-1 sm:w-52 px-3.5 py-2.5 rounded-xl bg-[#0B101B] border border-slate-700/80 text-white text-sm focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm whitespace-nowrap cursor-pointer"
          >
            {savedNotice && <Check className="w-4 h-4" />}
            {savedNotice ? 'Saved' : 'Save'}
          </button>
        </div>
      </form>

      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Games Played', value: String(gamesPlayed) },
          { label: 'Games Won', value: String(gamesWon) },
          { label: 'Win Rate', value: formatWinRate(gamesWon, gamesPlayed) },
          { label: 'Total Captures', value: String(captures) },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl bg-[#121A2C] border border-slate-800 p-5 space-y-1.5"
          >
            <p className="text-xs font-medium text-slate-400">{metric.label}</p>
            <p className="font-mono text-2xl sm:text-3xl font-bold text-white tabular-nums">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      {/* Match History Table */}
      <div className="rounded-2xl bg-[#121A2C] border border-slate-800 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            Recent Match History
          </h2>
          <span className="text-xs text-slate-400 tabular-nums">{history.length} matches</span>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <p className="text-sm text-slate-300 font-medium">No completed online matches yet</p>
            <p className="text-xs text-slate-500">
              Finish an online private or public game and your results will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0D1424] text-xs text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="px-5 py-3 font-medium">Room</th>
                  <th className="px-5 py-3 font-medium">Result</th>
                  <th className="px-5 py-3 font-medium">Your Color</th>
                  <th className="px-5 py-3 font-medium">Winner</th>
                  <th className="px-5 py-3 font-medium">Players</th>
                  <th className="px-5 py-3 font-medium">Finished</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {history.map((item) => (
                  <tr key={item.room_id} className="hover:bg-slate-800/30">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-amber-300">
                      {item.room_code}
                    </td>
                    <td className="px-5 py-3.5 font-semibold">
                      <span className={item.won ? 'text-emerald-400' : 'text-slate-400'}>
                        {item.won ? 'Victory' : 'Completed'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`font-medium ${COLOR_META[item.player_color].textClass}`}>
                        {COLOR_META[item.player_color].label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-200">{item.winner_nickname}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-300 tabular-nums">
                      {item.player_count}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">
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
  );
}
