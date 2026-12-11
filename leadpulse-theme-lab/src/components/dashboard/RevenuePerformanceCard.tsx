'use client';

import React, { useState } from 'react';
import { Calendar as CalendarIcon } from 'lucide-react';
import { RevenueDailyPoint } from '../../lib/types';
import { EnterpriseDateRangePicker } from '../ui/EnterpriseDateRangePicker';

interface RevenuePerformanceCardProps {
  data?: RevenueDailyPoint[];
  activePreset?: 'MTD' | 'YTD' | '6M' | 'Custom';
  activeDateLabel?: string;
  onPresetChange?: (preset: 'MTD' | 'YTD' | '6M' | 'Custom') => void;
  onSelectDate?: (date: string) => void;
}

const ZERO_POINTS: RevenueDailyPoint[] = [
  { date: '2026-11-01', dayLabel: 'Nov 01', capturedRevenue: 0, refundAmount: 0, netRevenue: 0, failedAmount: 0, metaSpend: 0 },
  { date: '2026-11-10', dayLabel: 'Nov 10', capturedRevenue: 0, refundAmount: 0, netRevenue: 0, failedAmount: 0, metaSpend: 0 },
  { date: '2026-11-20', dayLabel: 'Nov 20', capturedRevenue: 0, refundAmount: 0, netRevenue: 0, failedAmount: 0, metaSpend: 0 },
  { date: '2026-11-30', dayLabel: 'Nov 30', capturedRevenue: 0, refundAmount: 0, netRevenue: 0, failedAmount: 0, metaSpend: 0 },
];

type SeriesKey = 'capturedRevenue' | 'netRevenue' | 'metaSpend' | 'failedAmount' | 'refundAmount';

const SERIES_META: Array<{
  key: SeriesKey;
  label: string;
  color: string;
  dotClass: string;
}> = [
  { key: 'capturedRevenue', label: 'Captured', color: '#7c3aed', dotClass: 'bg-[#7c3aed]' },
  { key: 'netRevenue', label: 'Net Revenue', color: '#10b981', dotClass: 'bg-[#10b981]' },
  { key: 'metaSpend', label: 'Meta Spend', color: '#2563eb', dotClass: 'bg-[#2563eb]' },
  { key: 'failedAmount', label: 'Failed', color: '#f43f5e', dotClass: 'bg-[#f43f5e]' },
  { key: 'refundAmount', label: 'Refund', color: '#f59e0b', dotClass: 'bg-[#f59e0b]' },
];

