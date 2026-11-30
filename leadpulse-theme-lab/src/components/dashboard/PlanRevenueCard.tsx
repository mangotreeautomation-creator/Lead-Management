'use client';

import React, { useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { PlanRevenueItem } from '../../lib/types';

interface PlanRevenueCardProps {
  plans?: PlanRevenueItem[];
}

const SUBSCRIPTION_BENCHMARK_PLANS: PlanRevenueItem[] = [
  { planName: 'Starter', revenue: 68500, percentage: 50, heightPercentage: 52 },
  { planName: 'Growth', revenue: 142000, percentage: 78, heightPercentage: 78 },
  { planName: 'Scale', revenue: 198000, percentage: 95, heightPercentage: 96 },
  { planName: 'Enterprise', revenue: 84000, percentage: 55, heightPercentage: 56 },
];

const REPORT_PRODUCT_PLANS: PlanRevenueItem[] = [
  { planName: 'FB4 English', revenue: 384000, percentage: 58, heightPercentage: 58 },
  { planName: 'FB4 Hindi', revenue: 462000, percentage: 92, heightPercentage: 92 },
  { planName: 'Palmistry Scan', revenue: 98000, percentage: 44, heightPercentage: 44 },
  { planName: 'Bespoke Consult', revenue: 145000, percentage: 68, heightPercentage: 68 },
];

export const PlanRevenueCard: React.FC<PlanRevenueCardProps> = ({ plans }) => {
  const [viewMode, setViewMode] = useState<'benchmark' | 'products'>('benchmark');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hoveredPlan, setHoveredPlan] = useState<string | null>(null);

  const activePlans = plans || (viewMode === 'benchmark' ? SUBSCRIPTION_BENCHMARK_PLANS : REPORT_PRODUCT_PLANS);

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 flex flex-col justify-between relative">
      {/* Header and Dropdown */}
      <div className="flex items-center justify-between pb-4">
        <div>
          <h3 className="text-[16px] font-bold text-[#111827] tracking-tight">
            Plan Revenue
          </h3>
          <p className="text-[11.5px] font-medium text-[#64748b] mt-0.5">
            {viewMode === 'benchmark' ? 'Subscription Plans Performance' : 'Digital Product Revenue Breakdown'}
          </p>
        </div>

        {/* View Switcher Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-1.5 px-3 py-1 bg-white border border-[#e2e8f0] rounded-xl text-xs font-semibold text-[#475569] shadow-sm hover:bg-slate-50 transition-colors"
          >
            <span>{viewMode === 'benchmark' ? 'This Month' : 'Product Sales'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#64748b]" />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 top-8 z-50 w-52 bg-white rounded-xl shadow-xl border border-[#eef0f6] py-1 text-xs font-semibold text-[#334155] animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => {
                  setViewMode('benchmark');
                  setIsDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between"
              >
                <span>Subscription Benchmark</span>
                {viewMode === 'benchmark' && <Check className="w-3.5 h-3.5 text-[#7c3aed]" />}
              </button>
              <button
                onClick={() => {
                  setViewMode('products');
                  setIsDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between"
              >
                <span>Real Product Breakdown</span>
                {viewMode === 'products' && <Check className="w-3.5 h-3.5 text-[#7c3aed]" />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4 3D Rounded Gradient Columns Matching Reference */}
      <div className="h-[235px] flex items-end justify-between gap-4 px-2 pt-6">
        {activePlans.map((p) => {
          const isHovered = hoveredPlan === p.planName;

          return (
            <div
              key={p.planName}
              onMouseEnter={() => setHoveredPlan(p.planName)}
              onMouseLeave={() => setHoveredPlan(null)}
              className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer"
            >
              {/* Bar container with relative positioning for hover tooltip */}
              <div className="w-full relative flex items-end justify-center h-full">
                <div
                  className="w-full max-w-[48px] rounded-t-2xl bg-gradient-to-t from-[#7c3aed] via-[#8b5cf6] to-[#c4b5fd] shadow-lg shadow-purple-500/20 group-hover:shadow-purple-500/40 group-hover:scale-y-[1.03] transition-all duration-300 relative"
                  style={{ height: `${p.heightPercentage}%` }}
                />

                {/* Floating Tooltip */}
                {isHovered && (
                  <div className="absolute -top-12 z-40 bg-[#0f172a] text-white text-[11px] font-bold px-3 py-1.5 rounded-xl shadow-xl pointer-events-none whitespace-nowrap animate-in fade-in zoom-in-95 duration-150 border border-slate-700">
                    <div className="text-[10px] text-purple-300 font-medium">
                      {p.planName}
                    </div>
                    <div className="text-white font-extrabold">
                      ₹{p.revenue.toLocaleString('en-IN')}
                    </div>
                    {/* Tooltip Arrow */}
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-[#0f172a] rotate-45 border-r border-b border-slate-700" />
                  </div>
                )}
              </div>

              {/* Label Underneath */}
              <div className="mt-3 text-[12px] font-bold text-[#111827] text-center tracking-tight group-hover:text-[#7c3aed] transition-colors">
                {p.planName}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
