import React, { useState } from 'react';
import { CheckCircle2, Database, Loader2, RotateCcw, Save, Wifi, AlertCircle } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { useVolterraStore } from '../../hooks/useVolterraStore';
import { isSupabaseConfigured, testSupabaseConnection } from '../../lib/supabase.js';
import { UtilitySettings } from '../../types/models';

export function AdminSettingsPage() {
  const { session, settings, updateUtilitySettings, resetDemoDatabase, notify } =
    useVolterraStore();
  const isSupabaseSession = session?.authSource === 'supabase';
  const [draft, setDraft] = useState<UtilitySettings>(settings);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [testingSupabase, setTestingSupabase] = useState(false);
  const [supabaseCheckResult, setSupabaseCheckResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateUtilitySettings(draft);
  };

  const handleTestSupabase = async () => {
    setTestingSupabase(true);
    const result = await testSupabaseConnection();
    setSupabaseCheckResult({ ok: result.ok, message: result.message });
    setTestingSupabase(false);
    notify({
      type: result.ok ? 'success' : 'warning',
      title: result.ok ? 'Supabase Reachable' : 'Supabase Check',
      description: result.message,
    });
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold text-[#172B3A]">Board &amp; System Settings</h2>
        <p className="text-sm text-[#718096] mt-0.5">
          Manage electricity board branding, late-fee policy, and local demo persistence
        </p>
      </div>

      {/* Board Profile Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-[#E5EAF0] rounded-xl p-6 shadow-xs space-y-5"
      >
        <h3 className="text-sm font-semibold text-[#172B3A] pb-3 border-b border-[#E5EAF0]">
          Utility Board Configuration
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#172B3A] mb-1">
              Board Name
            </label>
            <input
              type="text"
              required
              value={draft.boardName}
              onChange={(e) => setDraft((p) => ({ ...p, boardName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#172B3A] mb-1">
              Subtitle
            </label>
            <input
              type="text"
              required
              value={draft.boardSubtitle}
              onChange={(e) => setDraft((p) => ({ ...p, boardSubtitle: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#172B3A] mb-1">
              Support Email
            </label>
            <input
              type="email"
              required
              value={draft.supportEmail}
              onChange={(e) => setDraft((p) => ({ ...p, supportEmail: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#172B3A] mb-1">
              Support Phone
            </label>
            <input
              type="text"
              required
              value={draft.supportPhone}
              onChange={(e) => setDraft((p) => ({ ...p, supportPhone: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#172B3A] mb-1">
              Utility GSTIN
            </label>
            <input
              type="text"
              required
              value={draft.gstin}
              onChange={(e) => setDraft((p) => ({ ...p, gstin: e.target.value }))}
              className="w-full px-3 py-2 text-sm font-mono-tabular border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#172B3A] mb-1">
            Registered Office Address
          </label>
          <input
            type="text"
            required
            value={draft.boardAddress}
            onChange={(e) => setDraft((p) => ({ ...p, boardAddress: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-[#E5EAF0] rounded-lg focus:outline-none focus:border-[#101C2C]"
          />
        </div>

        <label className="flex items-center gap-2.5 text-xs text-[#172B3A] cursor-pointer">
          <input
            type="checkbox"
            checked={draft.autoApplyLateFee}
            onChange={(e) =>
              setDraft((p) => ({ ...p, autoApplyLateFee: e.target.checked }))
            }
          />
          Automatically apply flat ₹50 late fee on unpaid bills past their 15-day due date
        </label>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B]"
          >
            <Save className="w-3.5 h-3.5 text-[#A3E635]" />
            Save Board Settings
          </button>
        </div>
      </form>

      {/* Architecture Readiness & LocalStorage Reset */}
      <div className="bg-white border border-[#E5EAF0] rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E5EAF0]">
          <div className="flex items-center gap-2.5">
            <Database className="w-4 h-4 text-[#101C2C]" />
            <h3 className="text-sm font-semibold text-[#172B3A]">
              Storage &amp; Supabase Connection Test
            </h3>
          </div>
          <span className="text-xs text-[#718096]">
            {isSupabaseConfigured ? 'Env keys detected' : 'Env keys not set yet'}
          </span>
        </div>

        <p className="text-xs text-[#718096] leading-relaxed">
          Currently running in Stage 1 Frontend Demonstration mode using browser <code className="font-mono-tabular text-[#172B3A]">localStorage</code>. The Supabase client in <code className="font-mono-tabular text-[#172B3A]">src/lib/supabase.js</code> is ready for connection testing without modifying your existing database tables or demo workflows.
        </p>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div>
            <p className="text-xs font-semibold text-[#172B3A]">
              Verify Supabase Reachability
            </p>
            <p className="text-[11px] text-[#718096]">
              Checks <code className="font-mono-tabular">VITE_SUPABASE_URL</code> and <code className="font-mono-tabular">VITE_SUPABASE_PUBLISHABLE_KEY</code>
            </p>
          </div>
          <button
            type="button"
            onClick={handleTestSupabase}
            disabled={testingSupabase}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#101C2C] text-white rounded-lg hover:bg-[#1B2A3B] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            {testingSupabase ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A3E635]" />
            ) : (
              <Wifi className="w-3.5 h-3.5 text-[#A3E635]" />
            )}
            {testingSupabase ? 'Testing Connection...' : 'Test Supabase Connection'}
          </button>
        </div>

        {supabaseCheckResult && (
          <div
            className={`flex items-start gap-2.5 p-3 rounded-lg border text-xs ${
              supabaseCheckResult.ok
                ? 'bg-green-50 border-green-200 text-[#16A34A]'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {supabaseCheckResult.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
            )}
            <span className="leading-relaxed">{supabaseCheckResult.message}</span>
          </div>
        )}

        <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#E5EAF0]">
          <div>
            <p className="text-xs font-semibold text-[#172B3A]">
              Restore Original Demo Seed Data
            </p>
            <p className="text-[11px] text-[#718096]">
              {isSupabaseSession
                ? 'Disabled while authenticated with a Supabase account to keep demo data isolated.'
                : 'Resets all 15 consumers, readings, bills, and simulated payments back to initial values'}
            </p>
          </div>
          <button
            type="button"
            disabled={isSupabaseSession}
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#EF4444] bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo Data
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Local Demo Database?"
        message="This will erase any new consumers, meter readings, generated bills, or simulated payments created during this session and restore the original 15 seeded accounts."
        confirmLabel="Reset Database"
        variant="danger"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          resetDemoDatabase();
          setConfirmResetOpen(false);
        }}
      />
    </div>
  );
}
