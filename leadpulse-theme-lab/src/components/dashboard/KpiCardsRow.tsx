'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Layers, Users, MoreHorizontal, ArrowUp, ArrowDownRight, Check, FileDown, Copy, BarChart3 } from 'lucide-react';
import { DashboardKPIs } from '../../lib/types';
import { MiniBarChart, MiniBarDetail } from './MiniBarChart';

interface KpiCardsRowProps {
  kpis: DashboardKPIs;
  onFilterStatus?: (status: string) => void;
  onNavigateAnalytics?: () => void;
}

export const KpiCardsRow: React.FC<KpiCardsRowProps> = ({
  kpis,
  onFilterStatus,
  onNavigateAnalytics,
}) => {
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [copiedMetric, setCopiedMetric] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setActiveMenu(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleCopy = (label: string, value: string) => {
    navigator.clipboard.writeText(`${label}: ${value}`);
    setCopiedMetric(label);
    setTimeout(() => {
      setCopiedMetric(null);
      setActiveMenu(null);
    }, 1800);
  };

  const handleExportSummaryCSV = (title: string, value: string, change: number) => {
    const csvContent = `data:text/csv;charset=utf-8,Metric,Value,Period Change\n"${title}","${value}","${change}%"`;
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', `${title.replace(/\s+/g, '_').toLowerCase()}_summary.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setActiveMenu(null);
  };

  const buildTrendDetails = (bars: number[], unit: 'inr' | 'num'): MiniBarDetail[] => {
    const safeBars = bars && bars.length === 4 ? bars : [0, 0, 0, 0];
    const maxVal = Math.max(1, ...safeBars);
    return safeBars.map((val, idx) => ({
      period: unit === 'inr' ? `Recent Day ${idx + 1}` : ['Total', 'Captured', 'Recovered', 'Upgraded'][idx] || `Metric ${idx + 1}`,
      value: unit === 'inr' ? `₹${Math.round(val).toLocaleString('en-IN')}` : val.toLocaleString('en-IN'),
      previousValue: '—',
      change: 'Live',
      height: Math.max(12, Math.round((val / maxVal) * 90)),
    }));
  };

  const revenueDetails: MiniBarDetail[] = buildTrendDetails(kpis.grossCapturedRevenue.trendBars, 'inr');
  const rateDetails: MiniBarDetail[] = buildTrendDetails(kpis.paymentSuccessRate.trendBars, 'num');
  const customersDetails: MiniBarDetail[] = buildTrendDetails(kpis.totalCustomers.trendBars, 'num');

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
      {/* Toast Notification */}
      {copiedMetric && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#111827] text-white px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 text-xs font-semibold animate-in fade-in slide-in-from-bottom duration-200">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>Copied {copiedMetric} value to clipboard!</span>
        </div>
      )}

      {/* 1. Gross Captured Revenue Card */}
      <div
        className="bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 flex flex-col justify-between relative group cursor-pointer"
        onClick={() => onFilterStatus?.('CONVERTED')}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-[#111827]">
            <Layers className="w-4 h-4 text-[#111827] stroke-[2.2]" />
            <span className="text-[13.5px] font-bold tracking-tight">
              Gross Captured Revenue
            </span>
          </div>

          {/* Three-Dot Options Dropdown */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Options"
              onClick={() => setActiveMenu(activeMenu === 'revenue' ? null : 'revenue')}
              className="text-[#94a3b8] hover:text-[#475569] p-1 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {activeMenu === 'revenue' && (
              <div
                ref={menuRef}
                className="absolute right-0 top-7 z-50 w-48 bg-white rounded-xl shadow-xl border border-[#eef0f6] py-1 text-xs font-semibold text-[#334155] animate-in fade-in zoom-in-95 duration-150"
              >
                <button
                  onClick={() => {
                    onNavigateAnalytics?.();
                    setActiveMenu(null);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#7c3aed]" />
                  <span>View Detailed Analytics</span>
                </button>
                <button
                  onClick={() => handleExportSummaryCSV('Gross Captured Revenue', kpis.grossCapturedRevenue.formatted, kpis.grossCapturedRevenue.changePercentage)}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#64748b]" />
                  <span>Export Metric CSV</span>
                </button>
                <button
                  onClick={() => handleCopy('Gross Captured Revenue', kpis.grossCapturedRevenue.formatted)}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <Copy className="w-3.5 h-3.5 text-[#64748b]" />
                  <span>Copy Metric Value</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-end justify-between mt-5">
          <div>
            <div className="text-[28px] font-bold tabular-nums tabular-nums text-[#0f172a] tracking-tight leading-none group-hover:text-violet-700 transition-colors">
              {kpis.grossCapturedRevenue.formatted}
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2.5 py-0.5 rounded-full">
              <ArrowUp className="w-3 h-3 stroke-[2.5]" />
              <span>Live Gateway</span>
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <MiniBarChart bars={revenueDetails.map((d) => d.height)} details={revenueDetails} variant="green" />
          </div>
        </div>
      </div>

      {/* 2. Payment Success Rate Card */}
      <div
        className="bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 flex flex-col justify-between relative group cursor-pointer"
        onClick={() => onFilterStatus?.('ALL')}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-[#111827]">
            <div className="w-4 h-4 rounded-full border-2 border-[#111827] flex items-center justify-center text-[9px] font-extrabold leading-none">
              %
            </div>
            <span className="text-[13.5px] font-bold tracking-tight">
              Payment Success Rate
            </span>
          </div>

          {/* Three-Dot Options Dropdown */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Options"
              onClick={() => setActiveMenu(activeMenu === 'rate' ? null : 'rate')}
              className="text-[#94a3b8] hover:text-[#475569] p-1 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {activeMenu === 'rate' && (
              <div
                ref={menuRef}
                className="absolute right-0 top-7 z-50 w-48 bg-white rounded-xl shadow-xl border border-[#eef0f6] py-1 text-xs font-semibold text-[#334155] animate-in fade-in zoom-in-95 duration-150"
              >
                <button
                  onClick={() => {
                    onNavigateAnalytics?.();
                    setActiveMenu(null);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#7c3aed]" />
                  <span>View Detailed Analytics</span>
                </button>
                <button
                  onClick={() => handleExportSummaryCSV('Payment Success Rate', kpis.paymentSuccessRate.formatted, kpis.paymentSuccessRate.changePercentage)}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#64748b]" />
                  <span>Export Metric CSV</span>
                </button>
                <button
                  onClick={() => handleCopy('Payment Success Rate', kpis.paymentSuccessRate.formatted)}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <Copy className="w-3.5 h-3.5 text-[#64748b]" />
                  <span>Copy Metric Value</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-end justify-between mt-5">
          <div>
            <div className="text-[28px] font-bold tabular-nums tabular-nums text-[#0f172a] tracking-tight leading-none group-hover:text-amber-600 transition-colors">
              {kpis.paymentSuccessRate.formatted}
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200/70 px-2.5 py-0.5 rounded-full">
              <span>Journey Conversion</span>
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <MiniBarChart bars={rateDetails.map((d) => d.height)} details={rateDetails} variant="orange" />
          </div>
        </div>
      </div>

      {/* 3. Total Customers Card */}
      <div
        className="bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 flex flex-col justify-between relative group cursor-pointer"
        onClick={() => onFilterStatus?.('ALL')}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-[#111827]">
            <Users className="w-4 h-4 text-[#111827] stroke-[2.2]" />
            <span className="text-[13.5px] font-bold tracking-tight">
              Total Customers
            </span>
          </div>

          {/* Three-Dot Options Dropdown */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              aria-label="Options"
              onClick={() => setActiveMenu(activeMenu === 'customers' ? null : 'customers')}
              className="text-[#94a3b8] hover:text-[#475569] p-1 rounded-lg hover:bg-slate-50 transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>

            {activeMenu === 'customers' && (
              <div
                ref={menuRef}
                className="absolute right-0 top-7 z-50 w-48 bg-white rounded-xl shadow-xl border border-[#eef0f6] py-1 text-xs font-semibold text-[#334155] animate-in fade-in zoom-in-95 duration-150"
              >
                <button
                  onClick={() => {
                    onNavigateAnalytics?.();
                    setActiveMenu(null);
                  }}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-[#7c3aed]" />
                  <span>View Detailed Analytics</span>
                </button>
                <button
                  onClick={() => handleExportSummaryCSV('Total Customers', kpis.totalCustomers.formatted, kpis.totalCustomers.changePercentage)}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#64748b]" />
                  <span>Export Metric CSV</span>
                </button>
                <button
                  onClick={() => handleCopy('Total Customers', kpis.totalCustomers.formatted)}
                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2"
                >
                  <Copy className="w-3.5 h-3.5 text-[#64748b]" />
                  <span>Copy Metric Value</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-end justify-between mt-5">
          <div>
            <div className="text-[28px] font-bold tabular-nums tabular-nums text-[#0f172a] tracking-tight leading-none group-hover:text-violet-700 transition-colors">
              {kpis.totalCustomers.formatted}
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-violet-700 bg-violet-50 border border-violet-200/70 px-2.5 py-0.5 rounded-full">
              <span>1 Row = 1 Journey</span>
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <MiniBarChart bars={customersDetails.map((d) => d.height)} details={customersDetails} variant="green" />
          </div>
        </div>
      </div>
    </div>
  );
};
