'use client';

import React, { useState } from 'react';
import { Globe, ArrowRight } from 'lucide-react';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface FunnelItem {
  funnel: string;
  journeys: number;
  captured: number;
  failed_only: number;
  upgraded: number;
  revenue: number;
}

interface LandingFunnelEfficiencyCardProps {
  funnels: FunnelItem[];
  onNavigateFunnels?: () => void;
}

export const LandingFunnelEfficiencyCard: React.FC<LandingFunnelEfficiencyCardProps> = ({
  funnels,
  onNavigateFunnels,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [metricMode, setMetricMode] = useState<'revenue' | 'conversion'>('revenue');
  const top5 = (funnels || []).slice(0, 5);

  const maxRev = Math.max(1, ...top5.map((f) => Number(f.revenue || 0)));

  return (
    <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-shadow duration-200 p-6 flex flex-col justify-between lg:h-[520px]">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 pb-2">
        <div>
          <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#7c3aed]" />
            <span>Landing Funnel Efficiency</span>
          </h3>
          <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
            Revenue &amp; conversion rate across landing URLs
          </p>
        </div>

        <button
          type="button"
          onClick={onNavigateFunnels}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#7c3aed] hover:text-[#5b21b6] shrink-0"
        >
          <span>Funnels</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Mode Switcher */}
      <div className="flex items-center justify-between gap-2 pt-1 pb-2">
        <div className="flex items-center gap-3 text-xs font-semibold text-[#334155]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            High Conv (≥80%)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" />
            Volume Leader
          </span>
        </div>

        <div className="flex items-center gap-1 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setMetricMode('revenue')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
              metricMode === 'revenue'
                ? 'bg-[#7c3aed] text-white shadow-sm'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Revenue
          </button>
          <button
            type="button"
            onClick={() => setMetricMode('conversion')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
              metricMode === 'conversion'
                ? 'bg-[#7c3aed] text-white shadow-sm'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Conv %
          </button>
        </div>
      </div>

      {/* Rounded Gradient Funnel Columns */}
      <div className="flex-1 min-h-[260px] flex items-end justify-between gap-3 px-2 pt-4 relative">
        {top5.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center text-xs font-medium text-[#475569]">
            Loading landing funnel bars...
          </div>
        ) : (
          top5.map((f, idx) => {
            const conv = f.journeys > 0 ? Number(((f.captured / f.journeys) * 100).toFixed(1)) : 0;
            const revPct = Math.max(14, Math.round((Number(f.revenue || 0) / maxRev) * 100));
            const convPct = Math.max(14, Math.round(conv));
            const barHeight = metricMode === 'revenue' ? revPct : convPct;
            const isHovered = hoveredIdx === idx;
            const isHighConv = conv >= 80;
            const alignRightOfBar = idx <= 2;

            return (
              <div
                key={f.funnel}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer min-w-0 relative"
              >
                {/* Top Pill: Conversion % (Always stays 100% uncovered) */}
                <span
                  className={`mb-2 px-2 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums border transition-transform duration-150 ${
                    isHovered ? 'scale-105 ring-2 ring-violet-200' : ''
                  } ${
                    isHighConv
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-slate-100 text-[#334155] border-slate-200'
                  }`}
                >
                  <AnimatedNumber value={conv} decimals={1} suffix="%" />
                </span>

                {/* Single Sleek 3D Gradient Column */}
                <div className="w-full flex-1 flex items-end justify-center min-h-0 relative">
                  <div
                    key={`${metricMode}-${f.funnel}-${barHeight}`}
                    className={`w-full max-w-[46px] rounded-t-2xl shadow-lg group-hover:scale-y-[1.03] animate-bar-grow-y ${
                      idx === 0
                        ? 'bg-gradient-to-t from-[#6d28d9] via-[#7c3aed] to-[#c4b5fd] shadow-purple-500/25'
                        : isHighConv
                        ? 'bg-gradient-to-t from-[#059669] via-[#10b981] to-[#6ee7b7] shadow-emerald-500/20'
                        : 'bg-gradient-to-t from-[#475569] via-[#64748b] to-[#cbd5e1] shadow-slate-400/20'
                    }`}
                    style={{
                      height: `${barHeight}%`,
                      animationDelay: `${idx * 80}ms`,
                    }}
                  />

                  {/* Smart Side-Anchored Tooltip (Sits cleanly BELOW % pills & beside the bar) */}
                  {isHovered && (
                    <div
                      className={`absolute top-1 z-50 bg-[#0f172a]/95 backdrop-blur-md text-white text-[11px] px-3.5 py-2.5 rounded-xl shadow-[0_14px_34px_rgba(15,23,42,0.32)] pointer-events-none whitespace-nowrap border border-violet-400/30 min-w-[185px] animate-fade-scale ${
                        alignRightOfBar
                          ? 'left-[calc(50%+30px)]'
                          : 'right-[calc(50%+30px)]'
                      }`}
                    >
                      <div className="text-[11.5px] font-bold text-purple-200 mb-1 flex items-center justify-between gap-3">
                        <span>/{f.funnel}</span>
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white/10 text-slate-200">
                          {conv}%
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 tabular-nums">
                        <span className="text-slate-300">Revenue:</span>
                        <span className="font-bold text-emerald-300">
                          ₹{Math.round(f.revenue).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 tabular-nums">
                        <span className="text-slate-300">Paid / Total:</span>
                        <span className="font-bold">
                          {f.captured} / {f.journeys}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 tabular-nums text-[10.5px] text-slate-300 mt-1 pt-1 border-t border-slate-700/80">
                        <span>{f.upgraded} Upgrades</span>
                        <span>{f.failed_only} Failed</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* X-Axis Route Label */}
                <div className="mt-2.5 text-[11.5px] font-bold text-[#1e1b4b] text-center truncate w-full group-hover:text-[#7c3aed] transition-colors">
                  /{f.funnel}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
