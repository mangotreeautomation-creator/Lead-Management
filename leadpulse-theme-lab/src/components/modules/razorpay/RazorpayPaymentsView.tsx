'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp, resolveActiveDateRange } from '../../../context/AppContext';
import { themeLabApi } from '../../../lib/api';
import { exportToXLSX } from '../../../utils/exportUtils';
import { MiniBarChart, MiniBarDetail } from '../../dashboard/MiniBarChart';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { TableLoadingOverlay, ServerPaginationFooter } from '../../ui/TableLoadingOverlay';
import { RazorpaySettlementTrendCard } from './RazorpaySettlementTrendCard';
import { RazorpayFeeWaterfallCard } from './RazorpayFeeWaterfallCard';
import { RazorpayMethodFailureGrid } from './RazorpayMethodFailureGrid';
import {
  CheckCircle2,
  XCircle,
  Download,
  Search,
  RefreshCw,
  AlertTriangle,
  Receipt,
  IndianRupee,
  Wallet,
  ShieldCheck,
} from 'lucide-react';

function buildWeeklyDetails(
  series: any[],
  accessor: (d: any) => number,
  formatter: (sum: number) => string,
): MiniBarDetail[] {
  if (!series.length) {
    return [
      { period: 'Wk 1', value: formatter(0), height: 25 },
      { period: 'Wk 2', value: formatter(0), height: 25 },
      { period: 'Wk 3', value: formatter(0), height: 25 },
      { period: 'Wk 4', value: formatter(0), height: 25 },
    ];
  }
  const buckets = [0, 0, 0, 0];
  const chunkSize = Math.max(1, Math.ceil(series.length / 4));
  series.forEach((pt, idx) => {
    const bIdx = Math.min(3, Math.floor(idx / chunkSize));
    buckets[bIdx] += accessor(pt);
  });
  const maxB = Math.max(1, ...buckets);
  return buckets.map((val, i) => ({
    period: `Wk ${i + 1}`,
    value: formatter(val),
    height: Math.max(16, Math.round((val / maxB) * 95)),
  }));
}

