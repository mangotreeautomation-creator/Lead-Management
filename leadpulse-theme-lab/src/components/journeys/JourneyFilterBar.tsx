'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  JourneyFilterState,
  JourneySummary,
  CustomerJourneyItem,
} from '../../lib/types';
import { exportToXLSX } from '../../utils/exportUtils';
import { EnterpriseDateRangePicker } from '../ui/EnterpriseDateRangePicker';
import {
  Search,
  Filter,
  X,
  ChevronRight,
  Check,
  Download,
  Columns,
  RotateCcw,
  RefreshCw,
  CreditCard,
  AlertOctagon,
  TrendingUp,
  Layers,
  Film,
  Globe,
  MessageSquare,
  MapPin,
  Sparkles,
  Home,
  ShieldCheck,
  Bot,
  PhoneCall,
} from 'lucide-react';

export interface JourneyColumnConfig {
  key: string;
  label: string;
  defaultVisible: boolean;
}

export const ALL_JOURNEY_COLUMNS: JourneyColumnConfig[] = [
  { key: 'customer', label: 'Customer Profile', defaultVisible: true },
  { key: 'phone', label: 'Phone Number', defaultVisible: true },
  { key: 'email', label: 'Email Address', defaultVisible: true },
  { key: 'funnel', label: 'Landing Funnel', defaultVisible: true },
  { key: 'language', label: 'Report Language', defaultVisible: true },
  { key: 'plan', label: 'Product Plan', defaultVisible: true },
  { key: 'upgrade', label: 'Upgrade Taken', defaultVisible: true },
  { key: 'failedCount', label: 'Failed Attempts', defaultVisible: true },
  { key: 'finalStatus', label: 'Final Status', defaultVisible: true },
  { key: 'revenue', label: 'Captured Revenue', defaultVisible: true },
  { key: 'netRevenue', label: 'Net Settlement', defaultVisible: true },
  { key: 'feeTax', label: 'Fee & Tax', defaultVisible: false },
  { key: 'method', label: 'Payment Method', defaultVisible: true },
  { key: 'orderId', label: 'Razorpay Order ID', defaultVisible: true },
  { key: 'paymentId', label: 'Razorpay Payment ID', defaultVisible: true },
  { key: 'failureReason', label: 'Last Failure Reason', defaultVisible: true },
  { key: 'aiTelemateStatus', label: 'AI Telemate Status', defaultVisible: true },
  { key: 'aiCallAttempts', label: 'AI Call Attempts', defaultVisible: true },
  { key: 'aiCallDuration', label: 'AI Call Duration', defaultVisible: true },
  { key: 'aiCallOutcome', label: 'AI Call Outcome', defaultVisible: true },
  { key: 'aiRecoveryLink', label: 'AI Recovery Link / Rev', defaultVisible: false },
  { key: 'metaCampaign', label: 'Meta Campaign', defaultVisible: true },
  { key: 'metaAdset', label: 'Meta Ad Set', defaultVisible: true },
  { key: 'metaAd', label: 'Meta Ad & Creative', defaultVisible: true },
  { key: 'placement', label: 'Placement', defaultVisible: true },
  { key: 'attribution', label: 'Meta Attribution', defaultVisible: true },
  { key: 'adSpend', label: 'Ad Spend (Day)', defaultVisible: true },
  { key: 'property', label: 'Property & Direction', defaultVisible: true },
  { key: 'timestamp', label: 'Last Activity (IST)', defaultVisible: true },
];

interface JourneyFilterBarProps {
  filters: JourneyFilterState;
  onChange: React.Dispatch<React.SetStateAction<JourneyFilterState>>;
  summary: JourneySummary;
  filterOptions: {
    funnels?: string[];
    languages?: string[];
    placements?: string[];
    methods?: string[];
    property_types?: string[];
    attribution_statuses?: string[];
    ai_call_statuses?: string[];
    ai_call_outcomes?: string[];
    campaigns?: Array<{ campaign_id: string; campaign_name: string }>;
    adsets?: Array<{ adset_id: string; adset_name: string }>;
    ads?: Array<{ ad_id: string; ad_name: string }>;
  };
  visibleColumns: Record<string, boolean>;
  onToggleColumn: (key: string) => void;
  onResetColumns: () => void;
  journeys: CustomerJourneyItem[];
  onRebuild?: () => Promise<void>;
  isRebuilding?: boolean;
}

