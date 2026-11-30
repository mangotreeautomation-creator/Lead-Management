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

  // Historical trend bar details with real period timestamps & values
  const revenueDetails: MiniBarDetail[] = [
    { period: 'Week 1 (Oct 01 - 07)', value: '₹98,400', previousValue: '₹88,200', change: '+11.5%', height: 42 },
    { period: 'Week 2 (Oct 08 - 14)', value: '₹1,84,200', previousValue: '₹98,400', change: '+87.2%', height: 92 },
    { period: 'Week 3 (Oct 15 - 21)', value: '₹42,500', previousValue: '₹1,84,200', change: '-76.9%', height: 16 },
    { period: 'Week 4 (Oct 22 - 29)', value: '₹1,54,810', previousValue: '₹42,500', change: '+264.2%', height: 54 },
  ];

  const rateDetails: MiniBarDetail[] = [
    { period: 'Week 1 (Oct 01 - 07)', value: '71.2%', previousValue: '70.8%', change: '+0.4%', height: 38 },
    { period: 'Week 2 (Oct 08 - 14)', value: '78.5%', previousValue: '71.2%', change: '+7.3%', height: 86 },
    { period: 'Week 3 (Oct 15 - 21)', value: '68.4%', previousValue: '78.5%', change: '-10.1%', height: 22 },
    { period: 'Week 4 (Oct 22 - 29)', value: '72.0%', previousValue: '68.4%', change: '+3.6%', height: 50 },
  ];

  const customersDetails: MiniBarDetail[] = [
    { period: 'Week 1 (Oct 01 - 07)', value: '142 Cust.', previousValue: '128', change: '+10.9%', height: 36 },
    { period: 'Week 2 (Oct 08 - 14)', value: '254 Cust.', previousValue: '142', change: '+78.8%', height: 90 },
    { period: 'Week 3 (Oct 15 - 21)', value: '68 Cust.', previousValue: '254', change: '-73.2%', height: 18 },
    { period: 'Week 4 (Oct 22 - 29)', value: '156 Cust.', previousValue: '68', change: '+129.4%', height: 52 },
  ];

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
            <div className="text-[27px] font-extrabold text-[#111827] tracking-tight leading-none group-hover:text-[#7c3aed] transition-colors">
              {kpis.grossCapturedRevenue.formatted}
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50/90 px-2 py-0.5 rounded-full">
              <ArrowUp className="w-3 h-3 stroke-[2.8]" />
              <span>+{kpis.grossCapturedRevenue.changePercentage}%</span>
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <MiniBarChart bars={kpis.grossCapturedRevenue.trendBars || [42, 92, 16, 54]} details={revenueDetails} variant="green" />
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
            <div className="text-[27px] font-extrabold text-[#111827] tracking-tight leading-none group-hover:text-amber-600 transition-colors">
              {kpis.paymentSuccessRate.formatted}
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-rose-500 bg-rose-50/90 px-2 py-0.5 rounded-full">
              <ArrowDownRight className="w-3 h-3 stroke-[2.8]" />
              <span>{kpis.paymentSuccessRate.changePercentage}%</span>
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <MiniBarChart bars={kpis.paymentSuccessRate.trendBars || [38, 86, 22, 50]} details={rateDetails} variant="orange" />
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
            <div className="text-[27px] font-extrabold text-[#111827] tracking-tight leading-none group-hover:text-[#7c3aed] transition-colors">
              {kpis.totalCustomers.formatted}
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 bg-emerald-50/90 px-2 py-0.5 rounded-full">
              <ArrowUp className="w-3 h-3 stroke-[2.8]" />
              <span>+{kpis.totalCustomers.changePercentage}%</span>
            </div>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <MiniBarChart bars={kpis.totalCustomers.trendBars || [36, 90, 18, 52]} details={customersDetails} variant="green" />
          </div>
        </div>
      </div>
    </div>
  );
};