export const RazorpayPaymentsView: React.FC = () => {
  const { globalSearch, dateRange, customDateRange } = useApp();
  const [statusTab, setStatusTab] = useState<'ALL' | 'captured' | 'failed'>('ALL');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [excludeTests, setExcludeTests] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [rows, setRows] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [analytics, setAnalytics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalRows, setTotalRows] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const effectiveSearch = searchTerm || globalSearch || '';

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(effectiveSearch), 220);
    return () => clearTimeout(t);
  }, [effectiveSearch]);

  useEffect(() => {
    setPage(1);
  }, [statusTab, methodFilter, debouncedSearch, excludeTests, dateRange, customDateRange]);

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const { startDate, endDate } = resolveActiveDateRange(dateRange, customDateRange);
      const [rawRes, aRes] = await Promise.all([
        themeLabApi.getRawRazorpayPayments({
          status: statusTab,
          method: methodFilter,
          search: debouncedSearch || undefined,
          excludeTests,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          page,
          limit: pageSize,
        }),
        themeLabApi.getJourneyAnalytics({
          excludeTests,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
      ]);
      setRows(Array.isArray(rawRes?.data) ? rawRes.data : []);
      setSummary(rawRes?.summary || {});
      setTotalRows(Number(rawRes?.pagination?.total ?? rawRes?.summary?.total_payments ?? 0));
      setTotalPages(Math.max(1, Number(rawRes?.pagination?.totalPages || 1)));
      setAnalytics(aRes || null);
    } catch {
      setHasError(true);
      setRows([]);
      setSummary({});
      setTotalRows(0);
      setTotalPages(1);
      setAnalytics(null);
    } finally {
      setIsLoading(false);
    }
  }, [statusTab, methodFilter, debouncedSearch, excludeTests, dateRange, customDateRange, page, pageSize]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const gross = Number(summary.gross_captured_inr || 0);
  const fee = Number(summary.total_fee_inr || 0);
  const tax = Number(summary.total_tax_inr || 0);
  const refunded = Number(summary.refunded_inr || 0);
  const totalFeeTax = fee + tax;
  const net = Math.max(0, gross - totalFeeTax - refunded);
  const totalAttempts = Number(summary.total_payments || 0);
  const capturedCount = Number(summary.captured_count || 0);
  const failedCount = Number(summary.failed_count || 0);
  const authRate = totalAttempts > 0 ? ((capturedCount / totalAttempts) * 100).toFixed(1) : '0.0';
  const netMarginPct = gross > 0 ? ((net / gross) * 100).toFixed(1) : '0.0';
  const effectiveTdr = gross > 0 ? ((totalFeeTax / gross) * 100).toFixed(2) : '0.00';

  const dailySeries: any[] = Array.isArray(analytics?.dailySeries) ? analytics.dailySeries : [];
  const methods: any[] = Array.isArray(analytics?.methods) ? analytics.methods : [];
  const failureReasons: any[] = Array.isArray(analytics?.failureReasons) ? analytics.failureReasons : [];
  const hourlyTrend: any[] = Array.isArray(analytics?.hourlyTrend) ? analytics.hourlyTrend : [];

  const grossBars = useMemo(
    () =>
      buildWeeklyDetails(
        dailySeries,
        (d) => Number(d.revenue || 0),
        (s) => `₹${Math.round(s).toLocaleString('en-IN')}`,
      ),
    [dailySeries],
  );
  const netBars = useMemo(
    () =>
      buildWeeklyDetails(
        dailySeries,
        (d) => Math.max(0, Number(d.revenue || 0) - Number(d.gateway_cost || 0)),
        (s) => `₹${Math.round(s).toLocaleString('en-IN')}`,
      ),
    [dailySeries],
  );
  const feeBars = useMemo(
    () =>
      buildWeeklyDetails(
        dailySeries,
        (d) => Number(d.gateway_cost || 0),
        (s) => `₹${Math.round(s).toLocaleString('en-IN')}`,
      ),
    [dailySeries],
  );
  const failBars = useMemo(
    () =>
      buildWeeklyDetails(
        dailySeries,
        (d) => Number(d.failed_txns || 0),
        (s) => `${Math.round(s)} Failed`,
      ),
    [dailySeries],
  );

  const safePage = Math.min(page, totalPages);
  const visibleRows = rows;

  const handleMethodSelect = (m: string) => {
    setMethodFilter(m);
    setPage(1);
  };

  const handleExport = async () => {
    const { startDate, endDate } = resolveActiveDateRange(dateRange, customDateRange);
    const fullRes = await themeLabApi.getRawRazorpayPayments({
      status: statusTab,
      method: methodFilter,
      search: debouncedSearch || undefined,
      excludeTests,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      page: 1,
      limit: 10000,
    });
    const exportSource: any[] = Array.isArray(fullRes?.data) ? fullRes.data : rows;
    const out = exportSource.map((r) => ({
      'Payment ID': r.razorpay_payment_id,
      'Order ID': r.order_id,
      Status: (r.status || '').toUpperCase(),
      'Amount (INR)': Number(r.amount_inr || 0),
      'Fee (INR)': Number(r.fee || 0) / 100,
      'GST Tax (INR)': Number(r.tax || 0) / 100,
      Method: (r.method || '').toUpperCase(),
      'VPA / Bank': r.vpa || r.bank || r.wallet || '',
      Customer: r.notes?.name || r.notes?.full_name || '',
      Contact: r.contact || r.notes?.phone || r.notes?.phone_number || '',
      Email: r.email || '',
      Product: r.notes?.product || '',
      'Payment Type': r.notes?.payment_type || '',
      Funnel: r.notes?.route || '',
      Language: r.notes?.language || '',
      'Error Code': r.error_code || '',
      'Error Description': r.error_description || '',
      'Created At (IST)': r.razorpay_created_at
        ? new Date(r.razorpay_created_at).toLocaleString('en-IN')
        : '',
    }));
    exportToXLSX(out, `Razorpay_Gateway_Ledger_${new Date().toISOString().slice(0, 10)}`);
  };

  return (
    <div className="space-y-6">
      {/* Row 1: 4 Executive Financial KPI Cards with Weekly MiniBarChart */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 px-4 py-5 xl:px-5 flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#334155]">
              <IndianRupee className="w-3.5 h-3.5 text-emerald-600" />
              <span>Gross Captured Volume</span>
            </div>
            <div className="mt-2 text-[26px] xl:text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#1e1b4b] whitespace-nowrap">
              <AnimatedNumber prefix="₹" value={Math.round(gross)} isLoading={isLoading} hasError={hasError} pendingMaxHint={320000} />
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold tabular-nums whitespace-nowrap">
              <span>{capturedCount} Captured · {summary.distinct_orders || 0} Orders</span>
            </div>
          </div>
          <MiniBarChart variant="green" details={grossBars} />
        </div>

        <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 px-4 py-5 xl:px-5 flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#334155]">
              <Wallet className="w-3.5 h-3.5 text-[#7c3aed]" />
              <span>Net Bank Settlement</span>
            </div>
            <div className="mt-2 text-[26px] xl:text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#1e1b4b] whitespace-nowrap">
              <AnimatedNumber prefix="₹" value={Math.round(net)} isLoading={isLoading} hasError={hasError} pendingMaxHint={300000} />
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] text-[11px] font-semibold tabular-nums whitespace-nowrap">
              <span>{netMarginPct}% Net · Bank Reconciled</span>
            </div>
          </div>
          <MiniBarChart variant="purple" details={netBars} />
        </div>

        <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 px-4 py-5 xl:px-5 flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#334155]">
              <Receipt className="w-3.5 h-3.5 text-amber-600" />
              <span>Gateway Fee + 18% GST</span>
            </div>
            <div className="mt-2 text-[26px] xl:text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#1e1b4b] whitespace-nowrap">
              <AnimatedNumber prefix="₹" value={Math.round(totalFeeTax)} isLoading={isLoading} hasError={hasError} pendingMaxHint={11000} />
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-semibold tabular-nums whitespace-nowrap">
              <span>Fee ₹{Math.round(fee).toLocaleString('en-IN')} · {effectiveTdr}% TDR</span>
            </div>
          </div>
          <MiniBarChart variant="orange" details={feeBars} />
        </div>

        <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 px-4 py-5 xl:px-5 flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#334155]">
              <ShieldCheck className="w-3.5 h-3.5 text-rose-600" />
              <span>Auth Rate &amp; Declines</span>
            </div>
            <div className="mt-2 text-[26px] xl:text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#1e1b4b] whitespace-nowrap">
              <AnimatedNumber value={Number(authRate)} decimals={1} suffix="%" isLoading={isLoading} hasError={hasError} pendingMaxHint={78} />
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-semibold tabular-nums whitespace-nowrap">
              <span>{failedCount} Failed / {totalAttempts} Total Attempts</span>
            </div>
          </div>
          <MiniBarChart variant="rose" details={failBars} />
        </div>
      </div>

      {/* Row 2: Daily Settlement Trend (8 cols) + Settlement Waterfall (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <RazorpaySettlementTrendCard dailySeries={dailySeries} />
        </div>
        <div className="lg:col-span-4">
          <RazorpayFeeWaterfallCard
            grossInr={gross}
            feeInr={fee}
            taxInr={tax}
            refundedInr={refunded}
            capturedCount={capturedCount}
          />
        </div>
      </div>

      {/* Row 3: Payment Rail Mix & Failure Diagnostics / Hourly Checkout */}
      <RazorpayMethodFailureGrid
        methods={methods}
        failureReasons={failureReasons}
        hourlyTrend={hourlyTrend}
        selectedMethod={methodFilter}
        onSelectMethod={handleMethodSelect}
      />

      {/* Row 4: Full Reconciled Razorpay Ledger Table */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'ALL', label: `All Payments (${totalAttempts})` },
              { id: 'captured', label: `Captured (${capturedCount})` },
              { id: 'failed', label: `Failed (${failedCount})` },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setStatusTab(t.id);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  statusTab === t.id
                    ? 'bg-[#7c3aed] text-white shadow-xs'
                    : 'bg-[#f8fafc] text-[#334155] border border-[#e2e8f0] hover:text-[#1e1b4b]'
                }`}
              >
                {t.label}
              </button>
            ))}

            <select
              value={methodFilter}
              onChange={(e) => {
                setMethodFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs font-semibold text-[#1e1b4b]"
            >
              <option value="ALL">All Methods</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="netbanking">Netbanking</option>
              <option value="wallet">Wallet</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setExcludeTests(!excludeTests);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                excludeTests
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-[#f8fafc] text-[#334155] border-[#e2e8f0] hover:text-[#1e1b4b]'
              }`}
            >
              {excludeTests ? '₹1 Tests Hidden' : 'Include ₹1 Tests'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#334155] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Search pay_id, order_id, VPA, phone..."
                className="pl-8 pr-3 py-1.5 w-56 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs font-medium text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/30"
              />
            </div>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs font-semibold text-[#1e1b4b]"
              aria-label="Rows per page"
            >
              <option value={10}>Show: 10</option>
              <option value={15}>Show: 15</option>
              <option value={25}>Show: 25</option>
              <option value={50}>Show: 50</option>
            </select>

            <button
              type="button"
              onClick={loadPayments}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs font-semibold text-[#1e1b4b] hover:bg-slate-100"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1e1b4b] text-white text-xs font-semibold hover:bg-[#312e81]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Razorpay Ledger (.xlsx)</span>
            </button>
          </div>
        </div>

        <div className="relative overflow-x-auto max-h-[560px] overflow-y-auto">
          <TableLoadingOverlay
            isLoading={isLoading}
            hasRows={visibleRows.length > 0}
            page={safePage}
            totalPages={totalPages}
            label={`Fetching ${pageSize} Razorpay records from database...`}
          />
          <table className={`w-full text-left text-xs transition-all duration-200 ${isLoading && visibleRows.length > 0 ? 'blur-[2.5px] opacity-55 pointer-events-none select-none' : ''}`}>
            <thead className="sticky top-0 bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-[#e2e8f0] z-10">
              <tr>
                <th className="py-3 px-4">Payment &amp; Order ID</th>
                <th className="py-3 px-4">Customer / Notes</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4 text-right">Fee &amp; GST</th>
                <th className="py-3 px-4 text-right">Net Payout</th>
                <th className="py-3 px-4">Method / VPA</th>
                <th className="py-3 px-4">Product &amp; Route</th>
                <th className="py-3 px-4">Error (If Failed)</th>
                <th className="py-3 px-4">Timestamp (IST)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {isLoading && visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center font-semibold text-[#334155]">
                    Loading live Razorpay transactions...
                  </td>
                </tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center font-semibold text-[#334155]">
                    No Razorpay transactions match the current filter.
                  </td>
                </tr>
              ) : (
                visibleRows.map((r) => {
                  const ok = r.status === 'captured';
                  const amt = Number(r.amount_inr || 0);
                  const rowFee = Number(r.fee || 0) / 100;
                  const rowTax = Number(r.tax || 0) / 100;
                  const rowNet = Math.max(0, amt - rowFee - rowTax);
                  return (
                    <tr key={r.id} className="hover:bg-[#f5f3ff]/40 transition-colors">
                      <td className="py-2.5 px-4 whitespace-nowrap tabular-nums">
                        <div className="font-semibold text-[#2563eb]">{r.razorpay_payment_id}</div>
                        <div className="text-[10.5px] font-mono text-[#475569]">{r.order_id}</div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <div className="font-semibold text-[#1e1b4b]">
                          {r.notes?.full_name || r.notes?.name || 'Customer'}
                        </div>
                        <div className="text-[11px] font-mono text-[#475569]">
                          {r.contact || r.notes?.phone_number || r.notes?.phone || r.email || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                            ok
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                          }`}
                        >
                          {ok ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-right tabular-nums font-bold text-[#0f172a]">
                        ₹{amt.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-right tabular-nums text-[11px] text-[#475569]">
                        {ok ? `₹${(rowFee + rowTax).toFixed(2)}` : '—'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-right tabular-nums font-semibold text-emerald-700">
                        {ok ? `₹${rowNet.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—'}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="font-semibold uppercase text-[#1e1b4b]">{r.method || '—'}</span>
                        {(r.vpa || r.bank || r.wallet) && (
                          <div className="text-[10.5px] font-mono text-[#475569]">
                            {r.vpa || r.bank || r.wallet}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[11px]">
                        <span className="font-semibold text-[#6d28d9]">
                          /{r.notes?.route || 'direct'}
                        </span>
                        <span className="ml-1.5 text-[#334155]">
                          {r.notes?.payment_type || r.notes?.product || ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap max-w-[220px] truncate text-[11px] font-medium text-rose-700">
                        {r.error_description || r.error_code ? (
                          <span className="inline-flex items-center gap-1" title={r.error_description}>
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            {r.error_description || r.error_code}
                          </span>
                        ) : (
                          <span className="text-[#475569]">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-[11px] text-[#475569] font-medium tabular-nums">
                        {r.razorpay_created_at
                          ? new Date(r.razorpay_created_at).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <ServerPaginationFooter
          page={safePage}
          totalPages={totalPages}
          total={totalRows}
          pageSize={pageSize}
          noun="raw transactions"
          isLoading={isLoading}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
};
