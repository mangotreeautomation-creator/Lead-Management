'use client';

import React, { useState } from 'react';
import { Filter } from 'lucide-react';

interface MetaAdFunnelCardProps {
  spend: number;
  impressions: number;
  clicks: number;
  linkClicks: number;
  landingPageViews: number;
  addToCarts: number;
  pixelPurchases: number;
  verifiedBuyers: number;
}

export const MetaAdFunnelCard: React.FC<MetaAdFunnelCardProps> = ({
  spend,
  impressions,
  clicks,
  linkClicks,
  landingPageViews,
  addToCarts,
  pixelPurchases,
  verifiedBuyers,
}) => {
  const [metricView, setMetricView] = useState<'volume' | 'cost'>('volume');

  const safeImp = Math.max(1, impressions);
  const safeClicks = Math.max(1, linkClicks || clicks);
  const safeLpv = Math.max(1, landingPageViews || safeClicks);
  const safeAtc = Math.max(1, addToCarts);

  const stages = [
    {
      id: 'imp',
      label: 'Meta Impressions',
      count: impressions,
      pctLabel: '100% Top',
      costLabel: impressions > 0 ? `₹${Math.round((spend / impressions) * 1000)} CPM` : '—',
      widthPct: 100,
      gradient: 'from-[#6d28d9] to-[#8b5cf6]',
      pillClass: 'bg-violet-50 text-[#6d28d9]',
    },
    {
      id: 'clicks',
      label: 'Link Clicks (Outbound)',
      count: linkClicks || clicks,
      pctLabel: `${((safeClicks / safeImp) * 100).toFixed(2)}% CTR`,
      costLabel: safeClicks > 0 ? `₹${(spend / safeClicks).toFixed(1)} / Click` : '—',
      widthPct: Math.max(18, Math.min(82, ((linkClicks || clicks) / safeImp) * 3500)),
      gradient: 'from-[#2563eb] to-[#38bdf8]',
      pillClass: 'bg-blue-50 text-blue-700',
    },
    {
      id: 'lpv',
      label: 'Landing Page Views',
      count: landingPageViews,
      pctLabel: `${((landingPageViews / safeClicks) * 100).toFixed(1)}% LPV`,
      costLabel: landingPageViews > 0 ? `₹${(spend / landingPageViews).toFixed(1)} / LPV` : '—',
      widthPct: Math.max(16, Math.min(72, (landingPageViews / safeClicks) * 72)),
      gradient: 'from-[#0891b2] to-[#22d3ee]',
      pillClass: 'bg-cyan-50 text-cyan-800',
    },
    {
      id: 'atc',
      label: 'Add-to-Cart / Checkout',
      count: addToCarts,
      pctLabel: `${((addToCarts / safeLpv) * 100).toFixed(1)}% ATC`,
      costLabel: addToCarts > 0 ? `₹${Math.round(spend / addToCarts)} / ATC` : '—',
      widthPct: Math.max(12, Math.min(54, (addToCarts / safeLpv) * 240)),
      gradient: 'from-[#d97706] to-[#f59e0b]',
      pillClass: 'bg-amber-50 text-amber-800',
    },
    {
      id: 'paid',
      label: `Verified Meta Buyers (Pixel ${pixelPurchases})`,
      count: verifiedBuyers,
      pctLabel: `${((verifiedBuyers / safeAtc) * 100).toFixed(1)}% Buy`,
      costLabel: verifiedBuyers > 0 ? `₹${Math.round(spend / verifiedBuyers).toLocaleString('en-IN')} CPA` : '—',
      widthPct: Math.max(10, Math.min(40, (verifiedBuyers / safeAtc) * 240)),
      gradient: 'from-[#059669] to-[#10b981]',
      pillClass: 'bg-emerald-50 text-emerald-700',
    },
  ];

  return (
    <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 p-6 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2 pb-2">
        <div className="min-w-0">
          <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2 whitespace-nowrap">
            <Filter className="w-4 h-4 text-[#7c3aed] shrink-0" />
            <span>Meta Ad Funnel</span>
          </h3>
          <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
            Impression → Click → LPV → Cart → Verified Buy
          </p>
        </div>

        <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setMetricView('volume')}
            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
              metricView === 'volume'
                ? 'bg-[#7c3aed] text-white shadow-xs'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Volume
          </button>
          <button
            type="button"
            onClick={() => setMetricView('cost')}
            className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
              metricView === 'cost'
                ? 'bg-[#7c3aed] text-white shadow-xs'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Unit ₹
          </button>
        </div>
      </div>

      <div className="space-y-3.5 py-2 flex-1 flex flex-col justify-center">
        {stages.map((s) => (
          <div key={s.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1e1b4b] truncate">{s.label}</span>
              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                <span className="font-bold text-[#0f172a]">
                  {metricView === 'volume' ? s.count.toLocaleString('en-IN') : s.costLabel}
                </span>
                <span className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-bold ${s.pillClass}`}>
                  {s.pctLabel}
                </span>
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${s.gradient} transition-all duration-300`}
                style={{ width: `${s.widthPct}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11.5px] font-semibold text-[#334155] tabular-nums">
        <span>Meta Pixel Reported: {pixelPurchases} Orders</span>
        <span className="text-emerald-700 font-bold">
          Gateway Verified: {verifiedBuyers} Paid
        </span>
      </div>
    </div>
  );
};
