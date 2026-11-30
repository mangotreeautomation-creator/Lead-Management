'use client';

import React, { useState } from 'react';
import { RevenueDailyPoint } from '../../lib/types';

interface RevenuePerformanceCardProps {
  data?: RevenueDailyPoint[];
  activePreset?: 'MTD' | 'YTD' | '6M' | 'Custom';
  onPresetChange?: (preset: 'MTD' | 'YTD' | '6M' | 'Custom') => void;
  onSelectDate?: (date: string) => void;
}

const MTD_POINTS: RevenueDailyPoint[] = [
  { date: '2026-10-01', dayLabel: 'Oct 01', capturedRevenue: 8200, refundAmount: 1800, netRevenue: 6400 },
  { date: '2026-10-03', dayLabel: 'Oct 03', capturedRevenue: 6800, refundAmount: 1650, netRevenue: 5150 },
  { date: '2026-10-05', dayLabel: 'Oct 05', capturedRevenue: 13600, refundAmount: 1950, netRevenue: 11650 },
  { date: '2026-10-07', dayLabel: 'Oct 07', capturedRevenue: 9200, refundAmount: 1800, netRevenue: 7400 },
  { date: '2026-10-09', dayLabel: 'Oct 09', capturedRevenue: 15600, refundAmount: 2100, netRevenue: 13500 },
  { date: '2026-10-11', dayLabel: 'Oct 11', capturedRevenue: 11200, refundAmount: 1900, netRevenue: 9300 },
  { date: '2026-10-13', dayLabel: 'Oct 13', capturedRevenue: 7400, refundAmount: 1700, netRevenue: 5700 },
  { date: '2026-10-15', dayLabel: 'Oct 15', capturedRevenue: 13800, refundAmount: 2000, netRevenue: 11800 },
  { date: '2026-10-17', dayLabel: 'Oct 17', capturedRevenue: 18420, refundAmount: 320, netRevenue: 18100 },
  { date: '2026-10-19', dayLabel: 'Oct 19', capturedRevenue: 11200, refundAmount: 1850, netRevenue: 9350 },
  { date: '2026-10-21', dayLabel: 'Oct 21', capturedRevenue: 13900, refundAmount: 1950, netRevenue: 11950 },
  { date: '2026-10-23', dayLabel: 'Oct 23', capturedRevenue: 11800, refundAmount: 1800, netRevenue: 10000 },
  { date: '2026-10-25', dayLabel: 'Oct 25', capturedRevenue: 14600, refundAmount: 2050, netRevenue: 12550 },
  { date: '2026-10-27', dayLabel: 'Oct 27', capturedRevenue: 13400, refundAmount: 1900, netRevenue: 11500 },
  { date: '2026-10-29', dayLabel: 'Oct 29', capturedRevenue: 17800, refundAmount: 2200, netRevenue: 15600 },
];

const YTD_POINTS: RevenueDailyPoint[] = [
  { date: '2026-01-31', dayLabel: 'Jan 26', capturedRevenue: 64200, refundAmount: 1200, netRevenue: 63000 },
  { date: '2026-03-31', dayLabel: 'Mar 26', capturedRevenue: 82500, refundAmount: 1850, netRevenue: 80650 },
  { date: '2026-05-31', dayLabel: 'May 26', capturedRevenue: 112000, refundAmount: 2400, netRevenue: 109600 },
  { date: '2026-07-31', dayLabel: 'Jul 26', capturedRevenue: 98400, refundAmount: 2100, netRevenue: 96300 },
  { date: '2026-09-30', dayLabel: 'Sep 26', capturedRevenue: 134500, refundAmount: 3100, netRevenue: 131400 },
  { date: '2026-10-29', dayLabel: 'Oct 26', capturedRevenue: 178000, refundAmount: 3400, netRevenue: 174600 },
];

const SIX_MONTH_POINTS: RevenueDailyPoint[] = [
  { date: '2026-05-31', dayLabel: 'May', capturedRevenue: 14200, refundAmount: 1900, netRevenue: 12300 },
  { date: '2026-06-30', dayLabel: 'Jun', capturedRevenue: 16500, refundAmount: 2200, netRevenue: 14300 },
  { date: '2026-07-31', dayLabel: 'Jul', capturedRevenue: 12800, refundAmount: 1800, netRevenue: 11000 },
  { date: '2026-08-31', dayLabel: 'Aug', capturedRevenue: 15400, refundAmount: 2050, netRevenue: 13350 },
  { date: '2026-09-30', dayLabel: 'Sep', capturedRevenue: 19200, refundAmount: 2500, netRevenue: 16700 },
  { date: '2026-10-29', dayLabel: 'Oct', capturedRevenue: 18420, refundAmount: 320, netRevenue: 18100 },
];

