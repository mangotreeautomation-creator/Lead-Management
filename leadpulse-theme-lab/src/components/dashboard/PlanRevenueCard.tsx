'use client';

import React, { useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { PlanRevenueItem } from '../../lib/types';

interface PlanRevenueCardProps {
  plans?: PlanRevenueItem[];
}

const ZERO_PLANS: PlanRevenueItem[] = [
  { planName: 'Base Report', revenue: 0, percentage: 0, heightPercentage: 10 },
  { planName: 'Base + Upgrade', revenue: 0, percentage: 0, heightPercentage: 10 },
  { planName: 'Bump Add-on', revenue: 0, percentage: 0, heightPercentage: 10 },
];

export const PlanRevenueCard: React.FC<PlanRevenueCardProps> = ({ plans }) => {
  const [viewMode, setViewMode] = useState<'products' | 'share'>('products');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [hoveredPlan, setHoveredPlan] = useState<string | null>(null);

  const activePlans = plans && plans.length > 0 ? plans : ZERO_PLANS;

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 flex flex-col justify-between relative h-full">
      {/* Header and Dropdown */}
      <div className="flex items-center justify-between pb-3">
        <div>
          <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight">
            Plan Revenue
          </h3>
          <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
            {viewMode === 'products' ? 'Offer & Upgrade Revenue Mix' : 'Share of Captured Revenue (%)'}
          </p>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-1.5 px-3 py-1 bg-white border border-[#e2e8f0] rounded-xl text-xs font-semibold text-[#475569] shadow-xs hover:bg-slate-50 transition-colors"
          >
            <span>{viewMode === 'products' ? 'This Month' : 'Revenue %'}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#334155]" />
          </button>

          {isDropdownOpen && (
            <div className="absolute right-0 top-8 z-50 w-48 bg-white rounded-xl shadow-xl border border-[#eef0f6] py-1 text-xs font-semibold text-[#334155]">
              <button
                type="button"
                onClick={() => {
                  setViewMode('products');
                  setIsDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between"
              >
                <span>Product Revenue (₹)</span>
                {viewMode === 'products' && <Check className="w-3.5 h-3.5 text-[#7c3aed]" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('share');
                  setIsDropdownOpen(false);
                }}
                className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between"
              >
                <span>Revenue Share (%)</span>
                {viewMode === 'share' && <Check className="w-3.5 h-3.5 text-[#7c3aed]" />}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Rounded 3D Gradient Columns Matching Original Reference */}
      <div className="h-[310px] flex items-end justify-between gap-3 px-2 pt-8">
        {activePlans.map((p) => {
          const isHovered = hoveredPlan === p.planName;
          const barPct =
            viewMode === 'share'
              ? Math.max(16, Math.round(p.percentage || 0))
              : Math.max(18, Math.round(p.heightPercentage || 0));

          return (
            <div
              key={p.planName}
              onMouseEnter={() => setHoveredPlan(p.planName)}
              onMouseLeave={() => setHoveredPlan(null)}
              className="flex-1 flex flex-col items-center h-full justify-end group cursor-pointer min-w-0"
            >
              <div className="w-full relative flex items-end justify-center h-full">
                <div
                  className="w-full max-w-[48px] rounded-t-2xl bg-gradient-to-t from-[#7c3aed] via-[#8b5cf6] to-[#c4b5fd] shadow-lg shadow-purple-500/20 group-hover:shadow-purple-500/40 group-hover:scale-y-[1.03] transition-all duration-300 relative"
                  style={{ height: `${barPct}%` }}
                />

                {isHovered && (
                  <div className="absolute -top-12 z-40 bg-[#0f172a] text-white text-[11px] font-semibold px-3 py-1.5 rounded-xl shadow-xl pointer-events-none whitespace-nowrap border border-slate-700">
                    <div className="text-[10px] text-purple-300 font-medium">{p.planName}</div>
                    <div className="text-white font-bold tabular-nums">
                      ₹{p.revenue.toLocaleString('en-IN')} ({p.percentage}%)
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-2.5 text-[11.5px] font-semibold text-[#1e1b4b] text-center tracking-tight group-hover:text-[#7c3aed] transition-colors truncate w-full">
                {p.planName}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
