'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  Globe,
  IndianRupee,
  Layers,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { CustomerJourneyItem } from '../../lib/types';
import { themeLabApi } from '../../lib/api';

export type CohortStageKey = 'ALL' | 'CAPTURED' | 'DIRECT' | 'RECOVERED' | 'UPGRADED';

interface CheckoutCohortExplorerModalProps {
  isOpen: boolean;
  initialStage: CohortStageKey;
  initialStartDate?: string;
  initialEndDate?: string;
  onClose: () => void;
  onInspectJourney: (journey: CustomerJourneyItem) => void;
}

interface StageMeta {
  key: CohortStageKey;
  label: string;
  shortLabel: string;
  desc: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  barClass: string;
}

const STAGE_META: StageMeta[] = [
  {
    key: 'ALL',
    label: 'Checkouts Started',
    shortLabel: 'Started',
    desc: 'Every user who initiated checkout in the selected period.',
    accentBg: 'bg-indigo-500/20',
    accentText: 'text-indigo-200',
    accentBorder: 'border-indigo-400/35',
    barClass: 'bg-indigo-600',
  },
  {
    key: 'CAPTURED',
    label: 'Final Paid Buyers',
    shortLabel: 'Paid Buyers',
    desc: 'Strictly converted buyers with captured Razorpay payment (failed-only excluded).',
    accentBg: 'bg-emerald-500/20',
    accentText: 'text-emerald-200',
    accentBorder: 'border-emerald-400/35',
    barClass: 'bg-emerald-600',
  },
  {
    key: 'DIRECT',
    label: 'First-Attempt Paid',
    shortLabel: '1st-Attempt',
    desc: 'Smooth zero-friction buyers who paid on their very first attempt.',
    accentBg: 'bg-sky-500/20',
    accentText: 'text-sky-200',
    accentBorder: 'border-sky-400/35',
    barClass: 'bg-sky-600',
  },
  {
    key: 'RECOVERED',
    label: 'Self-Recovered',
    shortLabel: 'Recovered',
    desc: 'Buyers who failed at first attempt and successfully paid on retry.',
    accentBg: 'bg-amber-500/20',
    accentText: 'text-amber-200',
    accentBorder: 'border-amber-400/35',
    barClass: 'bg-amber-500',
  },
  {
    key: 'UPGRADED',
    label: 'Post-Purchase Upgrades',
    shortLabel: 'Upgrades',
    desc: 'High-LTV buyers who also purchased an upgrade or order bump.',
    accentBg: 'bg-violet-500/20',
    accentText: 'text-violet-200',
    accentBorder: 'border-violet-400/35',
    barClass: 'bg-violet-600',
  },
];

function belongsToCohort(row: CustomerJourneyItem, stage: CohortStageKey): boolean {
  if (stage === 'ALL') return true;
  if (stage === 'CAPTURED') return row.final_status === 'CAPTURED';
  if (stage === 'DIRECT') return row.final_status === 'CAPTURED' && !row.recovered_after_failure;
  if (stage === 'RECOVERED') return Boolean(row.recovered_after_failure);
  if (stage === 'UPGRADED') {
    return row.upgrade_status === 'CAPTURED' || row.upgrade_status === 'BUMP_CAPTURED';
  }
  return true;
}

