'use client';

import React, { useState, useMemo } from 'react';
import { Activity } from 'lucide-react';

export interface MetaDailyPoint {
  date: string;
  spend: number;
  attributed_revenue?: number;
  revenue?: number;
  clicks?: number;
  impressions?: number;
  meta_buyers?: number;
  roas?: number;
}

interface MetaPerformanceTrendCardProps {
  dailySeries: MetaDailyPoint[];
}

function buildMonotonePath(pts: { x: number; y: number }[]): string {
  if (!pts.length) return '';
  if (pts.length === 1) return `M ${pts[0].x},${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

export const MetaPerformanceTrendCard: React.FC<MetaPerformanceTrendCardProps> = ({
  dailySeries,
}) => {
  const [mode, setMode] = useState<'revenue' | 'traffic'>('revenue');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(() => {
    return (dailySeries || [])
      .filter((d) => Number(d.spend || 0) > 0 || Number(d.attributed_revenue || 0) > 0 || Number(d.revenue || 0) > 0)
      .slice(-31);
  }, [dailySeries]);

  const W = 760;
  const H = 260;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const { maxY, ticksY, coords } = useMemo(() => {
    if (!points.length) {
      return { maxY: 1000, ticksY: [0, 250, 500, 750, 1000], coords: [] as any[] };
    }
    const rawMax = Math.max(
      10,
      ...points.map((d) =>
        mode === 'revenue'
          ? Math.max(Number(d.spend || 0), Number(d.attributed_revenue || 0), Number(d.revenue || 0))
          : Math.max(Number(d.clicks || 0), Number(d.meta_buyers || 0) * 20),
      ),
    );
    const stepBase = rawMax > 20000 ? 10000 : rawMax > 5000 ? 2500 : rawMax > 500 ? 200 : 100;
    const ceil = Math.ceil((rawMax * 1.1) / stepBase) * stepBase;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(ceil * t));

    const getX = (i: number) =>
      points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    const getY = (val: number) => padT + plotH - Math.min(1, Math.max(0, val / ceil)) * plotH;

    const mapped = points.map((d, idx) => {
      const spend = Number(d.spend || 0);
      const attrRev = Number(d.attributed_revenue || 0);
      const storeRev = Number(d.revenue || 0);
      const clicks = Number(d.clicks || 0);
      const imp = Number(d.impressions || 0);
      const buyers = Number(d.meta_buyers || 0);
      const ctr = imp > 0 ? (clicks / imp) * 100 : 0;

      return {
        raw: d,
        x: getX(idx),
        ySpend: getY(spend),
        yAttrRev: getY(attrRev),
        yStoreRev: getY(storeRev),
        yClicks: getY(clicks),
        yBuyersScaled: getY(buyers * 20),
        spend,
        attrRev,
        storeRev,
        clicks,
        imp,
        buyers,
        ctr,
        label: (() => {
          const dt = new Date(d.date);
          return Number.isNaN(dt.getTime())
            ? String(d.date).slice(0, 10)
            : dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
        })(),
      };
    });

    return { maxY: ceil, ticksY: ticks, coords: mapped };
  }, [points, mode, plotW, plotH]);

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const baselineY = padT + plotH;

  const spendPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.ySpend })));
  const attrPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yAttrRev })));
  const storePath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yStoreRev })));
  const clicksPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yClicks })));
  const buyersPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yBuyersScaled })));

  const areaPath =
    mode === 'revenue' && coords.length > 1
      ? `${attrPath} L ${coords[coords.length - 1].x.toFixed(1)},${baselineY} L ${coords[0].x.toFixed(1)},${baselineY} Z`
      : mode === 'traffic' && coords.length > 1
        ? `${clicksPath} L ${coords[coords.length - 1].x.toFixed(1)},${baselineY} L ${coords[0].x.toFixed(1)},${baselineY} Z`
        : '';

  const formatYAxis = (v: number) => {
    if (mode === 'revenue') {
      if (v === 0) return '₹0';
      return v >= 1000 ? `₹${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `₹${v}`;
    }
    return v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`;
  };

  return (
    <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 p-6 flex flex-col justify-between h-full">
      {/* Header & Mode Switch */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-2">
        <div>
          <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#7c3aed]" />
            <span>Meta Ad Spend vs Attributed Revenue</span>
          </h3>
          <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
            Daily Meta Delivery vs Razorpay Verified Returns · Hover points for day telemetry
          </p>
        </div>

        <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('revenue')}
            className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
              mode === 'revenue'
                ? 'bg-[#7c3aed] text-white shadow-xs'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Spend &amp; ROAS (₹)
          </button>
          <button
            type="button"
            onClick={() => setMode('traffic')}
            className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
              mode === 'traffic'
                ? 'bg-[#7c3aed] text-white shadow-xs'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Clicks &amp; Buyers
          </button>
        </div>
      </div>

      {/* Legend + Hover Top Strip (Non-occluding) */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 pb-2 min-h-[34px]">
        {mode === 'revenue' ? (
          <div className="flex flex-wrap items-center gap-4 text-[11.5px] font-semibold text-[#334155]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" />
              Meta Attributed Rev
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />
              Meta Ad Spend
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
              Total Store Rev
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 text-[11.5px] font-semibold text-[#334155]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2563eb]" />
              Meta Ad Clicks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
              Verified Meta Buyers (20x scale)
            </span>
          </div>
        )}

        {activePoint && (
          <div className="flex flex-wrap items-center gap-3 px-3 py-1 rounded-xl bg-[#f5f3ff] border border-violet-200/80 text-[11.5px] font-bold text-[#1e1b4b] tabular-nums shadow-xs animate-in fade-in duration-100">
            <span className="text-[#6d28d9]">{activePoint.label}</span>
            <span>Spend ₹{Math.round(activePoint.spend).toLocaleString('en-IN')}</span>
            <span className="text-[#7c3aed]">
              Attr Rev ₹{Math.round(activePoint.attrRev).toLocaleString('en-IN')}
            </span>
            <span className="text-emerald-700">
              Store ₹{Math.round(activePoint.storeRev).toLocaleString('en-IN')}
            </span>
            <span className="text-[#334155]">
              {activePoint.clicks} Clicks ({activePoint.ctr.toFixed(2)}% CTR) · {activePoint.buyers} Buyers
            </span>
          </div>
        )}
      </div>

      {/* SVG Stage */}
      <div className="relative w-full h-[270px]">
        {coords.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs font-medium text-[#475569]">
            No daily Meta telemetry in selected range.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="metaAttrFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#7c3aed" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#7c3aed" stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="metaClickFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2563eb" stopOpacity="0.20" />
                <stop offset="100%" stopColor="#2563eb" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Y Labels */}
            {ticksY.map((t, i) => {
              const y = padT + plotH - (t / maxY) * plotH;
              return (
                <g key={i}>
                  <line
                    x1={padL}
                    x2={W - padR}
                    y1={y}
                    y2={y}
                    stroke="#f1f5f9"
                    strokeWidth="1"
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    fill="#475569"
                    fontSize="10.5"
                    fontWeight="600"
                    className="tabular-nums"
                  >
                    {formatYAxis(t)}
                  </text>
                </g>
              );
            })}

            <g key={`${mode}-${coords.length}-${Math.round(maxY)}`} className="animate-chart-reveal-x">
              {/* Area Fill */}
              {areaPath && (
                <path
                  d={areaPath}
                  fill={mode === 'revenue' ? 'url(#metaAttrFill)' : 'url(#metaClickFill)'}
                />
              )}

              {/* Series Curves */}
              {mode === 'revenue' ? (
                <>
                  <path
                    d={storePath}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2"
                    strokeOpacity="0.85"
                  />
                  <path
                    d={spendPath}
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.2"
                    strokeDasharray="5 4"
                  />
                  <path
                    d={attrPath}
                    fill="none"
                    stroke="#7c3aed"
                    strokeWidth="2.8"
                  />
                </>
              ) : (
                <>
                  <path d={clicksPath} fill="none" stroke="#2563eb" strokeWidth="2.6" />
                  <path d={buyersPath} fill="none" stroke="#10b981" strokeWidth="2.4" />
                </>
              )}
            </g>

            {/* X-axis Labels (spaced cleanly) */}
            {coords.map((c, idx) => {
              const step = Math.max(1, Math.ceil(coords.length / 8));
              if (idx % step !== 0 && idx !== coords.length - 1) return null;
              return (
                <text
                  key={c.raw.date}
                  x={c.x}
                  y={H - 6}
                  textAnchor="middle"
                  fill="#475569"
                  fontSize="10.5"
                  fontWeight="600"
                >
                  {c.label}
                </text>
              );
            })}

            {/* Hover Guide & Dots */}
            {activePoint && (
              <g>
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={padT}
                  y2={baselineY}
                  stroke="#7c3aed"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {mode === 'revenue' ? (
                  <>
                    <circle cx={activePoint.x} cy={activePoint.yStoreRev} r="4" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
                    <circle cx={activePoint.x} cy={activePoint.ySpend} r="4" fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
                    <circle cx={activePoint.x} cy={activePoint.yAttrRev} r="5" fill="#7c3aed" stroke="#fff" strokeWidth="2" />
                  </>
                ) : (
                  <>
                    <circle cx={activePoint.x} cy={activePoint.yClicks} r="4.5" fill="#2563eb" stroke="#fff" strokeWidth="1.5" />
                    <circle cx={activePoint.x} cy={activePoint.yBuyersScaled} r="4.5" fill="#10b981" stroke="#fff" strokeWidth="1.5" />
                  </>
                )}
              </g>
            )}

            {/* Invisible Hover Hit Slices */}
            {coords.map((c, idx) => {
              const sliceW = plotW / Math.max(1, coords.length);
              return (
                <rect
                  key={`hit-${c.raw.date}`}
                  x={c.x - sliceW / 2}
                  y={padT}
                  width={sliceW}
                  height={plotH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
};
