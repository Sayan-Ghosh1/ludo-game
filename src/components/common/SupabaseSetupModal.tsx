import React, { useState } from 'react';
import { Check, Copy, Database, X } from 'lucide-react';
import migrationSql from '../../../supabase/migrations/001_initial_schema.sql?raw';
import grantFixSql from '../../../supabase/migrations/003_fix_table_grants.sql?raw';

interface SupabaseSetupModalProps {
  open: boolean;
  onClose: () => void;
}

export function SupabaseSetupModal({ open, onClose }: SupabaseSetupModalProps) {
  const [activeTab, setActiveTab] = useState<'grants' | 'full'>('grants');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const activeSql = activeTab === 'grants' ? grantFixSql : migrationSql;
  const activeFilename =
    activeTab === 'grants'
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supabase-setup-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-[#131C30] border border-slate-700/80 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-amber-400" />
            <h2 id="supabase-setup-title" className="text-lg font-bold text-white">
              Supabase SQL Setup
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close setup modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-300">
          <div className="flex items-center gap-1 p-1 bg-[#0B101B] border border-slate-800 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => {
                setActiveTab('grants');
                setCopied(false);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'grants'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Permission Fix (Quick)
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('full');
                setCopied(false);
              }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'full'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Full Schema Migration
            </button>
          </div>

          <p className="leading-relaxed">
            {activeTab === 'grants'
              ? 'If you already ran the initial migration and see "permission denied for table profiles", paste this short script into Supabase SQL Editor and click Run:'
              : 'For a fresh Supabase project, enable Anonymous Sign-Ins under Authentication → Providers, then paste and run this full migration script in SQL Editor:'}
          </p>

          <div className="rounded-xl bg-[#0A101E] border border-slate-800 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-800 bg-[#0E1628]">
              <span className="font-mono text-xs text-slate-400">{activeFilename}</span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied SQL' : 'Copy SQL'}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-300 max-h-64 overflow-auto leading-relaxed">
              {activeSql}
            </pre>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