export const RevenuePerformanceCard: React.FC<RevenuePerformanceCardProps> = ({
  data,
  activePreset = 'MTD',
  activeDateLabel = 'Nov 2026',
  onPresetChange,
  onSelectDate,
}) => {
  const [hoverIndex, setHoverIndex] = useState<number>(0);
  const [isHovering, setIsHovering] = useState<boolean>(false);
  const [visibleLines, setVisibleLines] = useState<Record<SeriesKey, boolean>>({
    capturedRevenue: true,
    netRevenue: true,
    metaSpend: true,
    failedAmount: true,
    refundAmount: true,
  });

  const handlePreset = (p: 'MTD' | 'YTD' | '6M') => {
    onPresetChange?.(p);
    setHoverIndex(0);
  };

  const toggleLine = (key: SeriesKey) => {
    setVisibleLines((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const points: RevenueDailyPoint[] = data && data.length > 0 ? data : ZERO_POINTS;

  const rawPeak = points.reduce(
    (m, p) =>
      Math.max(
        m,
        visibleLines.capturedRevenue ? p.capturedRevenue || 0 : 0,
        visibleLines.netRevenue ? p.netRevenue || 0 : 0,
        visibleLines.metaSpend ? p.metaSpend || 0 : 0,
        visibleLines.failedAmount ? p.failedAmount || 0 : 0,
        visibleLines.refundAmount ? p.refundAmount || 0 : 0,
      ),
    0,
  );
  const stepUnit = rawPeak > 100000 ? 50000 : rawPeak > 40000 ? 10000 : rawPeak > 15000 ? 5000 : rawPeak > 4000 ? 2000 : 1000;
  const maxVal =
    rawPeak > 0
      ? Math.max(rawPeak > 15000 ? 20000 : 4000, Math.ceil((rawPeak * 1.12) / stepUnit) * stepUnit)
      : 20000;
  const tickStep = Math.round(maxVal / 4);
  const yTicks = [maxVal, tickStep * 3, tickStep * 2, tickStep, 0];

  const width = 760;
  const height = 244;
  const padLeft = 52;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 26;

  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const safeHoverIdx = Math.min(points.length - 1, Math.max(0, hoverIndex));
  const getX = (i: number) =>
    points.length === 1 ? padLeft + chartW / 2 : padLeft + (i / Math.max(1, points.length - 1)) * chartW;
  const getY = (val: number) => padTop + chartH - (Math.max(0, val) / maxVal) * chartH;

  const makeSmoothPath = (valKey: SeriesKey) => {
    return points.reduce((path, p, i) => {
      const val = Number(p[valKey] || 0);
      const x = getX(i);
      const y = getY(val);
      if (i === 0) return `M ${x.toFixed(1)} ${y.toFixed(1)}`;
      const prevX = getX(i - 1);
      const prevY = getY(Number(points[i - 1][valKey] || 0));
      const cpX1 = prevX + (x - prevX) * 0.42;
      const cpX2 = prevX + (x - prevX) * 0.58;
      return `${path} C ${cpX1.toFixed(1)} ${prevY.toFixed(1)}, ${cpX2.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}`;
    }, '');
  };

  const capturedPath = makeSmoothPath('capturedRevenue');
  const netPath = makeSmoothPath('netRevenue');
  const metaPath = makeSmoothPath('metaSpend');
  const failedPath = makeSmoothPath('failedAmount');
  const refundPath = makeSmoothPath('refundAmount');

  const capturedArea = `${capturedPath} L ${getX(points.length - 1).toFixed(1)} ${padTop + chartH} L ${getX(0).toFixed(1)} ${padTop + chartH} Z`;
  const failedArea = `${failedPath} L ${getX(points.length - 1).toFixed(1)} ${padTop + chartH} L ${getX(0).toFixed(1)} ${padTop + chartH} Z`;

  const activePoint = points[safeHoverIdx] || points[0];
  const activeX = getX(safeHoverIdx);

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(padLeft, Math.min(width - padRight, svgX));
    const ratio = (clampedX - padLeft) / chartW;
    const closestIdx = Math.round(ratio * (points.length - 1));
    setHoverIndex(closestIdx);
    setIsHovering(true);
  };

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 h-full flex flex-col justify-between">
      {/* Header and Preset Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight">
              Revenue Performance
            </h3>
            {activeDateLabel && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-50 text-[#6d28d9] border border-violet-200/80">
                <CalendarIcon className="w-3 h-3" />
                <span>{activeDateLabel}</span>
              </span>
            )}
          </div>
          <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
            Captured vs Net Revenue vs Meta Spend vs Failed vs Refund • {points.some((p) => p.isHourly) ? 'Hourly Trend (IST)' : 'Daily Trend'}
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#f8fafc] border border-[#e2e8f0] p-1 rounded-xl self-start sm:self-auto relative z-20">
          {(['MTD', 'YTD', '6M'] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handlePreset(preset)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activePreset === preset
                  ? 'bg-[#7c3aed] text-white shadow-sm'
                  : 'text-[#334155] hover:text-[#1e1b4b] hover:bg-slate-100'
              }`}
            >
              {preset}
            </button>
          ))}

          <EnterpriseDateRangePicker
            align="right"
            renderTrigger={({ isOpen, toggle, label }) => (
              <button
                type="button"
                onClick={toggle}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  activePreset === 'Custom' || isOpen
                    ? 'bg-[#7c3aed] text-white shadow-sm'
                    : 'text-[#334155] hover:text-[#1e1b4b] hover:bg-slate-100'
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" />
                <span>
                  {activePreset === 'Custom' && label && label !== 'All Time' && label !== 'Nov 2026'
                    ? label
                    : 'Custom'}
                </span>
              </button>
            )}
          />
        </div>
      </div>

      {/* Interactive 5-Line Legend Pills */}
      <div className="flex flex-wrap items-center gap-2 pb-1.5">
        {SERIES_META.map((s) => {
          const active = visibleLines[s.key];
          return (
            <button
              key={s.key}
              type="button"
              onClick={() => toggleLine(s.key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                active
                  ? 'bg-white border-slate-200 text-[#1e1b4b] shadow-2xs'
                  : 'bg-slate-50 border-slate-100 text-[#475569] opacity-55'
              }`}
            >
              <span className={`w-2.5 h-2.5 rounded-full ${s.dotClass}`} />
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Elevated Graph Stage with Hover-Only Top Floating Bar Tooltip */}
      <div className="relative w-full h-[244px] select-none mt-0.5">
        {/* Frosted Compact Horizontal Tooltip — Appears ONLY on Hover, positioned ABOVE lines so background graph stays visible */}
        {isHovering && (
          <div
            className="absolute -top-2 left-1/2 -translate-x-1/2 z-40 w-[94%] max-w-[660px] bg-white/92 backdrop-blur-md border border-violet-200/80 shadow-lg rounded-xl px-4 py-2 pointer-events-none transition-all duration-75"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs tabular-nums">
              <span className="font-bold text-[#1e1b4b]">
                {activePoint.tooltipLabel ||
                  new Date(`${String(activePoint.date).slice(0, 10)}T00:00:00`).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
              </span>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1 font-semibold text-[#1e1b4b]">
                  <span className="w-2 h-2 rounded-full bg-[#7c3aed]" />
                  Cap: ₹{Number(activePoint.capturedRevenue || 0).toLocaleString('en-IN')}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                  Net: ₹{Number(activePoint.netRevenue || 0).toLocaleString('en-IN')}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                  <span className="w-2 h-2 rounded-full bg-[#2563eb]" />
                  Spend: ₹{Number(activePoint.metaSpend || 0).toLocaleString('en-IN')}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
                  <span className="w-2 h-2 rounded-full bg-[#f43f5e]" />
                  Fail: ₹{Number(activePoint.failedAmount || 0).toLocaleString('en-IN')}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                  <span className="w-2 h-2 rounded-full bg-[#f59e0b]" />
                  Ref: ₹{Number(activePoint.refundAmount || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full overflow-visible cursor-crosshair"
          onMouseMove={handleMouseMove}
          onMouseEnter={() => setIsHovering(true)}
          onMouseLeave={() => setIsHovering(false)}
          onClick={() => {
            if (!activePoint.isHourly) {
              onSelectDate?.(String(activePoint.date).slice(0, 10));
            }
          }}
        >
          <defs>
            <linearGradient id="purpleGradRich" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.34" />
              <stop offset="55%" stopColor="#a78bfa" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
            </linearGradient>

            <linearGradient id="roseGradRich" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f43f5e" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y-Axis Labels */}
          {yTicks.map((tick) => {
            const y = getY(tick);
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#f1f5f9"
                  strokeWidth="1.2"
                />
                <text
                  x={padLeft - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="text-[11px] font-semibold fill-[#334155]"
                >
                  ₹{tick >= 1000 ? `${(tick / 1000).toLocaleString()}k` : tick}
                </text>
              </g>
            );
          })}

          {/* Animated Area Fills + 5 Series Curves (Sweeps smoothly left-to-right on mount/date change) */}
          <g key={`${activeDateLabel}-${points.length}-${Math.round(rawPeak)}`} className="animate-chart-reveal-x">
            {visibleLines.capturedRevenue && <path d={capturedArea} fill="url(#purpleGradRich)" />}
            {visibleLines.failedAmount && <path d={failedArea} fill="url(#roseGradRich)" />}

            {/* All 5 Series Curves */}
            {visibleLines.capturedRevenue && (
              <path
                d={capturedPath}
                fill="none"
                stroke="#7c3aed"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {visibleLines.netRevenue && (
              <path
                d={netPath}
                fill="none"
                stroke="#10b981"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {visibleLines.metaSpend && (
              <path
                d={metaPath}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2.2"
                strokeDasharray="5 3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {visibleLines.failedAmount && (
              <path
                d={failedPath}
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {visibleLines.refundAmount && (
              <path
                d={refundPath}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>

          {/* Smart Production X-Axis Labels (Day ticks for <=45d, clean Month 'YY ticks for multi-month/YTD/All-Time) */}
          {(() => {
            const ticksToRender: Array<{ idx: number; label: string }> = [];
            const minGapPx = points.length > 45 ? 62 : 56;
            let lastAcceptedX = -Infinity;

            if (points.length <= 10) {
              points.forEach((p, idx) => ticksToRender.push({ idx, label: p.dayLabel }));
            } else if (points.length <= 45) {
              const step = Math.max(1, Math.ceil((points.length - 1) / 7));
              for (let idx = 0; idx < points.length; idx++) {
                const isLast = idx === points.length - 1;
                if (!isLast && idx % step !== 0) continue;
                const xPos = getX(idx);
                if (xPos - lastAcceptedX >= minGapPx || (isLast && ticksToRender.length === 0)) {
                  ticksToRender.push({ idx, label: points[idx].dayLabel });
                  lastAcceptedX = xPos;
                } else if (isLast && ticksToRender.length > 0) {
                  // Replace last intermediate tick if very close so end boundary always anchors cleanly
                  const prev = ticksToRender[ticksToRender.length - 1];
                  if (xPos - getX(prev.idx) < minGapPx) ticksToRender.pop();
                  ticksToRender.push({ idx, label: points[idx].dayLabel });
                }
              }
            } else {
              // Multi-month / YTD / All-Time: anchor at each month boundary cleanly
              const fmtMonth = (iso: string) => {
                const d = new Date(`${iso}T00:00:00`);
                return d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
              };
              let prevMonthKey = '';
              for (let idx = 0; idx < points.length; idx++) {
                const ym = String(points[idx].date || '').slice(0, 7);
                if (!ym || ym === prevMonthKey) continue;
                prevMonthKey = ym;
                const xPos = getX(idx);
                if (xPos - lastAcceptedX >= minGapPx) {
                  ticksToRender.push({ idx, label: fmtMonth(points[idx].date) });
                  lastAcceptedX = xPos;
                }
              }
              const lastIdx = points.length - 1;
              if (lastIdx > 0 && getX(lastIdx) - lastAcceptedX >= minGapPx) {
                ticksToRender.push({ idx: lastIdx, label: points[lastIdx].dayLabel });
              }
            }

            return ticksToRender.map(({ idx, label }) => (
              <text
                key={`${points[idx]?.date || idx}-${idx}`}
                x={getX(idx)}
                y={height - 4}
                textAnchor="middle"
                className="text-[11px] font-semibold fill-[#334155] tabular-nums"
              >
                {label}
              </text>
            ));
          })()}

          {/* Single-point Day Markers (Visible when filtered to 1 day so curves don't collapse) */}
          {points.length === 1 && (
            <g>
              {visibleLines.capturedRevenue && (
                <circle cx={getX(0)} cy={getY(points[0].capturedRevenue || 0)} r="6" fill="#7c3aed" stroke="#fff" strokeWidth="2.5" />
              )}
              {visibleLines.netRevenue && (
                <circle cx={getX(0)} cy={getY(points[0].netRevenue || 0)} r="5.5" fill="#10b981" stroke="#fff" strokeWidth="2" />
              )}
              {visibleLines.metaSpend && (
                <circle cx={getX(0)} cy={getY(points[0].metaSpend || 0)} r="5" fill="#2563eb" stroke="#fff" strokeWidth="2" />
              )}
              {visibleLines.failedAmount && (
                <circle cx={getX(0)} cy={getY(points[0].failedAmount || 0)} r="5" fill="#f43f5e" stroke="#fff" strokeWidth="2" />
              )}
              {visibleLines.refundAmount && (
                <circle cx={getX(0)} cy={getY(points[0].refundAmount || 0)} r="4.5" fill="#f59e0b" stroke="#fff" strokeWidth="2" />
              )}
            </g>
          )}

          {/* Hover Vertical Crosshair + Active Dots (Only while hovering) */}
          {isHovering && (
            <g>
              <line
                x1={activeX}
                y1={padTop}
                x2={activeX}
                y2={padTop + chartH}
                stroke="#8b5cf6"
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              {visibleLines.capturedRevenue && (
                <circle cx={activeX} cy={getY(activePoint.capturedRevenue || 0)} r="5" fill="#7c3aed" stroke="#fff" strokeWidth="2" />
              )}
              {visibleLines.netRevenue && (
                <circle cx={activeX} cy={getY(activePoint.netRevenue || 0)} r="4.5" fill="#10b981" stroke="#fff" strokeWidth="2" />
              )}
              {visibleLines.metaSpend && (
                <circle cx={activeX} cy={getY(activePoint.metaSpend || 0)} r="4.5" fill="#2563eb" stroke="#fff" strokeWidth="2" />
              )}
              {visibleLines.failedAmount && (
                <circle cx={activeX} cy={getY(activePoint.failedAmount || 0)} r="4.5" fill="#f43f5e" stroke="#fff" strokeWidth="2" />
              )}
              {visibleLines.refundAmount && (
                <circle cx={activeX} cy={getY(activePoint.refundAmount || 0)} r="4" fill="#f59e0b" stroke="#fff" strokeWidth="1.8" />
              )}
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
