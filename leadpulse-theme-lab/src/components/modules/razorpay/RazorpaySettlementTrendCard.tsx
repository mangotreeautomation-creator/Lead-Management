'use client';

import React, { useState, useMemo } from 'react';
import { Wallet } from 'lucide-react';

export interface RazorpayDailyPoint {
  date: string;
  revenue: number;
  gateway_cost: number;
  captured_txns: number;
  failed_txns: number;
}

interface RazorpaySettlementTrendCardProps {
  dailySeries: RazorpayDailyPoint[];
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

export const RazorpaySettlementTrendCard: React.FC<RazorpaySettlementTrendCardProps> = ({
  dailySeries,
}) => {
  const [mode, setMode] = useState<'cashflow' | 'attempts'>('cashflow');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const points = useMemo(() => {
    return (dailySeries || [])
      .filter(
        (d) =>
          Number(d.revenue || 0) > 0 ||
          Number(d.captured_txns || 0) > 0 ||
          Number(d.failed_txns || 0) > 0,
      )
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
        mode === 'cashflow'
          ? Math.max(Number(d.revenue || 0), Number(d.gateway_cost || 0) * 10)
          : Math.max(Number(d.captured_txns || 0), Number(d.failed_txns || 0)),
      ),
    );
    const stepBase =
      mode === 'cashflow'
        ? rawMax > 20000
          ? 10000
          : rawMax > 5000
            ? 2500
            : 500
        : rawMax > 12
          ? 5
          : 2;
    const ceil = Math.ceil((rawMax * 1.1) / stepBase) * stepBase;
    const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(ceil * t));

    const getX = (i: number) =>
      points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
    const getY = (val: number) => padT + plotH - Math.min(1, Math.max(0, val / ceil)) * plotH;

    const mapped = points.map((d, idx) => {
      const gross = Number(d.revenue || 0);
      const cost = Number(d.gateway_cost || 0);
      const net = Math.max(0, gross - cost);
      const ok = Number(d.captured_txns || 0);
      const fail = Number(d.failed_txns || 0);

      return {
        raw: d,
        x: getX(idx),
        yGross: getY(gross),
        yNet: getY(net),
        yCostScaled: getY(cost * 10),
        yOk: getY(ok),
        yFail: getY(fail),
        gross,
        net,
        cost,
        ok,
        fail,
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

  const grossPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yGross })));
  const netPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yNet })));
  const costPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yCostScaled })));
  const okPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yOk })));
  const failPath = buildMonotonePath(coords.map((c) => ({ x: c.x, y: c.yFail })));

  const areaPath =
    mode === 'cashflow' && coords.length > 1
      ? `${netPath} L ${coords[coords.length - 1].x.toFixed(1)},${baselineY} L ${coords[0].x.toFixed(1)},${baselineY} Z`
      : mode === 'attempts' && coords.length > 1
        ? `${okPath} L ${coords[coords.length - 1].x.toFixed(1)},${baselineY} L ${coords[0].x.toFixed(1)},${baselineY} Z`
        : '';

  const formatYAxis = (v: number) => {
    if (mode === 'cashflow') {
      if (v === 0) return '₹0';
      return v >= 1000 ? `₹${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k` : `₹${v}`;
    }
    return `${v}`;
  };

  return (
    <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 p-6 flex flex-col justify-between h-full">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-2">
        <div>
          <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
            <Wallet className="w-4 h-4 text-[#059669]" />
            <span>Daily Razorpay Settlement &amp; Cashflow</span>
          </h3>
          <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
            Gross Captured vs Bank Net Payout vs Gateway Fees &amp; Failed Attempts
          </p>
        </div>

        <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('cashflow')}
            className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
              mode === 'cashflow'
                ? 'bg-[#059669] text-white shadow-xs'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Settlement (₹)
          </button>
          <button
            type="button"
            onClick={() => setMode('attempts')}
            className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-all ${
              mode === 'attempts'
                ? 'bg-[#059669] text-white shadow-xs'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Captured vs Failed
          </button>
        </div>
      </div>

      {/* Legend + Hover Strip */}
      <div className="relative flex flex-wrap items-center justify-between gap-2 pb-2 min-h-[34px]">
        {mode === 'cashflow' ? (
          <div className="flex flex-wrap items-center gap-4 text-[11.5px] font-semibold text-[#334155]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
              Net Settlement
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" />
              Gross Captured
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f59e0b]" />
              Fee + GST (10x scale)
            </span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 text-[11.5px] font-semibold text-[#334155]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981]" />
              Captured Payments
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#f43f5e]" />
              Failed Declines
            </span>
          </div>
        )}

        {activePoint && (
          <div className="flex flex-wrap items-center gap-3 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200/80 text-[11.5px] font-bold text-[#1e1b4b] tabular-nums shadow-xs">
            <span className="text-emerald-800">{activePoint.label}</span>
            <span>Gross ₹{Math.round(activePoint.gross).toLocaleString('en-IN')}</span>
            <span className="text-emerald-700">
              Net ₹{Math.round(activePoint.net).toLocaleString('en-IN')}
            </span>
            <span className="text-amber-800">Fee ₹{activePoint.cost.toFixed(0)}</span>
            <span className="text-[#334155]">
              {activePoint.ok} Paid · <span className="text-rose-600">{activePoint.fail} Failed</span>
            </span>
          </div>
        )}
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full h-[270px]">
        {coords.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs font-medium text-[#475569]">
            No daily Razorpay activity in selected range.
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id="rzpNetFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {ticksY.map((t, i) => {
              const y = padT + plotH - (t / maxY) * plotH;
              return (
                <g key={i}>
                  <line x1={padL} x2={W - padR} y1={y} y2={y} stroke="#f1f5f9" strokeWidth="1" />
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
              {areaPath && <path d={areaPath} fill="url(#rzpNetFill)" />}

              {mode === 'cashflow' ? (
                <>
                  <path d={costPath} fill="none" stroke="#f59e0b" strokeWidth="1.9" strokeDasharray="4 4" />
                  <path d={grossPath} fill="none" stroke="#7c3aed" strokeWidth="2.4" />
                  <path d={netPath} fill="none" stroke="#10b981" strokeWidth="2.6" />
                </>
              ) : (
                <>
                  <path d={failPath} fill="none" stroke="#f43f5e" strokeWidth="2.2" />
                  <path d={okPath} fill="none" stroke="#10b981" strokeWidth="2.8" />
                </>
              )}
            </g>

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

            {activePoint && (
              <g>
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={padT}
                  y2={baselineY}
                  stroke="#10b981"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                {mode === 'cashflow' ? (
                  <>
                    <circle cx={activePoint.x} cy={activePoint.yGross} r="4.5" fill="#7c3aed" stroke="#fff" strokeWidth="1.5" />
                    <circle cx={activePoint.x} cy={activePoint.yNet} r="5" fill="#10b981" stroke="#fff" strokeWidth="2" />
                    <circle cx={activePoint.x} cy={activePoint.yCostScaled} r="3.5" fill="#f59e0b" stroke="#fff" strokeWidth="1.5" />
                  </>
                ) : (
                  <>
                    <circle cx={activePoint.x} cy={activePoint.yFail} r="4" fill="#f43f5e" stroke="#fff" strokeWidth="1.5" />
                    <circle cx={activePoint.x} cy={activePoint.yOk} r="5" fill="#10b981" stroke="#fff" strokeWidth="2" />
                  </>
                )}
              </g>
            )}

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
