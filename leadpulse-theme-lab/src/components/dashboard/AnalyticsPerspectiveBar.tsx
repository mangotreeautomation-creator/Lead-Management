'use client';

import React from 'react';
import { useApp } from '../../context/AppContext';
import { Layers, Globe, CreditCard, ChevronRight, ShieldCheck } from 'lucide-react';

export const AnalyticsPerspectiveBar: React.FC = () => {
  const {
    perspectiveTab,
    setPerspectiveTab,
    selectedCompany,
    selectedVertical,
  } = useApp();

  const companyLabel =
    selectedCompany === 'GLOBALINCH'
      ? 'GlobalInch'
      : selectedCompany === 'VASTU_SHIKHAR'
      ? 'Vastu Shikhar'
      : selectedCompany === 'MANGO_TREE'
      ? 'Mango Tree Technology'
      : 'All Companies';

  const categoryLabel =
    selectedVertical === 'ALL'
      ? 'All Categories'
      : selectedVertical === 'VASTU_REPORT'
      ? 'Vastu Wheel Report'
      : selectedVertical === 'PALMISTRY'
      ? 'Palmistry'
      : selectedVertical.toString().replace(/_/g, ' ');

  return (
    <div className="bg-white rounded-2xl p-2.5 px-4 border border-[#eef0f6] shadow-theme-card flex flex-col md:flex-row items-center justify-between gap-3 select-none">
      {/* Three Functional Analytics Workspace Tabs */}
      <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
        {/* Tab 1: All Unified Overview */}
        <button
          type="button"
          onClick={() => setPerspectiveTab('ALL')}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            perspectiveTab === 'ALL'
              ? 'bg-[#7c3aed] text-white shadow-md shadow-purple-500/20'
              : 'text-[#64748b] hover:text-[#1e293b] hover:bg-slate-50'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>All Unified Overview</span>
        </button>

        {/* Tab 2: Meta Ads Intelligence */}
        <button
          type="button"
          onClick={() => setPerspectiveTab('META')}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            perspectiveTab === 'META'
              ? 'bg-[#2563eb] text-white shadow-md shadow-blue-500/20'
              : 'text-[#64748b] hover:text-[#1e293b] hover:bg-slate-50'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Meta Ads Intelligence</span>
          <span className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded-md ${
            perspectiveTab === 'META' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-600'
          }`}>
            META API
          </span>
        </button>

        {/* Tab 3: Razorpay Financial Gateway */}
        <button
          type="button"
          onClick={() => setPerspectiveTab('RAZORPAY')}
          className={`flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
            perspectiveTab === 'RAZORPAY'
              ? 'bg-[#059669] text-white shadow-md shadow-emerald-500/20'
              : 'text-[#64748b] hover:text-[#1e293b] hover:bg-slate-50'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Razorpay Financial Gateway</span>
          <span className={`text-[9.5px] font-mono px-1.5 py-0.2 rounded-md ${
            perspectiveTab === 'RAZORPAY' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-600'
          }`}>
            SETTLEMENTS
          </span>
        </button>
      </div>

      {/* Active Scope Badge */}
      <div className="flex items-center gap-2 text-xs font-semibold text-[#64748b] shrink-0">
        <span className="hidden sm:inline">Active Scope:</span>
        <div className="inline-flex items-center gap-1.5 bg-[#f8fafc] border border-[#eef0f6] px-3 py-1 rounded-xl text-[#1e293b] text-xs font-bold">
          <span>{companyLabel}</span>
          <ChevronRight className="w-3 h-3 text-[#94a3b8]" />
          <span className="text-[#7c3aed]">{categoryLabel}</span>
        </div>
      </div>
    </div>
  );
};
