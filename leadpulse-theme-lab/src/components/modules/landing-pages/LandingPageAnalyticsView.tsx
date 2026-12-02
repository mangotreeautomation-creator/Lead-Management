'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { themeLabApi } from '../../../lib/api';
import { exportToXLSX } from '../../../utils/exportUtils';
import { Globe, Download, RefreshCw, Sparkles, CheckCircle2, XCircle } from 'lucide-react';

export const LandingPageAnalyticsView: React.FC = () => {
  const [funnels, setFunnels] = useState<any[]>([]);
  const [languages, setLanguages] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await themeLabApi.getJourneyAnalytics({ excludeTests: true });
      setFunnels(Array.isArray(res?.funnels) ? res.funnels : []);
      setLanguages(Array.isArray(res?.languages) ? res.languages : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExport = () => {
    exportToXLSX(
      funnels.map((f) => ({
        'Landing Route': `/${f.funnel}`,
        'Total Customers': f.journeys,
        Captured: f.captured,
        'Failed Only': f.failed_only,
        'Conversion Rate (%)': f.journeys > 0 ? ((f.captured / f.journeys) * 100).toFixed(1) : '0.0',
        'Upgraded Buyers': f.upgraded,
        'Revenue (INR)': Math.round(f.revenue || 0),
        'AOV (INR)': f.captured > 0 ? Math.round(f.revenue / f.captured) : 0,
      })),
      'Landing_Page_Funnel_Analytics',
    );
  };

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-[#e2e8f0] p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#0f172a]">
            Active Landing Page Funnels ({funnels.length})
          </h3>
          <p className="text-xs text-[#334155]">
            Live conversion, upgrade attach rate, and ticket size across every Razorpay notes route
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0f172a] text-white text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Funnel Report (.xlsx)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {funnels.map((f) => {
          const conv = f.journeys > 0 ? ((f.captured / f.journeys) * 100).toFixed(1) : '0.0';
          const upgRate = f.captured > 0 ? ((f.upgraded / f.captured) * 100).toFixed(1) : '0.0';
          const aov = f.captured > 0 ? Math.round(f.revenue / f.captured) : 0;
          return (
            <div
              key={f.funnel}
              className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#ede9fe] text-[#7c3aed] font-semibold text-sm">
                  <Globe className="w-4 h-4" />/{f.funnel}
                </span>
                <span className="tabular-nums font-bold text-lg text-[#0f172a]">
                  ₹{Math.round(f.revenue || 0).toLocaleString('en-IN')}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs pt-1">
                <div className="p-2.5 rounded-xl bg-[#f8fafc] border border-[#f1f5f9]">
                  <span className="text-[10px] font-bold text-[#334155] block">Customers</span>
                  <span className="tabular-nums font-semibold text-[#0f172a]">{f.journeys}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                  <span className="text-[10px] font-bold text-emerald-700 block">Conv %</span>
                  <span className="tabular-nums font-semibold text-emerald-800">{conv}%</span>
                </div>
                <div className="p-2.5 rounded-xl bg-purple-50/70 border border-purple-100">
                  <span className="text-[10px] font-bold text-[#7c3aed] block">AOV</span>
                  <span className="tabular-nums font-semibold text-[#7c3aed]">
                    ₹{aov.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569] pt-1 border-t border-[#f1f5f9]">
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {f.captured} Paid
                </span>
                <span className="inline-flex items-center gap-1 text-rose-700">
                  <XCircle className="w-3.5 h-3.5" /> {f.failed_only} Failed
                </span>
                <span className="inline-flex items-center gap-1 text-[#7c3aed]">
                  <Sparkles className="w-3.5 h-3.5" /> {f.upgraded} Upgrades ({upgRate}%)
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Report Language Table */}
      <div className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-xs">
        <h4 className="text-sm font-semibold text-[#0f172a] mb-3">
          Report Language Performance Breakdown
        </h4>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f8fafc] uppercase text-[10.5px] font-semibold text-[#475569] border-b border-[#e2e8f0]">
              <tr>
                <th className="py-2.5 px-4">Language</th>
                <th className="py-2.5 px-4 text-right">Journeys</th>
                <th className="py-2.5 px-4 text-right">Captured</th>
                <th className="py-2.5 px-4 text-right">Upgrades</th>
                <th className="py-2.5 px-4 text-right">Conversion %</th>
                <th className="py-2.5 px-4 text-right">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {languages.map((l) => (
                <tr key={l.language} className="hover:bg-[#f8faff]">
                  <td className="py-2.5 px-4 font-bold text-[#0f172a]">{l.language}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums">{l.journeys}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-bold text-emerald-700">
                    {l.captured}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-[#7c3aed]">{l.upgraded}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-bold">
                    {l.journeys > 0 ? ((l.captured / l.journeys) * 100).toFixed(1) : '0.0'}%
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold">
                    ₹{Math.round(l.revenue || 0).toLocaleString('en-IN')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
