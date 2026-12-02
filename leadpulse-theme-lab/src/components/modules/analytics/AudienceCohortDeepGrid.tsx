'use client';

import React, { useState } from 'react';
import { Users, Compass } from 'lucide-react';

interface AudienceCohortDeepGridProps {
  cohorts: any[];
  directions: any[];
  attributionMix: any[];
}

export const AudienceCohortDeepGrid: React.FC<AudienceCohortDeepGridProps> = ({
  cohorts,
  directions,
  attributionMix,
}) => {
  const [rightMode, setRightMode] = useState<'directions' | 'attribution'>('directions');

  const safeDirs = (directions || []).slice(0, 8);
  const maxDirRev = Math.max(1, ...safeDirs.map((d) => Number(d.revenue || 0)));

  const totalAttrRev = Math.max(
    1,
    (attributionMix || []).reduce((s, a) => s + Number(a.revenue || 0), 0),
  );

  const labelMap: Record<string, { label: string; tone: string }> = {
    DIRECT_META_MATCH: { label: 'Direct Meta Ad / Adset UTM Match', tone: 'bg-emerald-500' },
    INHERITED_JOURNEY_MATCH: { label: 'Inherited Repeat Customer Meta Match', tone: 'bg-[#7c3aed]' },
    NO_UTM: { label: 'Direct / WhatsApp / No UTM Parameter', tone: 'bg-slate-500' },
    MACRO_UNEXPANDED: { label: 'Unexpanded {{campaign.name}} Macro', tone: 'bg-amber-500' },
    LEGACY_CAMPAIGN: { label: 'Pre-November Legacy Meta Campaign', tone: 'bg-blue-500' },
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* LEFT (7 cols): Multi-Dimensional Buyer Persona Matrix (Language × Property) */}
      <div className="lg:col-span-7 bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 pb-3">
          <div>
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
              <Users className="w-4 h-4 text-[#7c3aed]" />
              <span>Buyer Persona &amp; Upsell Yield (Language × Property)</span>
            </h3>
            <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
              Compare conversion rate, AOV, and upgrade attach rate across audience segments
            </p>
          </div>
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3">Funnel Language × Property</th>
                <th className="py-2.5 px-3 text-right">Paid / Leads</th>
                <th className="py-2.5 px-3 text-right">Conv %</th>
                <th className="py-2.5 px-3 text-right">Upgrade %</th>
                <th className="py-2.5 px-3 text-right">AOV</th>
                <th className="py-2.5 px-3 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {(cohorts || []).slice(0, 8).map((c, idx) => {
                const j = Number(c.journeys || 0);
                const cap = Number(c.captured || 0);
                const upg = Number(c.upgraded || 0);
                const rev = Number(c.revenue || 0);
                const conv = j > 0 ? (cap / j) * 100 : 0;
                const upgRate = cap > 0 ? (upg / cap) * 100 : 0;
                const aov = cap > 0 ? Math.round(rev / cap) : 0;

                return (
                  <tr key={`${c.language}-${c.property_type}-${idx}`} className="hover:bg-[#f5f3ff]/40">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[#1e1b4b]">{c.language}</div>
                      <div className="text-[11px] text-[#475569]">{c.property_type}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#334155]">
                      <span className="text-emerald-700 font-bold">{cap}</span> / {j}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-bold ${
                          conv >= 90
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-violet-50 text-[#6d28d9]'
                        }`}
                      >
                        {conv.toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-bold ${
                          upgRate >= 10
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-slate-100 text-[#334155]'
                        }`}
                      >
                        {upgRate.toFixed(1)}% ({upg})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#0f172a]">
                      ₹{aov.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-emerald-700">
                      ₹{Math.round(rev).toLocaleString('en-IN')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* RIGHT (5 cols): Entrance Direction Yield vs Attribution Audit */}
      <div className="lg:col-span-5 bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 pb-3">
          <div>
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#7c3aed]" />
              <span>
                {rightMode === 'directions' ? 'Vastu Entrance Segments' : 'UTM Attribution Coverage'}
              </span>
            </h3>
            <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
              {rightMode === 'directions'
                ? 'Top entrance directions by paid conversion & revenue'
                : 'Revenue tracked cleanly vs unmapped / broken macros'}
            </p>
          </div>

          <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setRightMode('directions')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                rightMode === 'directions'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Directions
            </button>
            <button
              type="button"
              onClick={() => setRightMode('attribution')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                rightMode === 'attribution'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              UTM Audit
            </button>
          </div>
        </div>

        {rightMode === 'directions' ? (
          <div className="space-y-3 flex-1 flex flex-col justify-center">
            {safeDirs.map((d) => {
              const rev = Number(d.revenue || 0);
              const cap = Number(d.captured || 0);
              const j = Number(d.journeys || 0);
              const conv = j > 0 ? ((cap / j) * 100).toFixed(0) : '0';
              const wPct = Math.max(8, Math.round((rev / maxDirRev) * 100));
              return (
                <div key={d.direction} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1e1b4b] truncate">{d.direction}</span>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-[#475569] font-medium">
                        {cap}/{j} ({conv}%)
                      </span>
                      <span className="font-bold text-[#0f172a]">
                        ₹{Math.round(rev).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#6d28d9] to-[#a78bfa]"
                      style={{ width: `${wPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3.5 flex-1 flex flex-col justify-center">
            {(attributionMix || []).map((a) => {
              const rev = Number(a.revenue || 0);
              const share = (rev / totalAttrRev) * 100;
              const info = labelMap[a.status] || { label: a.status, tone: 'bg-slate-400' };
              return (
                <div key={a.status} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1e1b4b] truncate">{info.label}</span>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-bold text-[#0f172a]">
                        ₹{Math.round(rev).toLocaleString('en-IN')}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-[#334155] text-[10.5px] font-bold">
                        {share.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${info.tone}`}
                      style={{ width: `${Math.max(5, share)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
