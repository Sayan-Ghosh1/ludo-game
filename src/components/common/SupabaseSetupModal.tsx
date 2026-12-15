import React, { useState } from 'react';
import { Check, Copy, Database, X } from 'lucide-react';
import migrationSql from '../../../supabase/migrations/001_initial_schema.sql?raw';
import grantFixSql from '../../../supabase/migrations/003_fix_table_grants.sql?raw';
import carromMigrationSql from '../../../supabase/migrations/004_carrom_schema.sql?raw';

interface SupabaseSetupModalProps {
  open: boolean;
  onClose: () => void;
}

export function SupabaseSetupModal({ open, onClose }: SupabaseSetupModalProps) {
  const [activeTab, setActiveTab] = useState<'carrom' | 'grants' | 'full'>('carrom');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const activeSql =
    activeTab === 'carrom'
      ? carromMigrationSql
      : activeTab === 'grants'
        ? grantFixSql
        : migrationSql;
  const activeFilename =
    activeTab === 'carrom'
      ? 'supabase/migrations/004_carrom_schema.sql'
      : activeTab === 'grants'
        ? 'supabase/migrations/003_fix_table_grants.sql'
        : 'supabase/migrations/001_initial_schema.sql';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeSql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supabase-setup-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#111111] border border-white/[0.12] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <Database className="w-4.5 h-4.5 text-[#E2C99A]" />
            <h2 id="supabase-setup-title" className="font-heading text-lg font-medium text-white">
              Supabase SQL Setup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup modal"
            className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-[#A1A1AA]">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0A0A0A] border border-white/[0.08] rounded-full w-fit">
            <button
              type="button"
              onClick={() => {
                setActiveTab('carrom');
                setCopied(false);
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'carrom'
                  ? 'bg-white text-[#050505]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Carrom Online SQL
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('grants');
                setCopied(false);
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'grants'
                  ? 'bg-white text-[#050505]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Permission Fix
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('full');
                setCopied(false);
              }}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'full'
                  ? 'bg-white text-[#050505]'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Ludo Full Schema
            </button>
          </div>

          <p className="leading-relaxed">
            {activeTab === 'carrom'
              ? 'Run this migration in your existing Supabase SQL Editor to add Carrom online multiplayer tables, RLS policies, Realtime publication, and server-validated RPCs without touching Ludo tables:'
              : activeTab === 'grants'
                ? 'If you already ran the initial Ludo migration and see "permission denied for table profiles", paste this short script into Supabase SQL Editor and click Run:'
                : 'For a fresh Supabase project, enable Anonymous Sign-Ins under Authentication → Providers, then paste and run this full Ludo migration script in SQL Editor:'}
          </p>

          <div className="rounded-xl bg-[#070707] border border-white/[0.08] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/[0.08] bg-[#0D0D0D]">
              <span className="font-mono text-xs text-zinc-400">{activeFilename}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white hover:bg-zinc-200 text-[#050505] font-semibold text-xs transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied SQL' : 'Copy SQL'}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-zinc-300 max-h-64 overflow-auto leading-relaxed">
              {activeSql}
            </pre>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-white/[0.08] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[#181818] hover:bg-[#222222] border border-white/[0.1] text-white text-sm font-medium transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
