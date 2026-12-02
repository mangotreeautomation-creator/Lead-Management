'use client';

import React, { useState, useMemo } from 'react';
import { Smartphone, Film } from 'lucide-react';

export interface MetaPlacementItem {
  placement: string;
  journeys: number;
  captured: number;
  failed_only: number;
  revenue: number;
}

interface MetaPlacementVideoGridProps {
  placements: MetaPlacementItem[];
  campaigns: any[];
  videoPlays: number;
  videoP25: number;
  videoP50: number;
  videoP75: number;
  videoP100: number;
  videoThruplays: number;
  onSelectCampaignTier?: (tier: 'ALL' | 'WINNERS' | 'WATCH' | 'BLEEDERS') => void;
}

function formatPlacementShort(raw: string): string {
  const map: Record<string, string> = {
    Facebook_Mobile_Reels: 'FB Reels',
    Instagram_Reels: 'IG Reels',
    Instagram_Feed: 'IG Feed',
    Facebook_Mobile_Feed: 'FB Feed',
    Instagram_Stories: 'IG Stories',
    Facebook_Stories: 'FB Stories',
    Facebook_Instream_Video: 'FB Stream',
    an: 'Aud Net',
  };
  return map[raw] || raw.replace(/_/g, ' ').slice(0, 12);
}

