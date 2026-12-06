'use client';

import React, { useState } from 'react';
import { Info } from 'lucide-react';
import { FunnelData } from '../../lib/types';
import { AnimatedNumber } from '../ui/AnimatedNumber';

interface FunnelCardProps {
  data?: FunnelData;
  activeStage?: 'ALL' | 'ORDERS' | 'CONVERTED';
  onSelectStage?: (stage: 'ALL' | 'ORDERS' | 'CONVERTED') => void;
}

const DEFAULT_FUNNEL: FunnelData = {
  totalLeads: 423,
  ordersCreated: 406,
  paymentsCaptured: 306,
  leadToOrderRate: 96.0,
  orderToPaymentRate: 75.4,
  leadToPaymentRate: 72.0,
};

export const FunnelCard: React.FC<FunnelCardProps> = ({
  data = DEFAULT_FUNNEL,
  activeStage = 'ALL',
  onSelectStage,
}) => {
  const [hoveredTier, setHoveredTier] = useState<string | null>(null);
  const [showInfo, setShowInfo] = useState<boolean>(false);

  // Drop-off calculations
  const leadToOrderDrop = Math.max(0, data.totalLeads - data.ordersCreated);
  const orderToPaymentDrop = Math.max(0, data.ordersCreated - data.paymentsCaptured);

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 relative">
      {/* Header */}
      <div className="flex items-center justify-between pb-4">
        <div className="flex items-center gap-1.5">
          <h3 className="text-[16px] font-bold text-[#111827] tracking-tight">
            Lead to Payment Funnel
          </h3>
          <div className="relative">
            <Info
              onMouseEnter={() => setShowInfo(true)}
              onMouseLeave={() => setShowInfo(false)}
              className="w-4 h-4 text-[#475569] cursor-pointer hover:text-[#334155] transition-colors"
            />
            {showInfo && (
              <div className="absolute left-6 -top-2 z-50 w-64 bg-[#0f172a] text-white text-xs p-3 rounded-xl shadow-xl border border-slate-700 pointer-events-none">
                <div className="font-bold text-purple-300 mb-1">Funnel Telemetry</div>
                Tracks customer progression from Meta Ad click to Razorpay payment capture. Click any stage to filter the table below.
              </div>
            )}
          </div>
        </div>

        {activeStage !== 'ALL' && (
          <button
            onClick={() => onSelectStage?.('ALL')}
            className="text-[11px] font-bold text-[#7c3aed] bg-[#ede9fe] px-2.5 py-0.5 rounded-full hover:bg-purple-100 transition-colors"
          >
            Clear Funnel Filter
          </button>
        )}
      </div>

      {/* Funnel Layout: Left 3D Trapezoids Graphic, Right Conversion Metrics */}
      <div className="flex flex-col sm:flex-row items-center gap-8 pt-2">
        {/* Left Side: 3-Tier Layered 3D Trapezoid Funnel */}
        <div className="w-full sm:w-[55%] flex flex-col items-center gap-2 select-none relative">
          {/* Tier 1: Total Leads (Purple) */}
          <div
            onClick={() => onSelectStage?.('ALL')}
            onMouseEnter={() => setHoveredTier('leads')}
            onMouseLeave={() => setHoveredTier(null)}
            className={`w-full h-[62px] rounded-xl bg-gradient-to-r from-[#6d28d9] via-[#7c3aed] to-[#8b5cf6] text-white flex flex-col items-center justify-center shadow-md shadow-purple-500/25 transition-all duration-200 cursor-pointer hover:scale-[1.02] ${
              activeStage === 'ALL' ? 'ring-2 ring-purple-400 ring-offset-2' : ''
            }`}
            style={{
              clipPath: 'polygon(0% 0%, 100% 0%, 93% 100%, 7% 100%)',
            }}
          >
            <span className="text-[19px] font-extrabold leading-none tracking-tight drop-shadow-sm">
              <AnimatedNumber value={data.totalLeads} />
            </span>
            <span className="text-[11px] font-medium text-white/90 mt-0.5">
              Total Leads
            </span>
          </div>

          {/* Tier 2: Orders Created (Blue) */}
          <div
            onClick={() => onSelectStage?.('ORDERS')}
            onMouseEnter={() => setHoveredTier('orders')}
            onMouseLeave={() => setHoveredTier(null)}
            className={`w-[86%] h-[56px] rounded-xl bg-gradient-to-r from-[#2563eb] via-[#3b82f6] to-[#60a5fa] text-white flex flex-col items-center justify-center shadow-md shadow-blue-500/20 transition-all duration-200 cursor-pointer hover:scale-[1.02] ${
              activeStage === 'ORDERS' ? 'ring-2 ring-blue-400 ring-offset-2' : ''
            }`}
            style={{
              clipPath: 'polygon(0% 0%, 100% 0%, 90% 100%, 10% 100%)',
            }}
          >
            <span className="text-[17px] font-extrabold leading-none tracking-tight drop-shadow-sm">
              <AnimatedNumber value={data.ordersCreated} />
            </span>
            <span className="text-[10.5px] font-medium text-white/90 mt-0.5">
              Orders Created (<AnimatedNumber value={data.leadToOrderRate} decimals={1} suffix="%" />)
            </span>
          </div>

          {/* Tier 3: Payments Captured (Sky / Cyan) */}
          <div
            onClick={() => onSelectStage?.('CONVERTED')}
            onMouseEnter={() => setHoveredTier('captured')}
            onMouseLeave={() => setHoveredTier(null)}
            className={`w-[70%] h-[52px] rounded-xl bg-gradient-to-r from-[#0284c7] via-[#0ea5e9] to-[#38bdf8] text-white flex flex-col items-center justify-center shadow-md shadow-sky-500/20 transition-all duration-200 cursor-pointer hover:scale-[1.02] ${
              activeStage === 'CONVERTED' ? 'ring-2 ring-sky-400 ring-offset-2' : ''
            }`}
            style={{
              clipPath: 'polygon(0% 0%, 100% 0%, 85% 100%, 15% 100%)',
            }}
          >
            <span className="text-[16px] font-extrabold leading-none tracking-tight drop-shadow-sm">
              <AnimatedNumber value={data.paymentsCaptured} />
            </span>
            <span className="text-[10px] font-medium text-white/90 mt-0.5">
              Payments Captured (<AnimatedNumber value={data.leadToPaymentRate} decimals={1} suffix="%" />)
            </span>
          </div>

          {/* Floating Hover Indicator Badge for Drop-offs */}
          {hoveredTier && (
            <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-[#0f172a] text-white text-[11px] font-bold px-3 py-1 rounded-lg shadow-lg pointer-events-none whitespace-nowrap animate-in fade-in duration-100 border border-slate-700">
              {hoveredTier === 'leads' && `${data.totalLeads} Total Ingested Inquiries`}
              {hoveredTier === 'orders' && `${data.ordersCreated} Orders • ${leadToOrderDrop} Drop-offs (${(100 - data.leadToOrderRate).toFixed(1)}%)`}
              {hoveredTier === 'captured' && `${data.paymentsCaptured} Captured • ${orderToPaymentDrop} Drop-offs (${(100 - data.orderToPaymentRate).toFixed(1)}%)`}
            </div>
          )}
        </div>

        {/* Right Side: Conversion Rates with Left Bar Indicator */}
        <div className="w-full sm:w-[45%] flex flex-col justify-center space-y-4 pl-2">
          {/* Metric 1: Lead -> Order */}
          <div
            onClick={() => onSelectStage?.('ORDERS')}
            className="flex items-center gap-3 cursor-pointer group hover:bg-slate-50 p-1.5 rounded-xl transition-colors"
          >
            <span className="w-1.5 h-7 rounded-full bg-[#7c3aed] flex-shrink-0 group-hover:scale-110 transition-transform" />
            <div>
              <div className="text-[11.5px] font-semibold text-[#334155]">
                Lead → Order
              </div>
              <div className="text-[17px] font-extrabold text-[#111827] leading-none mt-0.5 group-hover:text-[#7c3aed] transition-colors">
                <AnimatedNumber value={data.leadToOrderRate} decimals={1} suffix="%" />
              </div>
            </div>
          </div>

          {/* Metric 2: Order -> Payment */}
          <div
            onClick={() => onSelectStage?.('CONVERTED')}
            className="flex items-center gap-3 cursor-pointer group hover:bg-slate-50 p-1.5 rounded-xl transition-colors"
          >
            <span className="w-1.5 h-7 rounded-full bg-[#3b82f6] flex-shrink-0 group-hover:scale-110 transition-transform" />
            <div>
              <div className="text-[11.5px] font-semibold text-[#334155]">
                Order → Payment
              </div>
              <div className="text-[17px] font-extrabold text-[#111827] leading-none mt-0.5 group-hover:text-[#3b82f6] transition-colors">
                <AnimatedNumber value={data.orderToPaymentRate} decimals={1} suffix="%" />
              </div>
            </div>
          </div>

          {/* Metric 3: Lead -> Payment */}
          <div
            onClick={() => onSelectStage?.('CONVERTED')}
            className="flex items-center gap-3 cursor-pointer group hover:bg-slate-50 p-1.5 rounded-xl transition-colors"
          >
            <span className="w-1.5 h-7 rounded-full bg-[#10b981] flex-shrink-0 group-hover:scale-110 transition-transform" />
            <div>
              <div className="text-[11.5px] font-semibold text-[#334155]">
                Lead → Payment
              </div>
              <div className="text-[17px] font-extrabold text-[#111827] leading-none mt-0.5 group-hover:text-emerald-600 transition-colors">
                <AnimatedNumber value={data.leadToPaymentRate} decimals={1} suffix="%" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
