'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useApp, resolveActiveDateRange } from '../../../context/AppContext';
import { themeLabApi } from '../../../lib/api';
import { CustomerJourneyItem } from '../../../lib/types';
import { JourneyDetailDrawer } from '../../journeys/JourneyDetailDrawer';
import { exportToXLSX, exportToCSV } from '../../../utils/exportUtils';
import {
  Search,
  Users,
  Download,
  Phone,
  Mail,
  FileSpreadsheet,
  ArrowUpDown,
  Eye,
  CheckCircle2,
  XCircle,
  Sparkles,
  RefreshCw,
  IndianRupee,
  Bot,
} from 'lucide-react';

type CrmSegment = 'ALL' | 'CAPTURED' | 'VIP' | 'RECOVERED' | 'FAILED';

export const CustomerListView: React.FC = () => {
  const { globalSearch, dateRange, customDateRange } = useApp();
  const [journeys, setJourneys] = useState<CustomerJourneyItem[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [segment, setSegment] = useState<CrmSegment>('ALL');
  const [funnelFilter, setFunnelFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<'ltv' | 'name' | 'recent' | 'attempts'>('ltv');
  const [sortAsc, setSortAsc] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedJourney, setSelectedJourney] = useState<CustomerJourneyItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const pageSize = 25;

  const effectiveSearch = searchTerm || globalSearch || '';

  const loadCustomers = useCallback(async () => {
    setIsLoading(true);
    try {
      const { startDate, endDate } = resolveActiveDateRange(dateRange, customDateRange);
      const res = await themeLabApi.getJourneys({
        limit: 500,
        excludeTests: true,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setJourneys(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setJourneys([]);
    } finally {
      setIsLoading(false);
    }
  }, [dateRange, customDateRange]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const stats = useMemo(() => {
    const total = journeys.length;
    const paidList = journeys.filter((j) => j.final_status === 'CAPTURED');
    const failedList = journeys.filter((j) => j.final_status === 'FAILED');
    const vipList = journeys.filter(
      (j) => j.upgrade_status === 'CAPTURED' || j.upgrade_status === 'BUMP_CAPTURED',
    );
    const recoveredList = journeys.filter((j) => j.recovered_after_failure);
    const ltvSum = journeys.reduce((s, j) => s + Number(j.total_captured_revenue_inr || 0), 0);
    const avgLtv = paidList.length > 0 ? Math.round(ltvSum / paidList.length) : 0;
    const convPct = total > 0 ? ((paidList.length / total) * 100).toFixed(1) : '0.0';
    const funnels = Array.from(
      new Set(journeys.map((j) => j.landing_funnel || 'direct').filter(Boolean)),
    ).sort();

    return {
      total,
      paidCount: paidList.length,
      failedCount: failedList.length,
      vipCount: vipList.length,
      recoveredCount: recoveredList.length,
      ltvSum,
      avgLtv,
      convPct,
      recoveryPoolInr: failedList.length * 1499,
      funnels,
    };
  }, [journeys]);

  const filtered = useMemo(() => {
    const q = effectiveSearch.toLowerCase().trim();
    return journeys
      .filter((j) => {
        if (segment === 'CAPTURED' && j.final_status !== 'CAPTURED') return false;
        if (segment === 'FAILED' && j.final_status !== 'FAILED') return false;
        if (
          segment === 'VIP' &&
          j.upgrade_status !== 'CAPTURED' &&
          j.upgrade_status !== 'BUMP_CAPTURED'
        ) {
          return false;
        }
        if (segment === 'RECOVERED' && !j.recovered_after_failure) return false;
        if (funnelFilter !== 'ALL' && (j.landing_funnel || 'direct') !== funnelFilter) return false;

        if (!q) return true;
        return (
          (j.customer_name || '').toLowerCase().includes(q) ||
          (j.phone_number || '').toLowerCase().includes(q) ||
          (j.email_id || '').toLowerCase().includes(q) ||
          (j.unique_customer_id || '').toLowerCase().includes(q) ||
          (j.landing_funnel || '').toLowerCase().includes(q) ||
          (j.meta_campaign_name || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        let comp = 0;
        if (sortField === 'ltv') {
          comp = Number(a.total_captured_revenue_inr || 0) - Number(b.total_captured_revenue_inr || 0);
        } else if (sortField === 'attempts') {
          comp = (a.total_attempts_count || 0) - (b.total_attempts_count || 0);
        } else if (sortField === 'name') {
          comp = (a.customer_name || '').localeCompare(b.customer_name || '');
        } else {
          comp =
            new Date(a.last_attempt_at || 0).getTime() -
            new Date(b.last_attempt_at || 0).getTime();
        }
        return sortAsc ? comp : -comp;
      });
  }, [journeys, segment, funnelFilter, effectiveSearch, sortField, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const toggleSort = (f: typeof sortField) => {
    if (sortField === f) setSortAsc(!sortAsc);
    else {
      setSortField(f);
      setSortAsc(false);
    }
  };

  const buildExportRows = () =>
    filtered.map((j) => ({
      'Customer ID': j.unique_customer_id || j.journey_key,
      'Customer Name': j.customer_name,
      Phone: j.phone_number || '',
      Email: j.email_id || '',
      'Landing Funnel': j.landing_funnel ? `/${j.landing_funnel}` : 'direct',
      Language: j.report_language || '',
      Property: j.property_type || '',
      Direction: j.entrance_direction || '',
      'Final Status': j.final_status,
      'Total Attempts': j.total_attempts_count,
      'Failed Attempts': j.failed_attempts_count,
      'Upgrade Status': j.upgrade_status,
      'Lifetime Value (INR)': Number(j.total_captured_revenue_inr || 0),
      'Meta Campaign': j.meta_campaign_name || 'Direct',
      'Last Activity': j.last_attempt_at ? new Date(j.last_attempt_at).toLocaleString('en-IN') : '',
    }));

  return (
    <div className="space-y-6 min-w-0 w-full">
      {/* Executive 4-Card Color-Coded CRM KPI Strip (Click card to segment) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => {
            setSegment('ALL');
            setCurrentPage(1);
          }}
          className={`text-left bg-white rounded-2xl border border-indigo-100/90 border-t-[3px] border-t-[#4f46e5] p-5 shadow-theme-card hover:shadow-md transition-all ${
            segment === 'ALL' ? 'ring-2 ring-indigo-500/20' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-indigo-50 text-[#4f46e5] flex items-center justify-center">
                <Users className="w-3.5 h-3.5" />
              </span>
              Unique Customers
            </span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#4338ca] text-[11px] font-semibold">
              Deduplicated
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none font-bold tabular-nums tracking-[-0.02em] text-[#3730a3]">
            {stats.total.toLocaleString('en-IN')}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11.5px] text-[#475569] tabular-nums">
            <span>{stats.funnels.length} Active Funnels</span>
            <span className="font-medium text-[#4338ca]">View All →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setSegment('CAPTURED');
            setCurrentPage(1);
          }}
          className={`text-left bg-white rounded-2xl border border-emerald-100/90 border-t-[3px] border-t-[#10b981] p-5 shadow-theme-card hover:shadow-md transition-all ${
            segment === 'CAPTURED' ? 'ring-2 ring-emerald-500/25' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </span>
              Paid Buyers
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold tabular-nums">
              {stats.convPct}% Paid
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none font-bold tabular-nums tracking-[-0.02em] text-emerald-700">
            {stats.paidCount.toLocaleString('en-IN')}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11.5px] text-[#475569] tabular-nums">
            <span>{stats.recoveredCount} Self-Recovered</span>
            <span className="font-medium text-emerald-700">Filter Paid →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setSegment('VIP');
            setCurrentPage(1);
          }}
          className={`text-left bg-white rounded-2xl border border-violet-100/90 border-t-[3px] border-t-[#7c3aed] p-5 shadow-theme-card hover:shadow-md transition-all ${
            segment === 'VIP' ? 'ring-2 ring-violet-500/25' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-violet-50 text-[#7c3aed] flex items-center justify-center">
                <IndianRupee className="w-3.5 h-3.5" />
              </span>
              Cumulative LTV
            </span>
            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] text-[11px] font-semibold tabular-nums">
              Avg ₹{stats.avgLtv.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none font-bold tabular-nums tracking-[-0.02em] text-[#6d28d9]">
            ₹{Math.round(stats.ltvSum).toLocaleString('en-IN')}
          </div>
          <div className="mt-3 flex items-center justify-between text-[11.5px] text-[#475569] tabular-nums">
            <span>{stats.vipCount} VIP Upgraded Buyers</span>
            <span className="font-medium text-[#6d28d9]">Filter VIPs →</span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setSegment('FAILED');
            setCurrentPage(1);
          }}
          className={`text-left bg-white rounded-2xl border border-rose-100/90 border-t-[3px] border-t-[#f43f5e] p-5 shadow-theme-card hover:shadow-md transition-all ${
            segment === 'FAILED' ? 'ring-2 ring-rose-500/25' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                <Bot className="w-3.5 h-3.5" />
              </span>
              Recovery Pipeline
            </span>
            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-semibold tabular-nums">
              ₹{stats.recoveryPoolInr.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none font-bold tabular-nums tracking-[-0.02em] text-rose-600">
            {stats.failedCount} <span className="text-sm font-semibold text-[#475569]">Leads</span>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11.5px] text-[#475569]">
            <span>Failed Checkouts</span>
            <span className="font-medium text-rose-600">Filter Queue →</span>
          </div>
        </button>
      </div>

      {/* CRM Segment Bar + Funnel Filter + Search + Exports */}
      <div className="w-full min-w-0 bg-white rounded-2xl border border-[#eef0f6] p-4 shadow-theme-card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'ALL', label: `All (${stats.total})` },
                { id: 'CAPTURED', label: `Paid (${stats.paidCount})` },
                { id: 'VIP', label: `VIP / Upgraded (${stats.vipCount})` },
                { id: 'RECOVERED', label: `Recovered (${stats.recoveredCount})` },
                { id: 'FAILED', label: `Failed Only (${stats.failedCount})` },
              ] as { id: CrmSegment; label: string }[]
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSegment(s.id);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  segment === s.id
                    ? 'bg-[#7c3aed] text-white shadow-xs'
                    : 'bg-[#f8fafc] text-[#334155] border border-slate-200/80 hover:text-[#1e1b4b]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadCustomers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-semibold text-[#1e1b4b] hover:bg-slate-100"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#7c3aed]' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => exportToCSV(buildExportRows(), 'LeadPulse_Customers_CRM')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-semibold text-[#1e1b4b] hover:bg-slate-100"
            >
              <Download className="w-3.5 h-3.5 text-[#7c3aed]" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={() => exportToXLSX(buildExportRows(), 'LeadPulse_Customers_CRM')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1e1b4b] text-white text-xs font-semibold hover:bg-[#312e81]"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export Excel</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-[#334155] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search customer name, phone, email, ID, or Meta campaign..."
              className="pl-8 pr-3 py-2 w-full rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-medium text-[#0f172a] focus:outline-none focus:border-[#7c3aed]"
            />
          </div>

          <select
            value={funnelFilter}
            onChange={(e) => {
              setFunnelFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-semibold text-[#1e1b4b]"
          >
            <option value="ALL">All Landing Funnels</option>
            {stats.funnels.map((f) => (
              <option key={f} value={f}>
                /{f} Funnel
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Responsive Non-Clipping Customer Directory Table */}
      <div className="w-full min-w-0 bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 cursor-pointer" onClick={() => toggleSort('name')}>
                  <span className="inline-flex items-center gap-1">
                    Customer Identity <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-3">Contact</th>
                <th className="py-3 px-3">Funnel &amp; Vastu Profile</th>
                <th className="py-3 px-3 cursor-pointer" onClick={() => toggleSort('attempts')}>
                  <span className="inline-flex items-center gap-1">
                    Attempts <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right cursor-pointer" onClick={() => toggleSort('ltv')}>
                  <span className="inline-flex items-center gap-1">
                    LTV <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-3 cursor-pointer" onClick={() => toggleSort('recent')}>
                  <span className="inline-flex items-center gap-1">
                    Last Seen <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
                <th className="py-3 px-4 text-right">360°</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#334155] font-semibold">
                    Loading Customer 360 CRM directory...
                  </td>
                </tr>
              ) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#334155] font-semibold">
                    No customer profiles match your filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((c) => {
                  const ok = c.final_status === 'CAPTURED';
                  const hasUpg =
                    c.upgrade_status === 'CAPTURED' || c.upgrade_status === 'BUMP_CAPTURED';
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedJourney(c)}
                      className="hover:bg-[#f5f3ff]/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 max-w-[200px]">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#4f46e5] to-[#7c3aed] text-white font-semibold text-xs flex items-center justify-center shrink-0">
                            {(c.customer_name || 'C').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1e1b4b] truncate">
                              {c.customer_name}
                            </div>
                            <div className="text-[10.5px] font-mono text-[#475569] truncate">
                              {c.unique_customer_id || c.journey_key}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-[185px]">
                        <div className="tabular-nums font-semibold text-[#0f172a] flex items-center gap-1 truncate">
                          <Phone className="w-3 h-3 text-[#7c3aed] shrink-0" />
                          <span className="truncate">{c.phone_number || '—'}</span>
                        </div>
                        <div className="text-[11px] text-[#475569] flex items-center gap-1 truncate mt-0.5">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate">{c.email_id || '—'}</span>
                        </div>
                      </td>
                      <td className="py-3 px-3 max-w-[210px]">
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-md bg-violet-50 text-[#6d28d9] font-semibold text-[10.5px] shrink-0">
                            /{c.landing_funnel || 'direct'}
                          </span>
                          <span className="font-medium text-[#1e1b4b] truncate">
                            {c.report_language?.replace('Vastu Wheels ', '') || '—'}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#475569] truncate mt-0.5">
                          {[c.property_type, c.entrance_direction].filter(Boolean).join(' · ') || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[#334155]">
                        <span className="font-semibold text-[#0f172a]">{c.total_attempts_count}</span>{' '}
                        <span className="text-[#475569]">({c.failed_attempts_count} fail)</span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              ok
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {ok ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                            {c.final_status}
                          </span>
                          {hasUpg && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[9.5px]">
                              <Sparkles className="w-2.5 h-2.5" />
                              VIP
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-right tabular-nums font-bold text-[#0f172a]">
                        ₹{Number(c.total_captured_revenue_inr || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[#475569] font-medium tabular-nums">
                        {c.last_attempt_at
                          ? new Date(c.last_attempt_at).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedJourney(c);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-[#7c3aed] text-[#6d28d9] hover:text-white text-[11px] font-semibold transition-colors"
                        >
                          <Eye className="w-3 h-3" />
                          <span>360°</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-3.5 border-t border-slate-100 bg-[#f8fafc] flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#1e1b4b]">
          <span>
            Showing {filtered.length > 0 ? (safePage - 1) * pageSize + 1 : 0}–
            {Math.min(safePage * pageSize, filtered.length)} of {filtered.length} customers
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
            >
              Prev
            </button>
            <span className="tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      <JourneyDetailDrawer journey={selectedJourney} onClose={() => setSelectedJourney(null)} />
    </div>
  );
};
