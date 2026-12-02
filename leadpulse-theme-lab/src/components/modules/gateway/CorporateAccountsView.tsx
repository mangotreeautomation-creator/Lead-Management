'use client';

import React, { useEffect, useState } from 'react';
import { themeLabApi } from '../../../lib/api';
import { Building2, CreditCard, ShieldCheck, CheckCircle2, Globe, Key, Landmark } from 'lucide-react';

export const CorporateAccountsView: React.FC = () => {
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    themeLabApi.getJourneyAnalytics({ excludeTests: true }).then(setAnalytics).catch(() => null);
  }, []);

  const kpis = analytics?.kpis || {};

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#e2e8f0] p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#f1f5f9]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#ede9fe] text-[#7c3aed] flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#0f172a]">
                GlobalInch Technologies · VastuWheel
              </h3>
              <p className="text-xs font-semibold text-[#334155]">
                Single-Entity Internal Production Workspace (Multi-company SaaS mode disabled)
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" /> Connected &amp; Active
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase text-[#334155] flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[#7c3aed]" />
              <span>Razorpay Live Gateway</span>
            </div>
            <div className="text-sm font-semibold text-[#0f172a]">RZP_GLOBALINCH</div>
            <div className="text-xs tabular-nums text-emerald-700 font-bold">
              Nov Gross: ₹{Math.round(kpis.grossRevenueInr || 0).toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-[#334155]">
              Net Settlement: ₹{Math.round(kpis.netRevenueInr || 0).toLocaleString('en-IN')}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase text-[#334155] flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#2563eb]" />
              <span>Meta Graph Ad Account</span>
            </div>
            <div className="text-sm font-semibold tabular-nums text-[#0f172a]">act_845822215217013</div>
            <div className="text-xs tabular-nums text-[#2563eb] font-bold">
              Nov Spend: ₹{Math.round(kpis.metaSpendInr || 0).toLocaleString('en-IN')}
            </div>
            <div className="text-[11px] text-[#334155]">
              Blended ROAS: {kpis.blendedRoas || 0}x
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#f8fafc] border border-[#e2e8f0] space-y-1.5">
            <div className="text-[11px] font-semibold uppercase text-[#334155] flex items-center gap-1.5">
              <Landmark className="w-3.5 h-3.5 text-[#7c3aed]" />
              <span>PostgreSQL Analytics Store</span>
            </div>
            <div className="text-sm font-semibold tabular-nums text-[#0f172a]">lead_management_dev</div>
            <div className="text-xs font-semibold text-[#334155]">
              {kpis.totalJourneys || 0} Correlated Customer Journeys
            </div>
            <div className="text-[11px] text-[#334155]">Sync Engine: Healthy</div>
          </div>
        </div>
      </div>
    </div>
  );
};
