'use client';

import React from 'react';
import { useApp } from '../../context/AppContext';
import { Layers, Globe, CreditCard } from 'lucide-react';

export const AnalyticsPerspectiveBar: React.FC = () => {
  const {
    perspectiveTab,
    setPerspectiveTab,
  } = useApp();

  return (
    <div className="bg-white rounded-2xl p-2 border border-[#eef0f6] shadow-theme-card inline-flex items-center w-fit max-w-full select-none">
      {/* Three Functional Analytics Workspace Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto">
        {/* Tab 1: All Unified Overview */}
        <button
          type="button"
          onClick={() => setPerspectiveTab('ALL')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold transition-all whitespace-nowrap cursor-pointer ${perspectiveTab === 'ALL'
            ? 'bg-[#7c3aed] text-white shadow-md shadow-purple-500/20'
            : 'text-[#334155] hover:text-[#0f172a] hover:bg-slate-50'
            }`}
        >
          <Layers className="w-4 h-4" />
          <span>All Unified Overview</span>
        </button>

        {/* Tab 2: Meta Ads Intelligence */}
        <button
          type="button"
          onClick={() => setPerspectiveTab('META')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold transition-all whitespace-nowrap cursor-pointer ${perspectiveTab === 'META'
            ? 'bg-[#2563eb] text-white shadow-md shadow-blue-500/20'
            : 'text-[#334155] hover:text-[#0f172a] hover:bg-slate-50'
            }`}
        >
          <Globe className="w-4 h-4" />
          <span>Meta Ads Intelligence</span>
          <span className={`text-[10.5px] font-bold tabular-nums px-2 py-0.5 rounded-md ${perspectiveTab === 'META' ? 'bg-white/20 text-white' : 'bg-blue-50 text-blue-600'
            }`}>
            META API
          </span>
        </button>

        {/* Tab 3: Razorpay Financial Gateway */}
        <button
          type="button"
          onClick={() => setPerspectiveTab('RAZORPAY')}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold transition-all whitespace-nowrap cursor-pointer ${perspectiveTab === 'RAZORPAY'
            ? 'bg-[#059669] text-white shadow-md shadow-emerald-500/20'
            : 'text-[#334155] hover:text-[#0f172a] hover:bg-slate-50'
            }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>Razorpay Financial Gateway</span>
          <span className={`text-[10.5px] font-bold tabular-nums px-2 py-0.5 rounded-md ${perspectiveTab === 'RAZORPAY' ? 'bg-white/20 text-white' : 'bg-emerald-50 text-emerald-600'
            }`}>
            SETTLEMENTS
          </span>
        </button>
      </div>
    </div>
  );
};