export const CheckoutCohortExplorerModal: React.FC<CheckoutCohortExplorerModalProps> = ({
  isOpen,
  initialStage,
  initialStartDate,
  initialEndDate,
  onClose,
  onInspectJourney,
}) => {
  const [activeStage, setActiveStage] = useState<CohortStageKey>(initialStage);
  const [startDate, setStartDate] = useState<string>(initialStartDate || '');
  const [endDate, setEndDate] = useState<string>(initialEndDate || '');
  const [rawJourneys, setRawJourneys] = useState<CustomerJourneyItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Scoped Cohort Filters
  const [searchText, setSearchText] = useState('');
  const [funnelFilter, setFunnelFilter] = useState('ALL');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [langFilter, setLangFilter] = useState('ALL');
  const [placementFilter, setPlacementFilter] = useState('ALL');
  const [campaignFilter, setCampaignFilter] = useState('ALL');

  useEffect(() => {
    if (isOpen) {
      setActiveStage(initialStage);
      setStartDate(initialStartDate || '');
      setEndDate(initialEndDate || '');
      setSearchText('');
      setFunnelFilter('ALL');
      setMethodFilter('ALL');
      setLangFilter('ALL');
      setPlacementFilter('ALL');
      setCampaignFilter('ALL');
    }
  }, [isOpen, initialStage, initialStartDate, initialEndDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const fetchCohortDataset = useCallback(async () => {
    if (!isOpen) return;
    setIsLoading(true);
    try {
      const res = await themeLabApi.getJourneys({
        limit: 5000,
        excludeTests: true,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setRawJourneys(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setRawJourneys([]);
    } finally {
      setIsLoading(false);
    }
  }, [isOpen, startDate, endDate]);

  useEffect(() => {
    fetchCohortDataset();
  }, [fetchCohortDataset]);

  // Cohort counts across the 5 funnel steps for header pills
  const stageCounts = useMemo(() => {
    const counts: Record<CohortStageKey, number> = {
      ALL: rawJourneys.length,
      CAPTURED: 0,
      DIRECT: 0,
      RECOVERED: 0,
      UPGRADED: 0,
    };
    for (const r of rawJourneys) {
      if (r.final_status === 'CAPTURED') counts.CAPTURED++;
      if (r.final_status === 'CAPTURED' && !r.recovered_after_failure) counts.DIRECT++;
      if (r.recovered_after_failure) counts.RECOVERED++;
      if (r.upgrade_status === 'CAPTURED' || r.upgrade_status === 'BUMP_CAPTURED') counts.UPGRADED++;
    }
    return counts;
  }, [rawJourneys]);

  // Step 1: Isolate strictly rows belonging to selected cohort
  const stageRows = useMemo(
    () => rawJourneys.filter((r) => belongsToCohort(r, activeStage)),
    [rawJourneys, activeStage]
  );

  // Unique dropdown values strictly inside this cohort
  const filterChoices = useMemo(() => {
    const funnels = new Set<string>();
    const methods = new Set<string>();
    const langs = new Set<string>();
    const placements = new Set<string>();
    const campaigns = new Set<string>();
    for (const r of stageRows) {
      if (r.landing_funnel) funnels.add(r.landing_funnel);
      if (r.payment_method) methods.add(r.payment_method);
      if (r.report_language) langs.add(r.report_language);
      if (r.placement) placements.add(r.placement);
      if (r.meta_campaign_name) campaigns.add(r.meta_campaign_name);
    }
    return {
      funnels: Array.from(funnels).sort(),
      methods: Array.from(methods).sort(),
      langs: Array.from(langs).sort(),
      placements: Array.from(placements).sort(),
      campaigns: Array.from(campaigns).sort(),
    };
  }, [stageRows]);

  // Step 2: Apply user's parameter filters strictly inside this cohort
  const filteredRows = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return stageRows.filter((r) => {
      if (funnelFilter !== 'ALL' && (r.landing_funnel || '') !== funnelFilter) return false;
      if (methodFilter !== 'ALL' && (r.payment_method || '') !== methodFilter) return false;
      if (langFilter !== 'ALL' && (r.report_language || '') !== langFilter) return false;
      if (placementFilter !== 'ALL' && (r.placement || '') !== placementFilter) return false;
      if (campaignFilter !== 'ALL' && (r.meta_campaign_name || '') !== campaignFilter) return false;
      if (q) {
        const hay = `${r.customer_name || ''} ${r.phone_number || ''} ${r.email_id || ''} ${r.latest_razorpay_order_id || ''} ${r.meta_campaign_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [stageRows, searchText, funnelFilter, methodFilter, langFilter, placementFilter, campaignFilter]);

  // Behavioral Insights calculated strictly on filteredRows
  const behavior = useMemo(() => {
    const count = filteredRows.length;
    let totalGross = 0;
    let totalNet = 0;
    let totalAttempts = 0;
    let upgradeCount = 0;
    let metaCount = 0;

    const funnelCounts = new Map<string, number>();
    const methodCounts = new Map<string, number>();
    const langCounts = new Map<string, number>();
    const campaignCounts = new Map<string, { count: number; rev: number }>();

    for (const r of filteredRows) {
      const rev = Number(r.total_captured_revenue_inr || 0);
      totalGross += rev;
      totalNet += Number(r.total_net_revenue_inr || 0);
      totalAttempts += Number(r.total_attempts_count || 1);
      if (r.upgrade_status === 'CAPTURED' || r.upgrade_status === 'BUMP_CAPTURED') upgradeCount++;
      if (r.meta_campaign_name) metaCount++;

      const fn = r.landing_funnel ? `/${r.landing_funnel}` : 'Direct';
      funnelCounts.set(fn, (funnelCounts.get(fn) || 0) + 1);

      const pm = (r.payment_method || 'unknown').toUpperCase();
      methodCounts.set(pm, (methodCounts.get(pm) || 0) + 1);

      const lg = r.report_language || 'Unspecified';
      langCounts.set(lg, (langCounts.get(lg) || 0) + 1);

      const camp = r.meta_campaign_name || 'Direct / No UTM';
      const prev = campaignCounts.get(camp) || { count: 0, rev: 0 };
      campaignCounts.set(camp, { count: prev.count + 1, rev: prev.rev + rev });
    }

    const toTopList = (m: Map<string, number>) =>
      Array.from(m.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([label, n]) => ({
          label,
          count: n,
          pct: count > 0 ? Math.round((n / count) * 100) : 0,
        }));

    const topCampaigns = Array.from(campaignCounts.entries())
      .sort((a, b) => b[1].count - a[1].count || b[1].rev - a[1].rev)
      .slice(0, 4)
      .map(([name, info]) => ({
        name,
        count: info.count,
        rev: info.rev,
        pct: count > 0 ? Math.round((info.count / count) * 100) : 0,
      }));

    return {
      count,
      sharePct: rawJourneys.length > 0 ? ((count / rawJourneys.length) * 100).toFixed(1) : '0.0',
      totalGross,
      totalNet,
      avgOrderVal: count > 0 ? Math.round(totalGross / count) : 0,
      avgAttempts: count > 0 ? (totalAttempts / count).toFixed(2) : '0.0',
      upgradeRate: count > 0 ? ((upgradeCount / count) * 100).toFixed(1) : '0.0',
      metaShare: count > 0 ? ((metaCount / count) * 100).toFixed(1) : '0.0',
      topFunnels: toTopList(funnelCounts),
      topMethods: toTopList(methodCounts),
      topLangs: toTopList(langCounts),
      topCampaigns,
    };
  }, [filteredRows, rawJourneys.length]);

  const currentMeta = STAGE_META.find((s) => s.key === activeStage) || STAGE_META[1];

  const handleResetFilters = () => {
    setSearchText('');
    setFunnelFilter('ALL');
    setMethodFilter('ALL');
    setLangFilter('ALL');
    setPlacementFilter('ALL');
    setCampaignFilter('ALL');
  };

  const hasActiveParamFilters =
    Boolean(searchText.trim()) ||
    funnelFilter !== 'ALL' ||
    methodFilter !== 'ALL' ||
    langFilter !== 'ALL' ||
    placementFilter !== 'ALL' ||
    campaignFilter !== 'ALL';

  const exportRowsPayload = () =>
    filteredRows.map((j, idx) => ({
      '#': idx + 1,
      Customer_Name: j.customer_name || '',
      Phone_Number: j.phone_number || '',
      Email: j.email_id || '',
      Cohort_Stage: currentMeta.label,
      Final_Status: j.final_status,
      Landing_Funnel: j.landing_funnel ? `/${j.landing_funnel}` : 'Direct',
      Language: j.report_language || '',
      Property_Type: j.property_type || '',
      Product_Plan: j.product_plan || '',
      Gross_Revenue_INR: Number(j.total_captured_revenue_inr || 0),
      Net_Revenue_INR: Number(j.total_net_revenue_inr || 0),
      Fee_INR: Number(j.total_fee_inr || 0),
      Tax_INR: Number(j.total_tax_inr || 0),
      Refund_INR: Number(j.refund_amount_inr || 0),
      Payment_Method: j.payment_method || '',
      Total_Attempts: j.total_attempts_count,
      Failed_Attempts: j.failed_attempts_count,
      Recovered_After_Failure: j.recovered_after_failure ? 'YES' : 'NO',
      Upgrade_Status: j.upgrade_status || 'NONE',
      Meta_Campaign: j.meta_campaign_name || 'Direct / No UTM',
      Placement: j.placement || '',
      Attribution: j.attribution_status || '',
      Razorpay_Order_ID: j.latest_razorpay_order_id || '',
      Razorpay_Payment_ID: j.latest_razorpay_payment_id || '',
      Last_Attempt_IST: j.last_attempt_at
        ? new Date(j.last_attempt_at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })
        : '',
    }));

  const handleDownload = (format: 'xlsx' | 'csv') => {
    const rows = exportRowsPayload();
    if (rows.length === 0) return;
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, currentMeta.shortLabel.slice(0, 28));
    const dateTag = startDate || endDate ? `${startDate || 'start'}_to_${endDate || 'end'}` : 'all-dates';
    const fileName = `leadpulse-${currentMeta.key.toLowerCase()}-${dateTag}.${format}`;
    if (format === 'csv') {
      XLSX.writeFile(wb, fileName, { bookType: 'csv' });
    } else {
      XLSX.writeFile(wb, fileName, { bookType: 'xlsx' });
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5 animate-fade-scale"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[1380px] h-[91vh] flex flex-col overflow-hidden rounded-[22px] border border-slate-200 bg-[#f8fafc] shadow-[0_30px_90px_-15px_rgba(15,23,42,0.5)]"
        role="dialog"
        aria-label={`${currentMeta.label} Cohort Studio`}
      >
        {/* TOP MIDNIGHT HEADER + STAGE TABS + COHORT DATE & EXPORT BAR */}
        <div className="bg-gradient-to-r from-[#0f172a] via-[#171d3f] to-[#1e1b4b] px-5 py-4 text-white shrink-0 border-b border-white/10 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#6d28d9] via-[#7c3aed] to-[#6366f1] flex items-center justify-center shadow-lg ring-1 ring-white/20 shrink-0">
                <Layers className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[17px] font-bold tracking-tight truncate">
                    {currentMeta.label} — Cohort Behavior &amp; Data Explorer
                  </h2>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${currentMeta.accentBg} ${currentMeta.accentText} ${currentMeta.accentBorder}`}
                  >
                    {filteredRows.length.toLocaleString('en-IN')} Users Isolated
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5 truncate">{currentMeta.desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => handleDownload('xlsx')}
                disabled={filteredRows.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-emerald-950/30 transition-all disabled:opacity-45 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>Download Excel ({filteredRows.length})</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownload('csv')}
                disabled={filteredRows.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 hover:bg-white/20 px-3 py-2 text-xs font-semibold text-white transition-all disabled:opacity-45 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Cohort Studio"
                className="p-2 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Cohort Stage Switcher + Cohort-Only Date Picker */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {STAGE_META.map((st) => {
                const active = st.key === activeStage;
                return (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setActiveStage(st.key)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-[#0f172a] shadow-md font-bold'
                        : 'bg-white/[0.08] text-slate-200 hover:bg-white/[0.15] border border-white/10'
                    }`}
                  >
                    <span>{st.label}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        active ? 'bg-violet-100 text-[#6d28d9]' : 'bg-white/15 text-slate-100'
                      }`}
                    >
                      {stageCounts[st.key]}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Scoped Cohort Date Range Controls */}
            <div className="flex items-center gap-2 flex-wrap bg-white/[0.08] border border-white/15 rounded-xl px-2.5 py-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-violet-200">
                <Calendar className="w-3.5 h-3.5" />
                <span>Cohort Dates:</span>
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg bg-[#0f172a]/80 border border-white/20 px-2 py-1 text-[11px] font-semibold text-white focus:outline-none focus:border-violet-400"
              />
              <span className="text-[11px] text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg bg-[#0f172a]/80 border border-white/20 px-2 py-1 text-[11px] font-semibold text-white focus:outline-none focus:border-violet-400"
              />
              <button
                type="button"
                onClick={() => {
                  setStartDate('2026-11-01');
                  setEndDate('2026-11-30');
                }}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10.5px] font-semibold text-slate-200 cursor-pointer"
              >
                Nov
              </button>
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                }}
                className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10.5px] font-semibold text-slate-200 cursor-pointer"
              >
                All
              </button>
            </div>
          </div>
        </div>

        {/* SCROLLABLE STUDIO BODY */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Row 1: 4 Cohort KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                <span>Cohort Users</span>
                <Users className="w-4 h-4 text-[#6d28d9]" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#0f172a] tabular-nums">
                  {behavior.count.toLocaleString('en-IN')}
                </span>
                <span className="text-xs font-bold text-[#6d28d9] bg-violet-50 px-2 py-0.5 rounded-full">
                  {behavior.sharePct}% of Started
                </span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                <span>Cohort Revenue</span>
                <IndianRupee className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold text-emerald-700 tabular-nums">
                  ₹{Math.round(behavior.totalGross).toLocaleString('en-IN')}
                </span>
                <span className="text-[11.5px] font-semibold text-[#475569] tabular-nums">
                  AOV ₹{behavior.avgOrderVal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                <span>Checkout Behavior</span>
                <RefreshCw className="w-4 h-4 text-amber-500" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold text-[#0f172a] tabular-nums">
                  {behavior.avgAttempts}x
                </span>
                <span className="text-[11.5px] font-semibold text-[#6d28d9] tabular-nums">
                  {behavior.upgradeRate}% Upgraded
                </span>
              </div>
              <div className="text-[10.5px] text-[#64748b] mt-0.5">Avg checkout attempts per buyer</div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm">
              <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
                <span>Meta Paid Share</span>
                <TrendingUp className="w-4 h-4 text-blue-600" />
              </div>
              <div className="mt-2 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold text-[#0f172a] tabular-nums">
                  {behavior.metaShare}%
                </span>
                <span className="text-[11.5px] font-semibold text-[#475569] tabular-nums">
                  Net ₹{Math.round(behavior.totalNet).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* Row 2: 3 Behavioral Pattern Breakdowns Strictly For This Cohort */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Funnel Routes */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1e1b4b] mb-3">
                <Globe className="w-3.5 h-3.5 text-[#7c3aed]" />
                <span>Top Landing Funnels (This Cohort)</span>
              </div>
              <div className="space-y-2.5">
                {behavior.topFunnels.length === 0 ? (
                  <div className="text-xs text-slate-400 py-3">No funnel records</div>
                ) : (
                  behavior.topFunnels.map((item) => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex justify-between text-[11.5px] font-semibold">
                        <span className="text-[#0f172a]">{item.label}</span>
                        <span className="text-[#475569] tabular-nums">
                          {item.count} ({item.pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${currentMeta.barClass}`}
                          style={{ width: `${Math.max(4, item.pct)}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Payment Methods & Languages */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1e1b4b] mb-3">
                <Wallet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Payment Method &amp; Language Split</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Methods
                  </div>
                  {behavior.topMethods.map((m) => (
                    <div key={m.label} className="flex items-center justify-between text-[11.5px]">
                      <span className="font-semibold text-[#0f172a]">{m.label}</span>
                      <span className="font-bold text-[#6d28d9] tabular-nums">{m.pct}%</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 border-l border-slate-100 pl-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Languages
                  </div>
                  {behavior.topLangs.map((l) => (
                    <div key={l.label} className="flex items-center justify-between text-[11.5px]">
                      <span className="font-semibold text-[#0f172a] truncate">{l.label}</span>
                      <span className="font-bold text-emerald-700 tabular-nums">{l.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Top Meta Campaigns Driving This Cohort */}
            <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1e1b4b] mb-3">
                <Sparkles className="w-3.5 h-3.5 text-[#7c3aed]" />
                <span>Campaign Sources (This Cohort)</span>
              </div>
              <div className="space-y-2">
                {behavior.topCampaigns.length === 0 ? (
                  <div className="text-xs text-slate-400 py-3">No campaign records</div>
                ) : (
                  behavior.topCampaigns.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11.5px]"
                    >
                      <span className="font-semibold text-[#0f172a] truncate" title={c.name}>
                        {c.name}
                      </span>
                      <span className="shrink-0 font-bold text-[#6d28d9] tabular-nums">
                        {c.count} · ₹{Math.round(c.rev).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Row 3: Scoped Cohort Filter Controls */}
          <div className="bg-white rounded-xl border border-slate-200/80 p-3.5 shadow-sm space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#1e1b4b]">
                <Filter className="w-3.5 h-3.5 text-[#7c3aed]" />
                <span>Filter Inside {currentMeta.label} Only</span>
              </div>
              {hasActiveParamFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6d28d9] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Filters</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search buyer name, phone, order ID..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs font-medium text-[#0f172a] placeholder-slate-400 focus:border-[#6d28d9] focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={funnelFilter}
                onChange={(e) => setFunnelFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#1e293b] focus:border-[#6d28d9] focus:outline-none"
              >
                <option value="ALL">All Funnels</option>
                {filterChoices.funnels.map((f) => (
                  <option key={f} value={f}>
                    /{f}
                  </option>
                ))}
              </select>

              <select
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#1e293b] focus:border-[#6d28d9] focus:outline-none"
              >
                <option value="ALL">All Methods</option>
                {filterChoices.methods.map((m) => (
                  <option key={m} value={m}>
                    {m.toUpperCase()}
                  </option>
                ))}
              </select>

              <select
                value={langFilter}
                onChange={(e) => setLangFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#1e293b] focus:border-[#6d28d9] focus:outline-none"
              >
                <option value="ALL">All Languages</option>
                {filterChoices.langs.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>

              <select
                value={campaignFilter}
                onChange={(e) => setCampaignFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#1e293b] focus:border-[#6d28d9] focus:outline-none"
              >
                <option value="ALL">All Campaigns</option>
                {filterChoices.campaigns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 4: Strict Cohort Data Table */}
          <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-[#0f172a]">
                Showing {filteredRows.length.toLocaleString('en-IN')} {currentMeta.label} Records
              </span>
              <span className="text-[11px] font-medium text-[#64748b]">
                Click any row for complete 360° Timeline &amp; Creative inspection
              </span>
            </div>

            <div className="overflow-x-auto max-h-[360px]">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#f8fafc] sticky top-0 z-10 border-b border-slate-200">
                  <tr className="text-[11px] font-bold uppercase tracking-wider text-[#334155]">
                    <th className="py-2.5 px-4">Customer</th>
                    <th className="py-2.5 px-4">Funnel &amp; Lang</th>
                    <th className="py-2.5 px-4">Method &amp; Attempts</th>
                    <th className="py-2.5 px-4">Upgrade</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Revenue</th>
                    <th className="py-2.5 px-4">Meta Campaign</th>
                    <th className="py-2.5 px-4">Date (IST)</th>
                    <th className="py-2.5 px-4 text-right">360°</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {isLoading ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-[#64748b]">
                        Loading isolated cohort records...
                      </td>
                    </tr>
                  ) : filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-[#64748b]">
                        No customers match this cohort filter combination.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((j) => {
                      const ok = j.final_status === 'CAPTURED';
                      const hasUpg =
                        j.upgrade_status === 'CAPTURED' || j.upgrade_status === 'BUMP_CAPTURED';
                      return (
                        <tr
                          key={j.id}
                          onClick={() => onInspectJourney(j)}
                          className="hover:bg-violet-50/40 cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <div className="font-semibold text-[#0f172a]">{j.customer_name}</div>
                            <div className="text-[11px] text-[#475569] tabular-nums">
                              {j.phone_number || '—'}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-[#0f172a] font-medium text-[11px]">
                              {j.landing_funnel ? `/${j.landing_funnel}` : 'Direct'}
                            </span>
                            <span className="text-[#475569] ml-1.5 text-[11px]">
                              {j.report_language || ''}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap tabular-nums">
                            <span className="font-semibold uppercase text-[#1e293b]">
                              {j.payment_method || '—'}
                            </span>
                            <span className="text-[#64748b] ml-1.5">
                              ({j.total_attempts_count} try · {j.failed_attempts_count} fail)
                            </span>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            {hasUpg ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 font-semibold text-[10.5px]">
                                <Sparkles className="w-3 h-3" />
                                YES
                              </span>
                            ) : (
                              <span className="text-[#64748b]">NO</span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold text-[10.5px] ${
                                ok
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              {ok ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <XCircle className="w-3 h-3" />
                              )}
                              {j.final_status}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap font-bold text-[#0f172a] tabular-nums">
                            ₹{Number(j.total_captured_revenue_inr || 0).toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap text-[#334155] max-w-[220px] truncate">
                            {j.meta_campaign_name || 'Direct / No UTM'}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap text-[#475569] tabular-nums">
                            {j.last_attempt_at
                              ? new Date(j.last_attempt_at).toLocaleDateString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  timeZone: 'Asia/Kolkata',
                                })
                              : '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onInspectJourney(j);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-[#6d28d9] text-[#6d28d9] hover:text-white font-semibold text-[11px] transition-colors cursor-pointer"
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
          </div>
        </div>
      </div>
    </div>
  );
};
