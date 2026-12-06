'use client';

import React, { useMemo, useState } from 'react';
import * as echarts from 'echarts';
import { Info } from 'lucide-react';
import { EChartBox } from '../charts/EChartBox';
import { PaymentDistributionData } from '../../lib/types';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface PaymentDistributionCardProps {
  data?: PaymentDistributionData;
  activeStatus?: string;
  onSelectStatus?: (status: string) => void;
}

const DEFAULT_DISTRIBUTION: PaymentDistributionData = {
  totalPayments: 0,
  capturedCount: 0,
  capturedRate: 0,
  failedCount: 0,
  failedRate: 0,
  refundedCount: 0,
  refundedRate: 0,
};

export const PaymentDistributionCard: React.FC<PaymentDistributionCardProps> = ({
  data = DEFAULT_DISTRIBUTION,
  activeStatus = 'ALL',
  onSelectStatus,
}) => {
  const [hoveredSegment, setHoveredSegment] = useState<'captured' | 'failed' | 'refunded' | null>(null);
  const [showInfo, setShowInfo] = useState<boolean>(false);

  const hasData = Number(data.totalPayments || 0) > 0;

  const chartOption: echarts.EChartsOption = useMemo(() => {
    if (!hasData) {
      return {
        series: [
          {
            type: 'pie',
            radius: ['52%', '78%'],
            center: ['50%', '50%'],
            silent: true,
            label: { show: false },
            itemStyle: {
              borderRadius: 6,
              borderColor: '#fff',
              borderWidth: 2,
            },
            data: [{ value: 1, name: 'No Payments', itemStyle: { color: '#e2e8f0' } }],
          },
        ],
      };
    }

    const slices: Array<{
      name: string;
      value: number;
      rate: number;
      statusKey: 'CONVERTED' | 'NEW' | 'ALL';
      segKey: 'captured' | 'failed' | 'refunded';
      itemStyle: any;
    }> = [
      {
        name: 'Captured',
        value: data.capturedCount,
        rate: data.capturedRate,
        statusKey: 'CONVERTED',
        segKey: 'captured',
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 1, [
            { offset: 0, color: '#34d399' },
            { offset: 0.55, color: '#10b981' },
            { offset: 1, color: '#047857' },
          ]),
          shadowBlur: 12,
          shadowOffsetY: 4,
          shadowColor: 'rgba(5, 150, 105, 0.28)',
        },
      },
      {
        name: 'Failed',
        value: data.failedCount,
        rate: data.failedRate,
        statusKey: 'NEW',
        segKey: 'failed',
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 1, [
            { offset: 0, color: '#f472b6' },
            { offset: 0.55, color: '#ec4899' },
            { offset: 1, color: '#be185d' },
          ]),
          shadowBlur: 12,
          shadowOffsetY: 4,
          shadowColor: 'rgba(236, 72, 153, 0.28)',
        },
      },
    ];

    if (data.refundedCount > 0) {
      slices.push({
        name: 'Refunded',
        value: data.refundedCount,
        rate: data.refundedRate,
        statusKey: 'ALL',
        segKey: 'refunded',
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 1, [
            { offset: 0, color: '#38bdf8' },
            { offset: 0.55, color: '#0284c7' },
            { offset: 1, color: '#0369a1' },
          ]),
          shadowBlur: 12,
          shadowOffsetY: 4,
          shadowColor: 'rgba(2, 132, 199, 0.28)',
        },
      });
    }

    return {
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        borderColor: 'rgba(148, 163, 184, 0.25)',
        borderWidth: 1,
        padding: [10, 14],
        textStyle: {
          color: '#f8fafc',
          fontSize: 12,
          fontFamily: 'var(--font-inter), sans-serif',
        },
        formatter: (p: any) =>
          `<div style="font-weight:700;margin-bottom:3px">${p.name} Payments</div>` +
          `<div>Count: <b>${Number(p.value || 0).toLocaleString('en-IN')}</b></div>` +
          `<div>Share: <b>${Number(p.percent || 0).toFixed(1)}%</b></div>`,
      },
      series: [
        {
          name: 'Payment Status',
          type: 'pie',
          radius: ['52%', '80%'],
          center: ['50%', '50%'],
          padAngle: 3,
          itemStyle: {
            borderRadius: 8,
            borderColor: '#ffffff',
            borderWidth: 2,
          },
          label: { show: false },
          labelLine: { show: false },
          emphasis: {
            scale: true,
            scaleSize: 9,
            itemStyle: {
              shadowBlur: 22,
              shadowOffsetY: 6,
              shadowColor: 'rgba(15, 23, 42, 0.28)',
            },
          },
          animationType: 'scale',
          animationEasing: 'linear',
          animationDuration: 2000,
          data: slices,
        },
      ],
    };
  }, [data, hasData]);

  const handleChartEvents = useMemo(
    () => ({
      mouseover: (params: any) => {
        const seg = params?.data?.segKey;
        if (seg) setHoveredSegment(seg);
      },
      mouseout: () => setHoveredSegment(null),
      click: (params: any) => {
        const statusKey = params?.data?.statusKey;
        if (statusKey) onSelectStatus?.(statusKey);
      },
    }),
    [onSelectStatus]
  );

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
              className="w-4 h-4 text-[#475569] cursor-pointer hover:text-[#334155] transition-colors"
            />
            {showInfo && (
              <div className="absolute left-6 -top-2 z-50 w-64 bg-[#0f172a] text-white text-xs p-3 rounded-xl shadow-xl border border-slate-700 pointer-events-none">
                <div className="font-bold text-purple-300 mb-1">Razorpay Settlement Ratio</div>
                Breakdown of all captured vs failed and refunded gateway transactions. Hover or click any slice to filter records.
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

      {/* Interactive ECharts 3D-Gradient Donut & Legend Row */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pt-1">
        <div className="relative w-[200px] h-[200px] flex items-center justify-center flex-shrink-0 select-none">
          <EChartBox option={chartOption} height={200} onEvents={handleChartEvents} />

          {/* Center Dynamic Callout */}
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-[24px] font-extrabold text-[#111827] tracking-tight leading-none tabular-nums">
              <AnimatedNumber
                value={
                  hoveredSegment === 'captured'
                    ? data.capturedCount
                    : hoveredSegment === 'failed'
                    ? data.failedCount
                    : hoveredSegment === 'refunded'
                    ? data.refundedCount
                    : data.totalPayments
                }
              />
            </span>
            <span className="text-[11px] font-semibold text-[#475569] mt-1">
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

        {/* Right Side: Interactive Legend */}
        <div className="flex-1 space-y-3 sm:pl-4 w-full">
          <div
            onClick={() => onSelectStatus?.('CONVERTED')}
            onMouseEnter={() => setHoveredSegment('captured')}
            onMouseLeave={() => setHoveredSegment(null)}
            className={`flex items-center justify-between text-[13px] p-2.5 rounded-xl cursor-pointer transition-all ${
              activeStatus === 'CONVERTED' || hoveredSegment === 'captured'
                ? 'bg-emerald-50 ring-1 ring-emerald-300'
                : 'hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#10b981] flex-shrink-0 shadow-xs" />
              <span className="font-semibold text-[#1e293b]">Captured</span>
            </div>
            <span className="font-bold text-[#111827] tabular-nums">
              {data.capturedCount} ({data.capturedRate.toFixed(1)}%)
            </span>
          </div>

          <div
            onClick={() => onSelectStatus?.('NEW')}
            onMouseEnter={() => setHoveredSegment('failed')}
            onMouseLeave={() => setHoveredSegment(null)}
            className={`flex items-center justify-between text-[13px] p-2.5 rounded-xl cursor-pointer transition-all ${
              activeStatus === 'NEW' || hoveredSegment === 'failed'
                ? 'bg-rose-50 ring-1 ring-rose-300'
                : 'hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ec4899] flex-shrink-0 shadow-xs" />
              <span className="font-semibold text-[#1e293b]">Failed</span>
            </div>
            <span className="font-bold text-[#111827] tabular-nums">
              {data.failedCount} ({data.failedRate.toFixed(1)}%)
            </span>
          </div>

          <div
            onClick={() => onSelectStatus?.('ALL')}
            onMouseEnter={() => setHoveredSegment('refunded')}
            onMouseLeave={() => setHoveredSegment(null)}
            className={`flex items-center justify-between text-[13px] p-2.5 rounded-xl cursor-pointer transition-all ${
              hoveredSegment === 'refunded'
                ? 'bg-sky-50 ring-1 ring-sky-300'
                : 'hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0284c7] flex-shrink-0 ring-2 ring-sky-200" />
              <span className="font-semibold text-[#1e293b]">Refunded</span>
            </div>
            <span className="font-bold text-[#0284c7] tabular-nums">
              {data.refundedCount} ({data.refundedRate.toFixed(1)}%)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