export const RevenuePerformanceCard: React.FC<RevenuePerformanceCardProps> = ({
  data,
  activePreset = 'MTD',
  onPresetChange,
  onSelectDate,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<'MTD' | 'YTD' | '6M' | 'Custom'>(activePreset);
  const [hoverIndex, setHoverIndex] = useState<number>(8);

  const handlePreset = (p: 'MTD' | 'YTD' | '6M' | 'Custom') => {
    setSelectedPreset(p);
    onPresetChange?.(p);
    // Reset to an appropriate midpoint
    setHoverIndex(p === 'MTD' ? 8 : 4);
  };

  // Select appropriate dataset based on preset
  const points: RevenueDailyPoint[] =
    data && data.length > 0
      ? data
      : selectedPreset === 'YTD'
      ? YTD_POINTS
      : selectedPreset === '6M'
      ? SIX_MONTH_POINTS
      : MTD_POINTS;

  const maxVal = selectedPreset === 'YTD' ? 200000 : 25000;
  const yTicks = selectedPreset === 'YTD'
    ? [200000, 150000, 100000, 50000, 0]
    : [25000, 20000, 15000, 10000, 5000, 0];

  const width = 640;
  const height = 215;
  const padLeft = 52;
  const padRight = 15;
  const padTop = 15;
  const padBottom = 26;

  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const safeHoverIdx = Math.min(points.length - 1, Math.max(0, hoverIndex));
  const getX = (i: number) => padLeft + (i / Math.max(1, points.length - 1)) * chartW;
  const getY = (val: number) => padTop + chartH - (val / maxVal) * chartH;

  const makeSmoothPath = (valKey: 'capturedRevenue' | 'refundAmount') => {
    return points.reduce((path, p, i) => {
      const x = getX(i);
      const y = getY(p[valKey]);
      if (i === 0) return `M ${x} ${y}`;
      const prevX = getX(i - 1);
      const prevY = getY(points[i - 1][valKey]);
      const cpX1 = prevX + (x - prevX) / 2;
      const cpX2 = prevX + (x - prevX) / 2;
      return `${path} C ${cpX1} ${prevY}, ${cpX2} ${y}, ${x} ${y}`;
    }, '');
  };

  const capturedPath = makeSmoothPath('capturedRevenue');
  const refundPath = makeSmoothPath('refundAmount');

  const capturedArea = `${capturedPath} L ${getX(points.length - 1)} ${padTop + chartH} L ${getX(0)} ${padTop + chartH} Z`;
  const refundArea = `${refundPath} L ${getX(points.length - 1)} ${padTop + chartH} L ${getX(0)} ${padTop + chartH} Z`;

  const activePoint = points[safeHoverIdx] || points[0];
  const activeX = getX(safeHoverIdx);
  const activeYCaptured = getY(activePoint.capturedRevenue);
  const activeYRefund = getY(activePoint.refundAmount);

  // Handle Mouse Hover along X-Axis
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(padLeft, Math.min(width - padRight, svgX));
    const ratio = (clampedX - padLeft) / chartW;
    const closestIdx = Math.round(ratio * (points.length - 1));
    setHoverIndex(closestIdx);
  };

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200">
      {/* Header and Preset Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 gap-2">
        <div>
          <h3 className="text-[15.5px] font-bold text-[#111827] tracking-tight">
            Revenue Performance
          </h3>
          <p className="text-[11px] font-medium text-[#64748b] mt-0.5">
            Captured vs Refunded Revenue • Daily Trend
          </p>
        </div>

        {/* MTD / YTD / 6M / Custom Pills */}
        <div className="flex items-center gap-1 bg-[#f8fafc] border border-[#eef0f6] p-1 rounded-xl">
          {(['MTD', 'YTD', '6M', 'Custom'] as const).map((preset) => (
            <button
              key={preset}
              onClick={() => handlePreset(preset)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                selectedPreset === preset
                  ? 'bg-[#7c3aed] text-white shadow-sm'
                  : 'text-[#64748b] hover:text-[#1e293b] hover:bg-slate-100'
              }`}
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full h-[230px] select-none mt-1">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-full overflow-visible cursor-crosshair"
          onMouseMove={handleMouseMove}
          onClick={() => onSelectDate?.(activePoint.date)}
        >
          <defs>
            <linearGradient id="purpleGradRich" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.45" />
              <stop offset="35%" stopColor="#a78bfa" stopOpacity="0.22" />
              <stop offset="75%" stopColor="#ddd6fe" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.0" />
            </linearGradient>

            <linearGradient id="pinkGradRich" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ec4899" stopOpacity="0.28" />
              <stop offset="60%" stopColor="#f472b6" stopOpacity="0.10" />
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
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 10}
                  y={y + 3.5}
                  textAnchor="end"
                  className="text-[9.5px] font-semibold fill-[#94a3b8]"
                >
                  ₹{tick >= 1000 ? `${(tick / 1000).toLocaleString()}k` : tick}
                </text>
              </g>
            );
          })}

          {/* Filled Area Gradients */}
          <path d={capturedArea} fill="url(#purpleGradRich)" />
          <path d={refundArea} fill="url(#pinkGradRich)" />

          {/* Smooth Curves */}
          <path
            d={capturedPath}
            fill="none"
            stroke="#7c3aed"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={refundPath}
            fill="none"
            stroke="#f43f5e"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Vertical Dashed Guide Line at Hovered / Selected Point */}
          <line
            x1={activeX}
            y1={activeYCaptured}
            x2={activeX}
            y2={padTop + chartH}
            stroke="#c4b5fd"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />

          {/* Highlighted Circular Markers */}
          {/* 1. Captured Revenue Marker (Purple) */}
          <circle
            cx={activeX}
            cy={activeYCaptured}
            r="4.5"
            fill="#7c3aed"
            stroke="#ffffff"
            strokeWidth="2.5"
            className="filter drop-shadow-sm transition-all duration-75"
          />
          {/* 2. Refund Amount Marker (Pink) */}
          <circle
            cx={activeX}
            cy={activeYRefund}
            r="4"
            fill="#f43f5e"
            stroke="#ffffff"
            strokeWidth="2"
            className="filter drop-shadow-sm transition-all duration-75"
          />

          {/* X-Axis Date Labels */}
          {points.map((p, i) => {
            // Display roughly 8 tick labels
            const step = Math.max(1, Math.floor(points.length / 8));
            if (i % step !== 0 && i !== points.length - 1) return null;
            return (
              <text
                key={p.date}
                x={getX(i)}
                y={padTop + chartH + 18}
                textAnchor="middle"
                className={`text-[9.5px] font-medium transition-colors ${
                  i === safeHoverIdx ? 'fill-[#7c3aed] font-bold' : 'fill-[#94a3b8]'
                }`}
              >
                {p.dayLabel}
              </text>
            );
          })}
        </svg>

        {/* Floating Tooltip Card Matching Reference */}
        <div
          className="absolute z-30 bg-white/95 backdrop-blur-md rounded-2xl border border-[#eef0f6] p-3.5 shadow-xl transition-all duration-150 pointer-events-none select-none min-w-[190px]"
          style={{
            left: `${Math.min(72, Math.max(18, (activeX / width) * 100))}%`,
            top: '8%',
            transform: 'translateX(-50%)',
          }}
        >
          <div className="text-[11.5px] font-bold text-[#111827] mb-2">
            {activePoint.dayLabel}, 2026
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-[#64748b] text-[11px] font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#7c3aed]" />
                <span>Captured Revenue</span>
              </div>
              <span className="font-extrabold text-[#111827] text-[11.5px]">
                ₹{activePoint.capturedRevenue.toLocaleString('en-IN')}.00
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-[#64748b] text-[11px] font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#f43f5e]" />
                <span>Refund Amount</span>
              </div>
              <span className="font-extrabold text-[#111827] text-[11.5px]">
                ₹{activePoint.refundAmount.toLocaleString('en-IN')}.00
              </span>
            </div>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="font-bold text-[#1e293b] text-[11px]">Net Revenue</span>
            <span className="font-extrabold text-[#7c3aed] text-[12px]">
              ₹{activePoint.netRevenue.toLocaleString('en-IN')}.00
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
