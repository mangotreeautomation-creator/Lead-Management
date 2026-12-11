'use client';

import React, { useState } from 'react';
import { Layers, Sparkles, RefreshCw, CheckCircle2, ArrowUpRight } from 'lucide-react';
import { JourneySummary } from '../../lib/types';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface CheckoutConversionFunnelCardProps {
  summary: JourneySummary;
  analyticsKpis?: any;
  onSelectStage?: (stageKey: string) => void;
}

export const CheckoutConversionFunnelCard: React.FC<CheckoutConversionFunnelCardProps> = ({
  summary,
  analyticsKpis,
  onSelectStage,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [mode, setMode] = useState<'customers' | 'revenue'>('customers');

  const total = Math.max(0, Number(summary.totalJourneys || 0));
  const captured = Math.max(0, Number(summary.capturedJourneys || 0));
  const recovered = Math.max(0, Number(summary.recoveredJourneys || 0));
  const directPaid = Math.max(0, captured - recovered);
  const upgraded = Math.max(0, Number(summary.upgradedJourneys || 0));

  const grossRev = Number(summary.grossRevenueInr || 0);
  const recoveredRev = Number(analyticsKpis?.recoveredRevenueInr || recovered * 1499);
  const upgradeRev = Number(analyticsKpis?.upgradeRevenueInr || upgraded * 1799);
  const directRev = Math.max(0, grossRev - recoveredRev);
  const potentialTotalRev = grossRev + Number(summary.failedOnlyJourneys || 0) * 1499;

  const safeTotal = Math.max(1, total);
  const safeRevBase = Math.max(1, potentialTotalRev || grossRev || 1);

  const stages = [
    {
      key: 'ALL',
      label: 'Checkouts Started',
      count: total,
      revenue: potentialTotalRev,
      pct: 100,
      revPct: 100,
      gradient: 'from-[#4f46e5] via-[#6366f1] to-[#818cf8]',
      glow: 'shadow-indigo-500/20',
      badgeBg: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
      note: `${summary.failedOnlyJourneys} failed only · ₹${(summary.failedOnlyJourneys * 1499).toLocaleString('en-IN')} pool`,
    },
    {
      key: 'CAPTURED',
      label: 'Final Paid Buyers',
      count: captured,
      revenue: grossRev,
      pct: Number(((captured / safeTotal) * 100).toFixed(1)),
      revPct: Number(((grossRev / safeRevBase) * 100).toFixed(1)),
      gradient: 'from-[#059669] via-[#10b981] to-[#34d399]',
      glow: 'shadow-emerald-500/25',
      badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200/70',
      note: `Net ₹${Math.round(summary.netRevenueInr || 0).toLocaleString('en-IN')} after fee & GST`,
    },
    {
      key: 'DIRECT',
      label: 'First-Attempt Paid',
      count: directPaid,
      revenue: directRev,
      pct: Number(((directPaid / safeTotal) * 100).toFixed(1)),
      revPct: Number(((directRev / safeRevBase) * 100).toFixed(1)),
      gradient: 'from-[#0284c7] via-[#0ea5e9] to-[#38bdf8]',
      glow: 'shadow-sky-500/20',
      badgeBg: 'bg-sky-50 text-sky-700 border-sky-200/70',
      note: 'Zero checkout friction on 1st attempt',
    },
    {
      key: 'RECOVERED',
      label: 'Self-Recovered',
      count: recovered,
      revenue: recoveredRev,
      pct: Number(((recovered / safeTotal) * 100).toFixed(1)),
      revPct: Number(((recoveredRev / safeRevBase) * 100).toFixed(1)),
      gradient: 'from-[#d97706] via-[#f59e0b] to-[#fbbf24]',
      glow: 'shadow-amber-500/20',
      badgeBg: 'bg-amber-50 text-amber-700 border-amber-200/70',
      note: `+₹${Math.round(recoveredRev).toLocaleString('en-IN')} rescued after failed retry`,
    },
    {
      key: 'UPGRADED',
      label: 'Post-Purchase Upgrades',
      count: upgraded,
      revenue: upgradeRev,
      pct: Number(((upgraded / safeTotal) * 100).toFixed(1)),
      revPct: Number(((upgradeRev / safeRevBase) * 100).toFixed(1)),
      gradient: 'from-[#6d28d9] via-[#7c3aed] to-[#a78bfa]',
      glow: 'shadow-purple-500/25',
      badgeBg: 'bg-violet-50 text-violet-700 border-violet-200/70',
      note: `${captured > 0 ? ((upgraded / captured) * 100).toFixed(1) : '0.0'}% attach rate (+₹${Math.round(upgradeRev).toLocaleString('en-IN')})`,
    },
  ];

  const activeStage = hoveredIdx !== null ? stages[hoveredIdx] : stages[1];

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 flex flex-col justify-between h-full">
      {/* Header + Single-Line Subtitle & Mode Switch */}
      <div className="pb-2 space-y-1">
        <h3 className="text-[16.5px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2 whitespace-nowrap">
          <Layers className="w-4 h-4 text-[#7c3aed] shrink-0" />
          <span>Checkout Conversion Funnel</span>
        </h3>

        <div className="flex items-center justify-between gap-2">
          <p className="text-[12px] font-medium text-[#334155] truncate">
            Paid, Recovery &amp; Upgrade Lift
          </p>

          <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setMode('customers')}
              className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold transition-all ${
                mode === 'customers'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Users
            </button>
            <button
              type="button"
              onClick={() => setMode('revenue')}
              className={`px-2 py-0.5 rounded-md text-[10.5px] font-semibold transition-all ${
                mode === 'revenue'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Value ₹
            </button>
          </div>
        </div>
      </div>

      {/* Dimensional Funnel Bars */}
      <div className="space-y-2.5 my-0.5 flex-1 flex flex-col justify-center">
        {stages.map((st, idx) => {
          const widthPct = mode === 'customers' ? st.pct : st.revPct;
          const isDimmed = hoveredIdx !== null && hoveredIdx !== idx;
          const isHovered = hoveredIdx === idx;

          return (
            <div
              key={st.key}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectStage?.(st.key)}
              title={`Click to analyze & export ${st.label} cohort (${st.count})`}
              className={`cursor-pointer rounded-xl px-1.5 py-0.5 -mx-1.5 transition-all duration-200 ${
                isHovered ? 'bg-violet-50/70' : ''
              } ${isDimmed ? 'opacity-55' : 'opacity-100'}`}
            >
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-[#1e1b4b] flex items-center gap-1.5 truncate pr-2">
                  <span>{st.label}</span>
                  {isHovered && <ArrowUpRight className="w-3.5 h-3.5 text-[#7c3aed]" />}
                </span>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="font-bold text-[#1e1b4b]">
                    {mode === 'customers' ? (
                      <AnimatedNumber value={st.count} />
                    ) : (
                      <AnimatedNumber prefix="₹" value={Math.round(st.revenue)} />
                    )}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${st.badgeBg}`}
                  >
                    <AnimatedNumber value={widthPct} decimals={1} suffix="%" />
                  </span>
                </div>
              </div>

              {/* 3D Dimensional Pill Track */}
              <div className="h-3.5 w-full rounded-full bg-slate-100/90 p-0.5 overflow-hidden border border-slate-200/60">
                <div
                  key={`${mode}-${st.key}-${Math.round(widthPct)}`}
                  className={`h-full rounded-full bg-gradient-to-r ${st.gradient} shadow-sm ${st.glow} animate-bar-fill-x`}
                  style={{
                    width: `${Math.max(5, Math.min(100, widthPct))}%`,
                    animationDelay: `${idx * 75}ms`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Highlighted Stage Insight Footer */}
      <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-[#1e1b4b] truncate">
          {activeStage.key === 'UPGRADED' ? (
            <Sparkles className="w-3.5 h-3.5 text-[#7c3aed] shrink-0" />
          ) : activeStage.key === 'RECOVERED' ? (
            <RefreshCw className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          )}
          <span className="truncate text-[#334155]">{activeStage.note}</span>
        </div>
        <span className="text-[11px] font-bold text-[#7c3aed] shrink-0 tabular-nums">
          {captured > 0 ? `${((captured / safeTotal) * 100).toFixed(1)}% Paid` : '0%'}
        </span>
      </div>
    </div>
  );
};
