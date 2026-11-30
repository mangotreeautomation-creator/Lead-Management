'use client';

import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { PaymentDistributionData } from '../../lib/types';

interface PaymentDistributionCardProps {
  data?: PaymentDistributionData;
  activeStatus?: string;
  onSelectStatus?: (status: string) => void;
}

const DEFAULT_DISTRIBUTION: PaymentDistributionData = {
  totalPayments: 425,
  capturedCount: 306,
  capturedRate: 72.0,
  failedCount: 119,
  failedRate: 28.0,
  refundedCount: 6,
  refundedRate: 1.4,
};

export const PaymentDistributionCard: React.FC<PaymentDistributionCardProps> = ({
  data = DEFAULT_DISTRIBUTION,
  activeStatus = 'ALL',
  onSelectStatus,
}) => {
  const [hoveredSegment, setHoveredSegment] = useState<'captured' | 'failed' | 'refunded' | null>(null);
  const [showInfo, setShowInfo] = useState<boolean>(false);

  // SVG Donut geometry
  const size = 180;
  const strokeWidth = 20;
  const radius = (size - strokeWidth) / 2; // 80px
  const circumference = 2 * Math.PI * radius; // ~502.65px

  // Prominently sized visual arcs matching reference design
  // Refunded slice is given a clear 24px arc (~4.8% of circle) so the blue color is prominently visible at the top
  const refundedDash = 24;
  const remainingCircumference = circumference - refundedDash;
  const capturedRatio = data.capturedRate / ((data.capturedRate + data.failedRate) || 100);
  const capturedDash = capturedRatio * remainingCircumference;
  const failedDash = remainingCircumference - capturedDash;

  // Offsets: SVG is rotated -90deg so 0 is at 12 o'clock (top)
  // We center the blue Refunded slice right at 12 o'clock (half before 12, half after 12)
  const refundedOffset = refundedDash / 2;
  const capturedOffset = -(refundedDash / 2);
  const failedOffset = -(refundedDash / 2 + capturedDash);

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 relative">
      {/* Header */}
      <div className="flex items-center justify-between pb-4">
        <div className="flex items-center gap-1.5">
          <h3 className="text-[16px] font-bold text-[#111827] tracking-tight">
            Payment Status Distribution
          </h3>
          <div className="relative">
            <Info
              onMouseEnter={() => setShowInfo(true)}
              onMouseLeave={() => setShowInfo(false)}
              className="w-4 h-4 text-[#94a3b8] cursor-pointer hover:text-[#64748b] transition-colors"
            />
            {showInfo && (
              <div className="absolute left-6 -top-2 z-50 w-64 bg-[#0f172a] text-white text-xs p-3 rounded-xl shadow-xl border border-slate-700 pointer-events-none">
                <div className="font-bold text-purple-300 mb-1">Razorpay Settlement Ratio</div>
                Breakdown of all captured vs failed and refunded gateway transactions. Click any segment to filter table records.
              </div>
            )}
          </div>
        </div>

        {activeStatus !== 'ALL' && (
          <button
            onClick={() => onSelectStatus?.('ALL')}
            className="text-[11px] font-bold text-[#7c3aed] bg-[#ede9fe] px-2.5 py-0.5 rounded-full hover:bg-purple-100 transition-colors"
          >
            Clear Filter
          </button>
        )}
      </div>

      {/* Donut Chart and Legend Row */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-2">
        {/* Left Side: Circular Donut Chart */}
        <div className="relative w-[180px] h-[180px] flex items-center justify-center flex-shrink-0 select-none">
          <svg className="w-full h-full transform -rotate-90" viewBox={`0 0 ${size} ${size}`}>
            {/* 1. Captured Segment (Green on the right) */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="#10b981"
              strokeWidth={hoveredSegment === 'captured' ? strokeWidth + 3 : strokeWidth}
              strokeDasharray={`${capturedDash} ${circumference - capturedDash}`}
              strokeDashoffset={capturedOffset}
              onMouseEnter={() => setHoveredSegment('captured')}
              onMouseLeave={() => setHoveredSegment(null)}
              onClick={() => onSelectStatus?.('CONVERTED')}
              className="transition-all duration-300 ease-out cursor-pointer"
            />

            {/* 2. Failed Segment (Pink on the left) */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="#ec4899"
              strokeWidth={hoveredSegment === 'failed' ? strokeWidth + 3 : strokeWidth}
              strokeDasharray={`${failedDash} ${circumference - failedDash}`}
              strokeDashoffset={failedOffset}
              onMouseEnter={() => setHoveredSegment('failed')}
              onMouseLeave={() => setHoveredSegment(null)}
              onClick={() => onSelectStatus?.('NEW')}
              className="transition-all duration-300 ease-out cursor-pointer"
            />

            {/* 3. Refunded Segment (Vibrant Cyan Blue at 12 o'clock top between Pink and Green) */}
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="#0284c7"
              strokeWidth={hoveredSegment === 'refunded' ? strokeWidth + 3 : strokeWidth}
              strokeDasharray={`${refundedDash} ${circumference - refundedDash}`}
              strokeDashoffset={refundedOffset}
              onMouseEnter={() => setHoveredSegment('refunded')}
              onMouseLeave={() => setHoveredSegment(null)}
              onClick={() => onSelectStatus?.('ALL')}
              className="transition-all duration-300 ease-out cursor-pointer filter drop-shadow-sm"
            />
          </svg>

          {/* Center Callout with Total Payments */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-[24px] font-extrabold text-[#111827] tracking-tight leading-none transition-all">
              {hoveredSegment === 'captured'
                ? data.capturedCount
                : hoveredSegment === 'failed'
                ? data.failedCount
                : hoveredSegment === 'refunded'
                ? data.refundedCount
                : data.totalPayments}
            </span>
            <span className="text-[11px] font-medium text-[#64748b] mt-1 capitalize">
              {hoveredSegment === 'captured'
                ? 'Captured Orders'
                : hoveredSegment === 'failed'
                ? 'Failed Orders'
                : hoveredSegment === 'refunded'
                ? 'Refunded Orders'
                : 'Total Payments'}
            </span>
          </div>
        </div>

        {/* Right Side: Legend Metrics */}
        <div className="flex-1 space-y-3.5 pl-2 sm:pl-6 w-full">
          {/* Captured Legend */}
          <div
            onClick={() => onSelectStatus?.('CONVERTED')}
            onMouseEnter={() => setHoveredSegment('captured')}
            onMouseLeave={() => setHoveredSegment(null)}
            className={`flex items-center justify-between text-[13px] p-2 rounded-xl cursor-pointer transition-all ${
              activeStatus === 'CONVERTED' || hoveredSegment === 'captured'
                ? 'bg-emerald-50 ring-1 ring-emerald-300'
                : 'hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] flex-shrink-0" />
              <span className="font-semibold text-[#1e293b]">Captured</span>
            </div>
            <span className="font-bold text-[#111827]">
              {data.capturedCount} ({data.capturedRate.toFixed(1)}%)
            </span>
          </div>

          {/* Failed Legend */}
          <div
            onClick={() => onSelectStatus?.('NEW')}
            onMouseEnter={() => setHoveredSegment('failed')}
            onMouseLeave={() => setHoveredSegment(null)}
            className={`flex items-center justify-between text-[13px] p-2 rounded-xl cursor-pointer transition-all ${
              activeStatus === 'NEW' || hoveredSegment === 'failed'
                ? 'bg-rose-50 ring-1 ring-rose-300'
                : 'hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ec4899] flex-shrink-0" />
              <span className="font-semibold text-[#1e293b]">Failed</span>
            </div>
            <span className="font-bold text-[#111827]">
              {data.failedCount} ({data.failedRate.toFixed(1)}%)
            </span>
          </div>

          {/* Refunded Legend */}
          <div
            onClick={() => onSelectStatus?.('ALL')}
            onMouseEnter={() => setHoveredSegment('refunded')}
            onMouseLeave={() => setHoveredSegment(null)}
            className={`flex items-center justify-between text-[13px] p-2 rounded-xl cursor-pointer transition-all ${
              hoveredSegment === 'refunded'
                ? 'bg-sky-50 ring-1 ring-sky-300'
                : 'hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7] flex-shrink-0 ring-2 ring-sky-200" />
              <span className="font-semibold text-[#1e293b]">Refunded</span>
            </div>
            <span className="font-bold text-[#0284c7]">
              {data.refundedCount} ({data.refundedRate.toFixed(1)}%)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
