'use client';

import React, { useEffect, useState } from 'react';
import { themeLabApi } from '../../../lib/api';
import { useApp } from '../../../context/AppContext';
import {
  Building2,
  CreditCard,
  CheckCircle2,
  Globe,
  Landmark,
  Plus,
  AlertCircle,
  Settings2,
  Save,
  X,
} from 'lucide-react';

interface WorkspaceAccountConfig {
  workspaceKey: string;
  companyCode: string;
  categoryCode: string;
  displayName: string;
  razorpayConnected: boolean;
  razorpayLabel: string | null;
  razorpayKeyIdMasked: string | null;
  razorpayWebhookUrl: string | null;
  metaConnected: boolean;
  metaAdAccountId: string | null;
  analyticsStoreName: string;
  hasLiveStore: boolean;
  kpis: {
    journeys: number;
    captured: number;
    revenue: number;
    spend: number;
    roas: number;
  };
}

export const CorporateAccountsView: React.FC = () => {
  const { selectedCompany, selectedVertical, selectedCategories, isSuperAdmin } = useApp();
  const [config, setConfig] = useState<WorkspaceAccountConfig | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showSetupForm, setShowSetupForm] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [saveMsg, setSaveMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [rzpLabel, setRzpLabel] = useState('');
  const [rzpKeyId, setRzpKeyId] = useState('');
  const [rzpKeySecret, setRzpKeySecret] = useState('');
  const [rzpWebhookUrl, setRzpWebhookUrl] = useState('');
  const [metaAccountId, setMetaAccountId] = useState('');
  const [metaToken, setMetaToken] = useState('');

  const activeCategory =
    selectedCategories.length === 1 ? selectedCategories[0] : selectedVertical || 'ALL';

  const loadConfig = async () => {
    setLoading(true);
    setSaveMsg(null);
    try {
      const res = await themeLabApi.getWorkspaceAccountConfig(selectedCompany, activeCategory);
      setConfig(res);
      setRzpLabel(res.razorpayLabel || '');
      setRzpWebhookUrl(res.razorpayWebhookUrl || '');
      setMetaAccountId(res.metaAdAccountId || '');
      setShowSetupForm(!res.razorpayConnected && !res.metaConnected);
    } catch {
      setConfig(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConfig();
  }, [selectedCompany, activeCategory]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await themeLabApi.saveWorkspaceAccountConfig({
        companyCode: selectedCompany,
        categoryCode: activeCategory,
        razorpayLabel: rzpLabel.trim() || undefined,
        razorpayKeyId: rzpKeyId.trim() || undefined,
        razorpayKeySecret: rzpKeySecret.trim() || undefined,
        razorpayWebhookUrl: rzpWebhookUrl.trim() || undefined,
        metaAdAccountId: metaAccountId.trim() || undefined,
        metaAccessToken: metaToken.trim() || undefined,
      });
      if (res?.data) setConfig(res.data);
      setRzpKeySecret('');
      setMetaToken('');
      setShowSetupForm(false);
      setSaveMsg({
        type: 'ok',
        text: `Saved integration credentials cleanly for ${res?.data?.displayName || selectedCompany}.`,
      });
    } catch (err: any) {
      setSaveMsg({ type: 'err', text: err?.message || 'Failed to save workspace configuration.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading && !config) {
    return (
      <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6 shadow-xs animate-pulse space-y-4">
        <div className="h-7 w-64 bg-slate-200 rounded-lg" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-28 bg-slate-100 rounded-xl" />
          <div className="h-28 bg-slate-100 rounded-xl" />
          <div className="h-28 bg-slate-100 rounded-xl" />
        </div>
      </div>
    );
  }

  const kpis = config?.kpis || { journeys: 0, captured: 0, revenue: 0, spend: 0, roas: 0 };
  const fullyConnected = Boolean(config?.razorpayConnected && config?.metaConnected);
  const partiallyConnected = Boolean(config?.razorpayConnected || config?.metaConnected);

  return (
    <div className="space-y-5">
      {saveMsg && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between ${
            saveMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{saveMsg.text}</span>
          <button type="button" onClick={() => setSaveMsg(null)} className="opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#f1f5f9]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#ede9fe] text-[#7c3aed] flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0f172a]">
                {config?.displayName || `${selectedCompany} · ${activeCategory}`}
              </h3>
              <p className="text-xs font-semibold text-[#334155]">
                Strict Isolated Workspace ({config?.companyCode} · {config?.categoryCode}) — Zero Cross-Company Data Mixing
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {fullyConnected ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" /> Connected &amp; Active
              </span>
            ) : partiallyConnected ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
                <AlertCircle className="w-3.5 h-3.5" /> Partial Setup
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-[#475569] border border-slate-200 text-xs font-semibold">
                <AlertCircle className="w-3.5 h-3.5" /> Not Integrated Yet
              </span>
            )}

            {isSuperAdmin && (
              <button
                type="button"
                onClick={() => setShowSetupForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f172a] transition-colors cursor-pointer"
              >
                {showSetupForm ? <X className="w-3.5 h-3.5" /> : <Settings2 className="w-3.5 h-3.5 text-[#7c3aed]" />}
                <span>{showSetupForm ? 'Close Setup' : partiallyConnected ? 'Manage Keys' : 'Connect Accounts'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Card 1: Razorpay Gateway */}
          <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase text-[#334155] flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <CreditCard className="w-3.5 h-3.5 text-[#7c3aed]" />
                <span>Razorpay Live Gateway</span>
              </span>
              {!config?.razorpayConnected && isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setShowSetupForm(true)}
                  className="text-[10.5px] font-bold text-[#7c3aed] hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              )}
            </div>
            {config?.razorpayConnected ? (
              <>
                <div className="text-sm font-semibold text-[#0f172a]">{config.razorpayLabel}</div>
                <div className="text-[11px] font-mono text-[#64748b]">
                  {config.razorpayKeyIdMasked || 'Key linked'}
                </div>
                <div className="text-xs tabular-nums text-emerald-700 font-bold pt-0.5">
                  Captured: ₹{Math.round(kpis.revenue || 0).toLocaleString('en-IN')}
                </div>
              </>
            ) : (
              <div className="pt-1 space-y-1">
                <div className="text-sm font-semibold text-[#64748b]">Not Connected</div>
                <p className="text-[11px] text-[#64748b]">
                  Add Razorpay Live Key &amp; Secret for {config?.categoryCode} to sync orders &amp; webhooks.
                </p>
              </div>
            )}
          </div>

          {/* Card 2: Meta Ad Account */}
          <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase text-[#334155] flex items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#2563eb]" />
                <span>Meta Graph Ad Account</span>
              </span>
              {!config?.metaConnected && isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setShowSetupForm(true)}
                  className="text-[10.5px] font-bold text-[#2563eb] hover:underline flex items-center gap-0.5 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add
                </button>
              )}
            </div>
            {config?.metaConnected ? (
              <>
                <div className="text-sm font-semibold tabular-nums text-[#0f172a]">
                  {config.metaAdAccountId}
                </div>
                <div className="text-xs tabular-nums text-[#2563eb] font-bold pt-0.5">
                  Meta Spend: ₹{Math.round(kpis.spend || 0).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-[#334155]">
                  Blended ROAS: {(kpis.roas || 0).toFixed(2)}x
                </div>
              </>
            ) : (
              <div className="pt-1 space-y-1">
                <div className="text-sm font-semibold text-[#64748b]">Not Connected</div>
                <p className="text-[11px] text-[#64748b]">
                  Add Meta Ad Account ID (`act_...`) &amp; Token for {config?.categoryCode} campaign ROAS.
                </p>
              </div>
            )}
          </div>

          {/* Card 3: PostgreSQL Analytics Store */}
          <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase text-[#334155] flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5 text-[#7c3aed]" />
              <span>PostgreSQL Analytics Store</span>
            </div>
            <div className="text-sm font-semibold text-[#0f172a] truncate">
              {config?.analyticsStoreName || 'isolated_pending_sync'}
            </div>
            <div className="text-xs font-semibold text-[#334155]">
              {(kpis.journeys || 0).toLocaleString('en-IN')} Isolated Customer Journeys
            </div>
            <div className="text-[11px] text-[#334155]">
              {config?.hasLiveStore ? 'Sync Engine: Isolated & Healthy' : 'Workspace Isolated (0 Records)'}
            </div>
          </div>
        </div>

        {/* Inline Add / Connect Integration Form for Unconfigured or Managed Workspaces */}
        {showSetupForm && isSuperAdmin && (
          <form onSubmit={handleSave} className="pt-4 border-t border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-[#0f172a]">
                  Integrate Razorpay &amp; Meta Ads for {config?.displayName}
                </h4>
                <p className="text-xs text-[#64748b]">
                  Credentials saved here stay strictly isolated to {config?.companyCode} · {config?.categoryCode}.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="text-xs font-bold text-[#1e1b4b] flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-[#7c3aed]" />
                  <span>Razorpay Account Setup</span>
                </div>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={rzpLabel}
                    onChange={(e) => setRzpLabel(e.target.value)}
                    placeholder={`Account Label (e.g. RZP_${selectedCompany}_${activeCategory})`}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0f172a]"
                  />
                  <input
                    type="text"
                    value={rzpKeyId}
                    onChange={(e) => setRzpKeyId(e.target.value)}
                    placeholder="Razorpay Key ID (rzp_live_...)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0f172a]"
                  />
                  <input
                    type="password"
                    value={rzpKeySecret}
                    onChange={(e) => setRzpKeySecret(e.target.value)}
                    placeholder="Razorpay Key Secret"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0f172a]"
                  />
                  <input
                    type="text"
                    value={rzpWebhookUrl}
                    onChange={(e) => setRzpWebhookUrl(e.target.value)}
                    placeholder="Webhook URL (optional)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0f172a]"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="text-xs font-bold text-[#1e1b4b] flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-[#2563eb]" />
                  <span>Meta Ads Account Setup</span>
                </div>
                <div className="space-y-2">
                  <input
                    type="text"
                    value={metaAccountId}
                    onChange={(e) => setMetaAccountId(e.target.value)}
                    placeholder="Meta Ad Account ID (act_...)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0f172a]"
                  />
                  <textarea
                    rows={3}
                    value={metaToken}
                    onChange={(e) => setMetaToken(e.target.value)}
                    placeholder="Meta System User Access Token (optional if global system token already manages this ad account)"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0f172a]"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-bold shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving Credentials...' : 'Save & Connect Workspace Accounts'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