export const JourneyFilterBar: React.FC<JourneyFilterBarProps> = ({
  filters,
  onChange,
  summary,
  filterOptions,
  visibleColumns,
  onToggleColumn,
  onResetColumns,
  journeys,
  onRebuild,
  isRebuilding = false,
}) => {
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [hoveredParam, setHoveredParam] = useState<string>('finalStatus');
  const [isColumnsOpen, setIsColumnsOpen] = useState(false);

  const filterRef = useRef<HTMLDivElement>(null);
  const colsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setIsFilterMenuOpen(false);
      if (colsRef.current && !colsRef.current.contains(e.target as Node)) setIsColumnsOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const quickTabs: Array<{ id: JourneyFilterState['quickTab']; label: string; count: number; alert?: boolean }> = [
    { id: 'ALL', label: 'All Customer Journeys', count: summary.totalJourneys },
    { id: 'CAPTURED', label: 'Captured Customers', count: summary.capturedJourneys },
    { id: 'FAILED_ONLY', label: 'Failed Only (Last End Failed)', count: summary.failedOnlyJourneys, alert: true },
    { id: 'RECOVERED', label: 'Recovered After Fails', count: summary.recoveredJourneys },
    { id: 'UPGRADED', label: 'Upgraded / Bump', count: summary.upgradedJourneys },
  ];

  const handleQuickTab = (tabId: JourneyFilterState['quickTab']) => {
    onChange((prev) => {
      if (tabId === 'CAPTURED') return { ...prev, quickTab: tabId, finalStatus: 'CAPTURED', recoveredOnly: false, upgradeStatus: 'ALL' };
      if (tabId === 'FAILED_ONLY') return { ...prev, quickTab: tabId, finalStatus: 'FAILED', recoveredOnly: false, upgradeStatus: 'ALL' };
      if (tabId === 'RECOVERED') return { ...prev, quickTab: tabId, finalStatus: 'CAPTURED', recoveredOnly: true, upgradeStatus: 'ALL' };
      if (tabId === 'UPGRADED') return { ...prev, quickTab: tabId, finalStatus: 'ALL', recoveredOnly: false, upgradeStatus: 'ANY_UPGRADE' };
      return { ...prev, quickTab: 'ALL', finalStatus: 'ALL', recoveredOnly: false, upgradeStatus: 'ALL' };
    });
  };

  const parameterDefinitions = [
    {
      key: 'finalStatus',
      label: 'Final Outcome (Last End)',
      icon: CreditCard,
      options: [
        { value: 'CAPTURED', label: 'CAPTURED (Paid / Recovered)' },
        { value: 'FAILED', label: 'FAILED ONLY (Never Paid)' },
      ],
    },
    {
      key: 'minFailedCount',
      label: 'Failed Attempts Count',
      icon: AlertOctagon,
      options: [
        { value: '1', label: '1+ Failed Attempts' },
        { value: '2', label: '2+ Failed Attempts' },
        { value: '3', label: '3+ Failed Attempts' },
        { value: '5', label: '5+ Failed Attempts' },
      ],
    },
    {
      key: 'upgradeStatus',
      label: 'Upgrade / Bump Status',
      icon: Sparkles,
      options: [
        { value: 'ANY_UPGRADE', label: 'Any Upgrade / Bump Taken' },
        { value: 'CAPTURED', label: 'Upgrade Taken (₹1,799)' },
        { value: 'BUMP_CAPTURED', label: 'Consultation Bump Taken' },
        { value: 'FAILED', label: 'Upgrade Failed' },
        { value: 'NOT_TAKEN', label: 'No Upgrade Taken' },
      ],
    },
    {
      key: 'landingFunnel',
      label: 'Landing Funnel (Route)',
      icon: Globe,
      options: (filterOptions.funnels || ['fb4', 'sales', 'fb1', 'main', 'qr_direct']).map((f) => ({ value: f, label: `/${f}` })),
    },
    {
      key: 'reportLanguage',
      label: 'Report Language',
      icon: MessageSquare,
      options: (filterOptions.languages || []).map((l) => ({ value: l, label: l })),
    },
    {
      key: 'metaCampaignId',
      label: 'Meta Campaign',
      icon: TrendingUp,
      options: (filterOptions.campaigns || []).map((c) => ({ value: c.campaign_id, label: c.campaign_name })),
    },
    {
      key: 'metaAdsetId',
      label: 'Meta Ad Set',
      icon: Layers,
      options: (filterOptions.adsets || []).map((a) => ({ value: a.adset_id, label: `${a.adset_name} (${a.adset_id})` })),
    },
    {
      key: 'metaAdId',
      label: 'Meta Ad / Video',
      icon: Film,
      options: (filterOptions.ads || []).map((a) => ({ value: a.ad_id, label: a.ad_name })),
    },
    {
      key: 'placement',
      label: 'Placement / Medium',
      icon: MapPin,
      options: (filterOptions.placements || []).map((p) => ({ value: p, label: p.replace(/_/g, ' ') })),
    },
    {
      key: 'attributionStatus',
      label: 'Meta Attribution Match',
      icon: ShieldCheck,
      options: (filterOptions.attribution_statuses || []).map((s) => ({ value: s, label: s.replace(/_/g, ' ') })),
    },
    {
      key: 'paymentMethod',
      label: 'Payment Method',
      icon: CreditCard,
      options: (filterOptions.methods || ['upi', 'card', 'netbanking', 'wallet']).map((m) => ({ value: m, label: m.toUpperCase() })),
    },
    {
      key: 'propertyType',
      label: 'Property Type',
      icon: Home,
      options: (filterOptions.property_types || ['Own Property', 'Rental Property']).map((p) => ({ value: p, label: p })),
    },
    {
      key: 'aiCallStatus',
      label: 'AI Telemate Call Status',
      icon: Bot,
      options: [
        { value: 'NOT_CALLED', label: 'Awaiting AI Call (Not Called)' },
        { value: 'NOT_REQUIRED', label: 'Direct Paid (No AI Call Needed)' },
        { value: 'QUEUED', label: 'Queued for AI Call' },
        { value: 'CONNECTED', label: 'AI Call Connected' },
        { value: 'PAYMENT_LINK_SENT', label: 'Payment Link Sent by AI' },
        { value: 'RECOVERED_BY_AI', label: 'Recovered by AI Telemate' },
        { value: 'NO_ANSWER', label: 'No Answer / Voicemail' },
      ],
    },
    {
      key: 'aiCallOutcome',
      label: 'AI Telemate Outcome',
      icon: PhoneCall,
      options: (filterOptions.ai_call_outcomes && filterOptions.ai_call_outcomes.length > 0
        ? filterOptions.ai_call_outcomes
        : ['Pending Integration']
      ).map((o) => ({ value: o, label: o })),
    },
  ];

  const activeParamDef = parameterDefinitions.find((p) => p.key === hoveredParam) || parameterDefinitions[0];

  const getCurrentFilterValue = (key: string): string => {
    if (key === 'minFailedCount') return filters.minFailedCount > 0 ? String(filters.minFailedCount) : 'ALL';
    return (filters as any)[key] || 'ALL';
  };

  const setFilterParam = (key: string, val: string) => {
    onChange((prev) => {
      if (key === 'minFailedCount') {
        const num = val === 'ALL' ? 0 : parseInt(val, 10);
        return { ...prev, minFailedCount: prev.minFailedCount === num ? 0 : num };
      }
      const current = (prev as any)[key];
      return { ...prev, [key]: current === val ? 'ALL' : val };
    });
  };

  const clearAllFilters = () => {
    onChange((prev) => ({
      ...prev,
      quickTab: 'ALL',
      finalStatus: 'ALL',
      recoveredOnly: false,
      upgradeStatus: 'ALL',
      minFailedCount: 0,
      landingFunnel: 'ALL',
      reportLanguage: 'ALL',
      metaCampaignId: 'ALL',
      metaAdsetId: 'ALL',
      metaAdId: 'ALL',
      placement: 'ALL',
      attributionStatus: 'ALL',
      paymentMethod: 'ALL',
      propertyType: 'ALL',
      aiCallStatus: 'ALL',
      aiCallOutcome: 'ALL',
      search: '',
    }));
  };

  const activeChips: Array<{ key: string; label: string; value: string; onRemove: () => void }> = [];
  if (filters.finalStatus !== 'ALL') activeChips.push({ key: 'finalStatus', label: 'Final Status', value: filters.finalStatus, onRemove: () => onChange((p) => ({ ...p, quickTab: 'ALL', finalStatus: 'ALL' })) });
  if (filters.recoveredOnly) activeChips.push({ key: 'recoveredOnly', label: 'Journey', value: 'Recovered After Fails', onRemove: () => onChange((p) => ({ ...p, quickTab: 'ALL', recoveredOnly: false })) });
  if (filters.minFailedCount > 0) activeChips.push({ key: 'minFailedCount', label: 'Min Failed', value: `${filters.minFailedCount}+`, onRemove: () => onChange((p) => ({ ...p, minFailedCount: 0 })) });
  if (filters.upgradeStatus !== 'ALL') activeChips.push({ key: 'upgradeStatus', label: 'Upgrade', value: filters.upgradeStatus, onRemove: () => onChange((p) => ({ ...p, quickTab: 'ALL', upgradeStatus: 'ALL' })) });
  if (filters.landingFunnel !== 'ALL') activeChips.push({ key: 'landingFunnel', label: 'Funnel', value: `/${filters.landingFunnel}`, onRemove: () => onChange((p) => ({ ...p, landingFunnel: 'ALL' })) });
  if (filters.reportLanguage !== 'ALL') activeChips.push({ key: 'reportLanguage', label: 'Language', value: filters.reportLanguage, onRemove: () => onChange((p) => ({ ...p, reportLanguage: 'ALL' })) });
  if (filters.metaCampaignId !== 'ALL') {
    const cname = filterOptions.campaigns?.find((c) => c.campaign_id === filters.metaCampaignId)?.campaign_name || filters.metaCampaignId;
    activeChips.push({ key: 'metaCampaignId', label: 'Campaign', value: cname, onRemove: () => onChange((p) => ({ ...p, metaCampaignId: 'ALL' })) });
  }
  if (filters.metaAdsetId !== 'ALL') {
    const aname = filterOptions.adsets?.find((a) => a.adset_id === filters.metaAdsetId)?.adset_name || filters.metaAdsetId;
    activeChips.push({ key: 'metaAdsetId', label: 'Ad Set', value: aname, onRemove: () => onChange((p) => ({ ...p, metaAdsetId: 'ALL' })) });
  }
  if (filters.metaAdId !== 'ALL') {
    const adname = filterOptions.ads?.find((a) => a.ad_id === filters.metaAdId)?.ad_name || filters.metaAdId;
    activeChips.push({ key: 'metaAdId', label: 'Ad', value: adname, onRemove: () => onChange((p) => ({ ...p, metaAdId: 'ALL' })) });
  }
  if (filters.placement !== 'ALL') activeChips.push({ key: 'placement', label: 'Placement', value: filters.placement, onRemove: () => onChange((p) => ({ ...p, placement: 'ALL' })) });
  if (filters.attributionStatus !== 'ALL') activeChips.push({ key: 'attributionStatus', label: 'Attribution', value: filters.attributionStatus, onRemove: () => onChange((p) => ({ ...p, attributionStatus: 'ALL' })) });
  if (filters.paymentMethod !== 'ALL') activeChips.push({ key: 'paymentMethod', label: 'Method', value: filters.paymentMethod.toUpperCase(), onRemove: () => onChange((p) => ({ ...p, paymentMethod: 'ALL' })) });
  if (filters.propertyType !== 'ALL') activeChips.push({ key: 'propertyType', label: 'Property', value: filters.propertyType, onRemove: () => onChange((p) => ({ ...p, propertyType: 'ALL' })) });
  if (filters.aiCallStatus !== 'ALL') activeChips.push({ key: 'aiCallStatus', label: 'AI Telemate', value: filters.aiCallStatus.replace(/_/g, ' '), onRemove: () => onChange((p) => ({ ...p, aiCallStatus: 'ALL' })) });
  if (filters.aiCallOutcome !== 'ALL') activeChips.push({ key: 'aiCallOutcome', label: 'AI Outcome', value: filters.aiCallOutcome, onRemove: () => onChange((p) => ({ ...p, aiCallOutcome: 'ALL' })) });

  const handleExport = () => {
    const rows = journeys.map((j) => ({
      'Customer ID': j.unique_customer_id || 'N/A',
      'Customer Name': j.customer_name,
      'Phone Number': j.phone_number || 'N/A',
      'Email Address': j.email_id || 'N/A',
      'Landing Funnel': j.landing_funnel ? `/${j.landing_funnel}` : 'N/A',
      'Report Language': j.report_language || 'N/A',
      'Product Plan': j.product_plan || 'N/A',
      'Upgrade Taken': j.upgrade_status,
      'Upgrade Amount (INR)': Number(j.upgrade_amount_inr || 0),
      'Total Attempts': j.total_attempts_count,
      'Failed Attempts': j.failed_attempts_count,
      'Recovered After Failure': j.recovered_after_failure ? 'YES' : 'NO',
      'Final Status': j.final_status,
      'Captured Revenue (INR)': Number(j.total_captured_revenue_inr || 0),
      'Fee (INR)': Number(j.total_fee_inr || 0),
      'Tax (INR)': Number(j.total_tax_inr || 0),
      'Net Settlement (INR)': Number(j.total_net_revenue_inr || 0),
      'Payment Method': j.payment_method || 'N/A',
      'VPA / Bank': j.payment_vpa_or_bank || 'N/A',
      'Latest Order ID': j.latest_razorpay_order_id || 'N/A',
      'Latest Payment ID': j.latest_razorpay_payment_id || 'N/A',
      'Failure Reason': j.last_failure_reason || '',
      'AI Telemate Status': j.ai_call_status || 'NOT_CALLED',
      'AI Call Attempts': j.ai_call_attempts || 0,
      'AI Call Duration (sec)': j.ai_call_duration_sec || 0,
      'AI Call Outcome': j.ai_call_outcome || '',
      'AI Recovery Link Sent': j.ai_recovery_link_sent ? 'YES' : 'NO',
      'AI Recovered Revenue (INR)': Number(j.ai_recovered_revenue_inr || 0),
      'Meta Campaign': j.meta_campaign_name || 'Direct / No UTM',
      'Meta Campaign ID': j.meta_campaign_id || '',
      'Meta Ad Set': j.meta_adset_name || '',
      'Meta Ad Set ID': j.meta_adset_id || '',
      'Meta Ad': j.meta_ad_name || '',
      'Meta Ad ID': j.meta_ad_id || '',
      'Meta Creative': j.meta_creative_name || '',
      'Placement': j.placement || 'Direct',
      'Attribution Status': j.attribution_status || '',
      'Ad Day Spend (INR)': Number(j.ad_day_spend_inr || 0),
      'Property Type': j.property_type || '',
      'Entrance Direction': j.entrance_direction || '',
      'Last Activity (IST)': j.last_attempt_at ? new Date(j.last_attempt_at).toLocaleString('en-IN') : '',
    }));
    exportToXLSX(rows, `LeadPulse_Customer_Journeys_${new Date().toISOString().slice(0, 10)}`);
  };

  return (
    <div className="w-full min-w-0 bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-4 space-y-3.5">
      {/* Row 1: Smart Quick Tabs + Exclude Test Toggle + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#f1f5f9]">
        <div className="flex flex-wrap items-center gap-1.5">
          {quickTabs.map((tab) => {
            const isActive = filters.quickTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleQuickTab(tab.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-gradient-to-r from-[#6366f1] to-[#7c3aed] text-white shadow-sm shadow-purple-500/20'
                    : 'bg-[#f8fafc] text-[#0f172a] border border-[#e2e8f0] hover:border-purple-300 hover:bg-purple-50/40'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-semibold ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : tab.alert
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-[#ede9fe] text-[#7c3aed]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Exclude ₹1 Test Payments Toggle */}
          <button
            type="button"
            onClick={() => onChange((prev) => ({ ...prev, excludeTests: !prev.excludeTests }))}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
              filters.excludeTests
                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                : 'bg-white text-[#475569] border-[#cbd5e1] hover:bg-slate-50'
            }`}
            title="Filter out internal ₹1.00 test transactions"
          >
            {filters.excludeTests ? '✓ ₹1 Tests Hidden' : 'Show ₹1 Tests'}
          </button>

          {onRebuild && (
            <button
              type="button"
              onClick={onRebuild}
              disabled={isRebuilding}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#cbd5e1] bg-white text-xs font-bold text-[#0f172a] hover:bg-slate-50 hover:border-purple-300 transition-colors disabled:opacity-50"
              title="Re-correlate Razorpay + Meta tables into Customer Journeys"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#7c3aed] ${isRebuilding ? 'animate-spin' : ''}`} />
              <span>{isRebuilding ? 'Syncing...' : 'Sync Journeys'}</span>
            </button>
          )}

          {/* Column Chooser */}
          <div className="relative" ref={colsRef}>
            <button
              type="button"
              onClick={() => setIsColumnsOpen(!isColumnsOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#cbd5e1] bg-white text-xs font-bold text-[#0f172a] hover:bg-slate-50 hover:border-purple-300 transition-colors"
            >
              <Columns className="w-3.5 h-3.5 text-[#7c3aed]" />
              <span>Columns</span>
            </button>

            {isColumnsOpen && (
              <div className="absolute right-0 top-10 z-50 w-64 bg-white rounded-2xl shadow-2xl border border-[#e2e8f0] p-3 text-xs animate-in fade-in zoom-in-95 duration-150">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#f1f5f9]">
                  <span className="font-semibold text-[#0f172a]">Visible Columns</span>
                  <button
                    type="button"
                    onClick={onResetColumns}
                    className="text-[11px] font-bold text-[#7c3aed] hover:underline"
                  >
                    Reset Default
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto space-y-1 pr-1">
                  {ALL_JOURNEY_COLUMNS.map((col) => {
                    const checked = visibleColumns[col.key] ?? col.defaultVisible;
                    return (
                      <label
                        key={col.key}
                        className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        <span className="font-semibold text-[#0f172a]">{col.label}</span>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggleColumn(col.key)}
                          className="accent-[#7c3aed] w-3.5 h-3.5"
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleExport}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] text-xs font-bold text-[#0f172a] hover:bg-slate-100 hover:border-purple-300 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#7c3aed]" />
            <span>Export Sheet</span>
          </button>
        </div>
      </div>

      {/* Row 2: Search Omnibar + Add Parameter Hover Popover + Date Picker */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2.5">
        <div className="flex-1 flex items-center bg-[#f8fafc] border border-[#cbd5e1] rounded-xl px-3.5 h-[40px] focus-within:border-[#7c3aed] focus-within:ring-2 focus-within:ring-purple-100 transition-all">
          <Search className="w-4 h-4 text-[#334155] mr-2.5 shrink-0" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onChange((prev) => ({ ...prev, search: e.target.value }))}
            placeholder="Search customer, phone, email, Razorpay Order ID, Payment ID, Meta Campaign, Ad Set, Ad..."
            className="w-full bg-transparent text-xs font-semibold text-[#0f172a] placeholder:text-[#334155] outline-none"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onChange((prev) => ({ ...prev, search: '' }))}
              className="text-[#475569] hover:text-slate-700 ml-2"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* + Add Parameter Dropdown */}
        <div className="relative" ref={filterRef}>
          <button
            type="button"
            onClick={() => setIsFilterMenuOpen(!isFilterMenuOpen)}
            className="h-[40px] px-4 rounded-xl bg-[#ede9fe] text-[#7c3aed] border border-purple-200 hover:bg-purple-100 text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>+ Add Parameter</span>
          </button>

          {isFilterMenuOpen && (
            <div className="absolute right-0 top-11 z-50 w-[640px] max-w-[95vw] bg-white rounded-2xl shadow-2xl border border-[#e2e8f0] overflow-hidden flex divide-x divide-[#eef0f6] animate-in fade-in zoom-in-95 duration-150">
              {/* Left: Parameter List */}
              <div className="w-56 bg-[#f8fafc] p-2 space-y-0.5 max-h-[380px] overflow-y-auto shrink-0">
                <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#334155]">
                  Journey &amp; Attribution Parameters
                </div>
                {parameterDefinitions.map((p) => {
                  const Icon = p.icon;
                  const active = hoveredParam === p.key;
                  const hasVal = getCurrentFilterValue(p.key) !== 'ALL';
                  return (
                    <button
                      key={p.key}
                      type="button"
                      onMouseEnter={() => setHoveredParam(p.key)}
                      onClick={() => setHoveredParam(p.key)}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold text-left transition-colors ${
                        active ? 'bg-[#ede9fe] text-[#7c3aed]' : 'text-[#0f172a] hover:bg-white'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{p.label}</span>
                      </span>
                      <span className="flex items-center gap-1 shrink-0">
                        {hasVal && <span className="w-2 h-2 rounded-full bg-[#7c3aed]" />}
                        <ChevronRight className="w-3.5 h-3.5 text-[#475569]" />
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right: Live Parameter Values */}
              <div className="flex-1 p-3 max-h-[380px] overflow-y-auto">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#f1f5f9]">
                  <span className="text-xs font-semibold text-[#0f172a]">{activeParamDef.label}</span>
                  {getCurrentFilterValue(activeParamDef.key) !== 'ALL' && (
                    <button
                      type="button"
                      onClick={() => setFilterParam(activeParamDef.key, 'ALL')}
                      className="text-[11px] font-bold text-rose-600 hover:underline"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className="space-y-1">
                  {activeParamDef.options.length === 0 ? (
                    <div className="text-xs text-[#334155] py-6 text-center font-medium">
                      No values recorded in current dataset.
                    </div>
                  ) : (
                    activeParamDef.options.map((opt) => {
                      const selected = getCurrentFilterValue(activeParamDef.key) === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setFilterParam(activeParamDef.key, opt.value);
                            setIsFilterMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs text-left transition-colors ${
                            selected
                              ? 'bg-[#ede9fe] text-[#7c3aed] font-semibold'
                              : 'hover:bg-[#f8fafc] text-[#0f172a] font-semibold'
                          }`}
                        >
                          <span className="truncate pr-2">{opt.label}</span>
                          {selected && <Check className="w-3.5 h-3.5 shrink-0 text-[#7c3aed]" />}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Date Picker */}
        <div className="shrink-0">
          <EnterpriseDateRangePicker />
        </div>
      </div>

      {/* Row 3: Active Filter Chips */}
      {activeChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {activeChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ede9fe] text-[#7c3aed] border border-purple-200 text-[11px] font-semibold"
            >
              <span className="text-[#475569] font-bold">{chip.label}:</span>
              <span className="max-w-[220px] truncate">{chip.value}</span>
              <button type="button" onClick={chip.onRemove} className="hover:text-rose-600">
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-[#334155] hover:text-rose-600 px-2 py-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset All</span>
          </button>
        </div>
      )}
    </div>
  );
};