export const MetaPlacementVideoGrid: React.FC<MetaPlacementVideoGridProps> = ({
  placements,
  campaigns,
  videoPlays,
  videoP25,
  videoP50,
  videoP75,
  videoP100,
  videoThruplays,
  onSelectCampaignTier,
}) => {
  const [placeMetric, setPlaceMetric] = useState<'revenue' | 'conv'>('revenue');
  const [hoveredPlace, setHoveredPlace] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'video' | 'tiers'>('video');

  const { rankedPlacements, directSummary } = useMemo(() => {
    const clean: MetaPlacementItem[] = [];
    let unattributedRev = 0;
    let unattributedPaid = 0;
    for (const p of placements || []) {
      const name = p.placement || '';
      if (!name || name === 'Unknown' || name.includes('{{')) {
        unattributedRev += Number(p.revenue || 0);
        unattributedPaid += Number(p.captured || 0);
      } else {
        clean.push(p);
      }
    }
    return {
      rankedPlacements: clean.slice(0, 6),
      directSummary: { rev: unattributedRev, paid: unattributedPaid },
    };
  }, [placements]);

  const maxPlaceVal = Math.max(
    1,
    ...rankedPlacements.map((p) =>
      placeMetric === 'revenue'
        ? Number(p.revenue || 0)
        : p.journeys > 0
          ? (p.captured / p.journeys) * 100
          : 0,
    ),
  );

  const activePlaceObj = rankedPlacements.find((p) => p.placement === hoveredPlace) || rankedPlacements[0];

  const safePlays = Math.max(1, videoPlays);
  const safeP25 = Math.max(1, videoP25);
  const videoSteps = [
    {
      id: 'plays',
      label: 'Video Plays (3s+ / Auto)',
      count: videoPlays,
      pct: '100%',
      widthPct: 100,
      bar: 'from-[#6d28d9] to-[#8b5cf6]',
    },
    {
      id: 'thru',
      label: 'ThruPlay Watch (15s / Complete)',
      count: videoThruplays,
      pct: `${((videoThruplays / safePlays) * 100).toFixed(1)}% Hook`,
      widthPct: Math.max(12, Math.min(82, (videoThruplays / safePlays) * 350)),
      bar: 'from-[#2563eb] to-[#38bdf8]',
    },
    {
      id: 'p25',
      label: '25% Video Watched',
      count: videoP25,
      pct: `${((videoP25 / safePlays) * 100).toFixed(1)}%`,
      widthPct: Math.max(11, Math.min(78, (videoP25 / safePlays) * 350)),
      bar: 'from-[#0891b2] to-[#22d3ee]',
    },
    {
      id: 'p50',
      label: '50% Video Watched',
      count: videoP50,
      pct: `${((videoP50 / safeP25) * 100).toFixed(1)}% Hold`,
      widthPct: Math.max(9, (videoP50 / safeP25) * 68),
      bar: 'from-[#059669] to-[#10b981]',
    },
    {
      id: 'p100',
      label: '100% Full Completion',
      count: videoP100,
      pct: `${((videoP100 / safeP25) * 100).toFixed(1)}% Finish`,
      widthPct: Math.max(6, (videoP100 / safeP25) * 68),
      bar: 'from-[#d97706] to-[#f59e0b]',
    },
  ];

  const tiers = useMemo(() => {
    const active = (campaigns || []).filter((c) => Number(c.spend || 0) > 0);
    const winners = active.filter((c) => Number(c.roas || 0) >= 1.0);
    const watch = active.filter((c) => Number(c.roas || 0) >= 0.7 && Number(c.roas || 0) < 1.0);
    const bleeders = active.filter((c) => Number(c.roas || 0) < 0.7);
    const summarize = (list: any[]) => ({
      count: list.length,
      spend: list.reduce((s, c) => s + Number(c.spend || 0), 0),
      revenue: list.reduce((s, c) => s + Number(c.revenue || 0), 0),
      buyers: list.reduce((s, c) => s + Number(c.captured || 0), 0),
    });
    return [
      { id: 'WINNERS' as const, label: 'Profitable Scaling (≥ 1.00x ROAS)', tone: 'emerald', ...summarize(winners) },
      { id: 'WATCH' as const, label: 'Near Break-Even (0.70x – 0.99x)', tone: 'amber', ...summarize(watch) },
      { id: 'BLEEDERS' as const, label: 'Optimization / Bleeders (< 0.70x)', tone: 'rose', ...summarize(bleeders) },
    ];
  }, [campaigns]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* LEFT CARD: Placement Intelligence */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 pb-2">
          <div>
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#7c3aed]" />
              <span>Placement Intelligence (Reels &amp; Feed)</span>
            </h3>
            <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
              Live FB &amp; IG placement breakdown from Meta UTM attribution
            </p>
          </div>

          <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setPlaceMetric('revenue')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                placeMetric === 'revenue'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Revenue
            </button>
            <button
              type="button"
              onClick={() => setPlaceMetric('conv')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                placeMetric === 'conv'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Conv %
            </button>
          </div>
        </div>

        {/* Active Placement Strip */}
        {activePlaceObj && (
          <div className="mb-3 px-3 py-2 rounded-xl bg-[#f8fafc] border border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
            <span className="font-bold text-[#1e1b4b]">
              {activePlaceObj.placement.replace(/_/g, ' ')}
            </span>
            <span className="font-semibold text-[#334155]">
              {activePlaceObj.captured}/{activePlaceObj.journeys} Paid (
              {activePlaceObj.journeys > 0
                ? ((activePlaceObj.captured / activePlaceObj.journeys) * 100).toFixed(1)
                : '0.0'}
              %) ·{' '}
              <span className="text-emerald-700 font-bold">
                ₹{Math.round(activePlaceObj.revenue).toLocaleString('en-IN')}
              </span>
            </span>
          </div>
        )}

        {/* Gradient Column Bars */}
        <div className="h-[196px] flex items-end justify-between gap-3 px-2 pt-6 pb-2">
          {rankedPlacements.map((p, idx) => {
            const convPct = p.journeys > 0 ? (p.captured / p.journeys) * 100 : 0;
            const rawVal = placeMetric === 'revenue' ? Number(p.revenue || 0) : convPct;
            const heightPct = Math.max(14, Math.round((rawVal / maxPlaceVal) * 100));
            const isLeader = idx === 0;
            const isHovered = hoveredPlace === p.placement;

            return (
              <div
                key={p.placement}
                onMouseEnter={() => setHoveredPlace(p.placement)}
                className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
              >
                <span
                  className={`mb-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                    convPct >= 80
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-violet-50 text-[#6d28d9]'
                  }`}
                >
                  {placeMetric === 'revenue'
                    ? `₹${(Number(p.revenue || 0) / 1000).toFixed(1)}k`
                    : `${convPct.toFixed(0)}%`}
                </span>
                <div className="w-full max-w-[44px] h-[126px] flex items-end justify-center">
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      isLeader
                        ? 'bg-gradient-to-b from-[#6d28d9] via-[#7c3aed] to-[#a78bfa]'
                        : convPct >= 80
                          ? 'bg-gradient-to-b from-[#059669] to-[#6ee7b7]'
                          : 'bg-gradient-to-b from-[#2563eb] to-[#93c5fd]'
                    } ${isHovered ? 'brightness-110 scale-[1.03]' : ''}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="mt-2 text-[11px] font-bold text-[#1e1b4b] truncate max-w-full">
                  {formatPlacementShort(p.placement)}
                </span>
              </div>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-medium text-[#475569] tabular-nums">
          <span>Top Volume: {rankedPlacements[0]?.placement.replace(/_/g, ' ') || '—'}</span>
          <span>
            Direct / Unmapped UTMs: {directSummary.paid} Paid (₹{Math.round(directSummary.rev).toLocaleString('en-IN')})
          </span>
        </div>
      </div>

      {/* RIGHT CARD: Video Creative Hook & Campaign Health */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 pb-2">
          <div>
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
              <Film className="w-4 h-4 text-[#7c3aed]" />
              <span>
                {rightTab === 'video' ? 'Video Creative Hook & Retention' : 'Campaign ROAS Health Tiers'}
              </span>
            </h3>
            <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
              {rightTab === 'video'
                ? 'Aggregated Meta video plays → 25% → 50% → ThruPlay completion'
                : 'Spend allocation grouped by verified ROAS tier (Click tier to filter)'}
            </p>
          </div>

          <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setRightTab('video')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                rightTab === 'video'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Video Funnel
            </button>
            <button
              type="button"
              onClick={() => setRightTab('tiers')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                rightTab === 'tiers'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              ROAS Tiers
            </button>
          </div>
        </div>

        {rightTab === 'video' ? (
          <div className="space-y-3 py-2 flex-1 flex flex-col justify-center">
            {videoSteps.map((st) => (
              <div key={st.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="font-semibold text-[#1e1b4b]">{st.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#0f172a]">
                      {st.count.toLocaleString('en-IN')}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-[#f1f5f9] text-[#334155] text-[10.5px] font-bold">
                      {st.pct}
                    </span>
                  </div>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${st.bar}`}
                    style={{ width: `${st.widthPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3 py-2 flex-1 flex flex-col justify-center">
            {tiers.map((t) => {
              const tierRoas = t.spend > 0 ? t.revenue / t.spend : 0;
              const palette =
                t.tone === 'emerald'
                  ? 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-800'
                  : t.tone === 'amber'
                    ? 'border-amber-200 bg-amber-50/50 hover:bg-amber-50 text-amber-800'
                    : 'border-rose-200 bg-rose-50/50 hover:bg-rose-50 text-rose-800';
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectCampaignTier?.(t.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${palette}`}
                >
                  <div>
                    <div className="text-xs font-bold">{t.label}</div>
                    <div className="text-[11px] font-medium text-[#334155] mt-0.5 tabular-nums">
                      {t.count} Campaigns · {t.buyers} Verified Paid Buyers
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-bold text-[#0f172a]">
                      ₹{Math.round(t.revenue).toLocaleString('en-IN')}{' '}
                      <span className="text-[#475569] font-medium">
                        / ₹{Math.round(t.spend).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="text-[11px] font-bold">{tierRoas.toFixed(2)}x Segment ROAS</div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#334155] tabular-nums">
          <span>25% → 50% Hold: {((videoP50 / safeP25) * 100).toFixed(1)}%</span>
          <span>ThruPlay Rate: {((videoThruplays / safePlays) * 100).toFixed(2)}%</span>
        </div>
      </div>
    </div>
  );
};
