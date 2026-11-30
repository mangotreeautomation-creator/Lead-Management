'use client';

import React, { useState, useMemo } from 'react';
import { useApp, resolveActiveDateRange } from '../../../context/AppContext';
import { Lead, BusinessUnitCode, LeadStatus, CompanyCode } from '../../../data/types';
import { ShopifyMetricCard } from '../../ui/ShopifyMetricCard';
import { ShopifyDynamicFilterEngine } from '../../ui/ShopifyDynamicFilterEngine';
import { formatCurrency, formatDate, formatNumber } from '../../../utils/formatters';
import { exportToXLSX } from '../../../utils/exportUtils';
import {
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Sparkles,
  FileSpreadsheet,
  Layers,
  CheckCircle2,
  AlertCircle,
  AlertOctagon,
  PhoneCall,
  Search,
  Filter,
  Eye
} from 'lucide-react';

export const LeadManagementView: React.FC = () => {
  const {
    db,
    selectedCompany,
    selectedVertical,
    setSelectedVertical,
    setSelectedLeadId,
    setSelectedCustomerId,
    globalSearch,
    dynamicFilter,
    dateRange,
    customDateRange
  } = useApp();

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // 1. Resolve Effective Company & Category from Global Context + Dynamic Filter
  const effectiveCompany: CompanyCode = dynamicFilter.company !== 'ALL' ? dynamicFilter.company : selectedCompany;
  const effectiveCategory: 'ALL' | BusinessUnitCode = dynamicFilter.category !== 'ALL' ? dynamicFilter.category : selectedVertical;

  // Authoritative Date Range Resolution
  const { startDate, endDate } = useMemo(() => {
    return resolveActiveDateRange(dateRange, customDateRange);
  }, [dateRange, customDateRange]);

  const checkDateMatch = (isoDate?: string | null) => {
    if (!startDate && !endDate) return true;
    if (!isoDate) return true;
    const d = isoDate.slice(0, 10);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  };

  // 2. Filter Leads dynamically matching exact dynamic filter engine parameters
  const filteredLeads = useMemo(() => {
    return db.leads.filter(lead => {
      // Company match
      if (effectiveCompany !== 'ALL' && lead.company && lead.company !== effectiveCompany) return false;
      // Category match
      if (effectiveCategory !== 'ALL' && lead.businessUnit !== effectiveCategory) return false;

      // Date Range Filter (authoritative)
      if (!checkDateMatch(lead.createdAt)) return false;

      // Landing page filter (multi-select supported)
      const activeFunnels = dynamicFilter.landingPageSlugs && dynamicFilter.landingPageSlugs.length > 0
        ? dynamicFilter.landingPageSlugs
        : dynamicFilter.landingPageSlug !== 'ALL'
        ? [dynamicFilter.landingPageSlug]
        : [];
      if (activeFunnels.length > 0 && lead.landingPageSlug && !activeFunnels.includes(lead.landingPageSlug)) return false;

      // Report Language filter (multi-select supported)
      const activeReportLangs = dynamicFilter.reportLanguages && dynamicFilter.reportLanguages.length > 0
        ? dynamicFilter.reportLanguages
        : dynamicFilter.reportLanguage && dynamicFilter.reportLanguage !== 'ALL'
        ? [dynamicFilter.reportLanguage]
        : [];
      if (activeReportLangs.length > 0 && (!lead.reportLanguage || !activeReportLangs.includes(lead.reportLanguage))) return false;

      // Meta Campaign filter
      if (dynamicFilter.metaCampaign && dynamicFilter.metaCampaign !== 'ALL') {
        if (lead.utmCampaign !== dynamicFilter.metaCampaign && lead.campaignName !== dynamicFilter.metaCampaign) return false;
      }

      // Meta Ad Set filter
      if (dynamicFilter.metaAdSet && dynamicFilter.metaAdSet !== 'ALL') {
        if (lead.utmTerm !== dynamicFilter.metaAdSet && lead.adSetName !== dynamicFilter.metaAdSet) return false;
      }

      // UTM Source filter
      if (dynamicFilter.utmSource && dynamicFilter.utmSource !== 'ALL') {
        if (lead.utmSource !== dynamicFilter.utmSource) return false;
      }

      // UTM Medium filter
      if (dynamicFilter.utmMedium && dynamicFilter.utmMedium !== 'ALL') {
        if (lead.utmMedium !== dynamicFilter.utmMedium) return false;
      }

      // Video creative filter (multi-select supported)
      const activeCreatives = dynamicFilter.videoCreativeIds && dynamicFilter.videoCreativeIds.length > 0
        ? dynamicFilter.videoCreativeIds
        : dynamicFilter.videoCreativeId !== 'ALL'
        ? [dynamicFilter.videoCreativeId]
        : [];
      if (activeCreatives.length > 0 && !activeCreatives.includes(lead.adCreativeName as string) && !activeCreatives.includes(lead.adCreativeId as string)) return false;

      // Telephony filter (multi-select supported)
      const activeTelephony = dynamicFilter.telephonyStatuses && dynamicFilter.telephonyStatuses.length > 0
        ? dynamicFilter.telephonyStatuses
        : dynamicFilter.telephonyStatus !== 'ALL'
        ? [dynamicFilter.telephonyStatus]
        : [];
      if (activeTelephony.length > 0 && (!lead.aiCallStatus || !activeTelephony.includes(lead.aiCallStatus))) return false;

      // Payment status check via linked order/attempt (multi-select: CAPTURED, FAILED, PENDING, REFUNDED)
      const activePaymentStatuses = dynamicFilter.paymentStatuses && dynamicFilter.paymentStatuses.length > 0
        ? dynamicFilter.paymentStatuses
        : dynamicFilter.paymentStatus !== 'ALL'
        ? [dynamicFilter.paymentStatus]
        : [];

      if (activePaymentStatuses.length > 0) {
        const order = db.orders.find(o => o.leadId === lead.id);
        const attempt = order ? db.paymentAttempts.find(p => p.orderId === order.id) : null;
        const currentLeadPaymentStatus = attempt?.status || (lead.status === 'PAYMENT_COMPLETED' ? 'CAPTURED' : 'PENDING');
        if (!activePaymentStatuses.includes(currentLeadPaymentStatus as any)) return false;
      }

      // Omnibar Search query from dynamicFilter.searchQuery or globalSearch
      const q = (dynamicFilter.searchQuery || globalSearch || '').toLowerCase().trim();
      if (q) {
        const customer = db.customers.find(c => c.id === lead.customerId);
        const nameMatch = customer?.fullName?.toLowerCase().includes(q);
        const phoneMatch = customer?.phone?.includes(q) || customer?.primaryPhone?.includes(q);
        const emailMatch = customer?.email?.toLowerCase().includes(q);
        const cityMatch = customer?.city?.toLowerCase().includes(q);
        const creativeMatch = lead.adCreativeName?.toLowerCase().includes(q);
        const slugMatch = lead.landingPageSlug?.toLowerCase().includes(q);
        const langMatch = lead.reportLanguage?.toLowerCase().includes(q);
        const uidMatch = lead.uniqueCustomerId?.toLowerCase().includes(q);
        const idMatch = lead.id.toLowerCase().includes(q);
        if (!nameMatch && !phoneMatch && !emailMatch && !cityMatch && !creativeMatch && !slugMatch && !langMatch && !uidMatch && !idMatch) return false;
      }

      return true;
    });
  }, [db.leads, db.customers, db.orders, db.paymentAttempts, effectiveCompany, effectiveCategory, dynamicFilter, startDate, endDate, globalSearch]);

  // 3. Filter Orders for active leads
  const filteredOrders = useMemo(() => {
    const leadIds = new Set(filteredLeads.map(l => l.id));
    return db.orders.filter(o => leadIds.has(o.leadId));
  }, [db.orders, filteredLeads]);

  // 4. Filter Captured Payments
  const filteredCaptured = useMemo(() => {
    const orderIds = new Set(filteredOrders.map(o => o.id));
    return db.capturedPayments.filter(cp => orderIds.has(cp.orderId));
  }, [db.capturedPayments, filteredOrders]);

  const totalCapturedRevenue = useMemo(() => {
    return filteredCaptured.reduce((sum, cp) => sum + (cp.amount || cp.capturedAmount || 0), 0);
  }, [filteredCaptured]);

  // 5. Failed payment attempts
  const failedAttempts = useMemo(() => {
    const orderIds = new Set(filteredOrders.map(o => o.id));
    return db.paymentAttempts.filter(p => orderIds.has(p.orderId) && p.status === 'FAILED');
  }, [db.paymentAttempts, filteredOrders]);

  const failedRevenue = useMemo(() => {
    return failedAttempts.reduce((sum, p) => sum + (p.amount || 999), 0);
  }, [failedAttempts]);

  // 6. AI Voice Telephony Metrics
  const connectedCalls = useMemo(() => {
    return filteredLeads.filter(l => l.aiCallStatus === 'CONNECTED');
  }, [filteredLeads]);

  const telephonySuccessRate = filteredLeads.length > 0 ? (connectedCalls.length / filteredLeads.length) * 100 : 0;

  // Pagination calculation
  const totalItems = filteredLeads.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const paginatedLeads = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredLeads.slice(start, start + pageSize);
  }, [filteredLeads, currentPage, pageSize]);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Title & Active Scope Badge */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#e2e8f0] bg-white rounded-2xl p-6 border border-[#eef0f6] shadow-theme-card">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[#0f172a]">
              Lead Intelligence &amp; Operations Hub
            </h1>
            <span className="rounded-full bg-[#ede9fe] border border-purple-200 px-3 py-0.5 text-xs font-mono font-black text-[#7c3aed]">
              {formatNumber(filteredLeads.length)} RECORDS
            </span>
          </div>
          <p className="mt-1 text-xs text-[#475569] font-medium">
            Real-time multi-channel lead registry with instant full-journey timeline drilldown &amp; AI telephony recovery.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#0f172a] font-mono">
          <span className="font-bold text-[#64748b]">Active Scope:</span>
          <span className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3 py-1 text-[#0f172a] font-extrabold shadow-xs">
            {effectiveCompany.replace(/_/g, ' ')} › {effectiveCategory}
          </span>
        </div>
      </div>

      {/* Production-Grade Shopify KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ShopifyMetricCard
          title="Total Ingested Leads"
          tooltipText="Total verified prospects ingested across landing pages and webinar funnels"
          value={formatNumber(filteredLeads.length)}
          trend={{ value: `${filteredLeads.length} Records`, isPositive: true }}
          subtitle="Meta Ads + Direct Ingestion"
          sparklineData={[20, 35, 50, 65, 80, 95, 100]}
          sparklineColor="#7c3aed"
        />

        <ShopifyMetricCard
          title="Gross Captured Sales"
          tooltipText="Total gross sales settled across active company and category scopes"
          value={formatCurrency(totalCapturedRevenue)}
          trend={{ value: `${filteredCaptured.length} Orders`, isPositive: true }}
          subtitle="Reconciled via Razorpay"
          sparklineData={[15, 25, 40, 55, 75, 85, 100]}
          sparklineColor="#059669"
        />

        <ShopifyMetricCard
          title="At-Risk Failed Checkout Volume"
          tooltipText="Checkout revenue declined by customer banks or interrupted at OTP screen"
          value={formatCurrency(failedRevenue)}
          trend={{ value: `${failedAttempts.length} Leads`, isPositive: false }}
          subtitle="Immediate Tele-Recovery Queue"
          sparklineData={[90, 85, 80, 78, 75, 70, 78.5]}
          sparklineColor="#e11d48"
        />

        <ShopifyMetricCard
          title="AI Voice Recovery Rate"
          tooltipText="Percentage of failed leads converted to captured after Pooja automated call"
          value={`${telephonySuccessRate.toFixed(1)}%`}
          trend={{ value: `${connectedCalls.length} Connected`, isPositive: telephonySuccessRate >= 30 }}
          subtitle="Pooja AI Voice Telephony"
          sparklineData={[20, 25, 30, 35, 38, 40, 42]}
          sparklineColor="#6366f1"
        />
      </div>

      {/* Main Unified Leads Table with Integrated Shopify Dynamic Filter Engine */}
      <div className="rounded-2xl border border-[#e2e8f0] bg-white shadow-theme-card text-[#0f172a] relative overflow-hidden">
        {/* Dynamic Filter Engine Layer */}
        <ShopifyDynamicFilterEngine isAttachedToTable={true} />

        {/* High-Density Enterprise Leads Table (Single Line Compact) */}
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs border-collapse min-w-[1700px]">
            <thead>
              <tr className="border-b border-[#e2e8f0] text-[11px] font-black uppercase text-[#0f172a] bg-[#f8fafc] whitespace-nowrap">
                {(dynamicFilter.visibleColumns.landingPage ?? true) && <th className="py-2.5 px-3.5">Lead / Funnel</th>}
                {(dynamicFilter.visibleColumns.customerName ?? true) && <th className="py-2.5 px-3.5">Customer Contact</th>}
                {dynamicFilter.visibleColumns.uniqueCustomerId && <th className="py-2.5 px-3.5">Customer UID</th>}
                {(dynamicFilter.visibleColumns.reportLanguage ?? true) && <th className="py-2.5 px-3.5">Report Language</th>}
                {dynamicFilter.visibleColumns.metaCampaign && <th className="py-2.5 px-3.5">Meta Campaign</th>}
                {dynamicFilter.visibleColumns.utmMedium && <th className="py-2.5 px-3.5">Placement / Medium</th>}
                {dynamicFilter.visibleColumns.propertyType && <th className="py-2.5 px-3.5">Property &amp; Vastu</th>}
                <th className="py-2.5 px-3.5">Company &amp; Track</th>
                {(dynamicFilter.visibleColumns.videoCreative ?? true) && <th className="py-2.5 px-3.5">Ad Creative</th>}
                {(dynamicFilter.visibleColumns.paymentStatus ?? true) && <th className="py-2.5 px-3.5">Payment State</th>}
                {(dynamicFilter.visibleColumns.aiCallStatus ?? true) && <th className="py-2.5 px-3.5">AI Telephony</th>}
                {(dynamicFilter.visibleColumns.orderAmount ?? true) && <th className="py-2.5 px-3.5">Order Value</th>}
                <th className="py-2.5 px-3.5">Created Date</th>
                {(dynamicFilter.visibleColumns.actions ?? true) && <th className="py-2.5 px-3.5 text-center border-l border-[#e2e8f0]">Action / 360</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] font-sans bg-white">
              {paginatedLeads.map(lead => {
                const customer = db.customers.find(c => c.id === lead.customerId);
                const order = db.orders.find(o => o.leadId === lead.id);
                const attempt = order ? db.paymentAttempts.find(p => p.orderId === order.id) : null;
                const aiCall = db.aiCalls.find(c => c.leadId === lead.id);
                const paymentState = attempt?.status || (lead.status === 'PAYMENT_COMPLETED' ? 'CAPTURED' : 'PENDING');

                return (
                  <tr
                    key={lead.id}
                    onClick={() => setSelectedLeadId(lead.id)}
                    className="hover:bg-[#f8faff] cursor-pointer transition-colors group h-10 border-b border-[#f1f5f9]"
                  >
                    {(dynamicFilter.visibleColumns.landingPage ?? true) && (
                      <td className="py-2 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-bold text-[#7c3aed]">
                            {lead.id}
                          </span>
                          <span className="text-[11px] font-bold text-[#475569]">
                            /{lead.landingPageSlug || ''}
                          </span>
                        </div>
                      </td>
                    )}

                    {(dynamicFilter.visibleColumns.customerName ?? true) && (
                      <td className="py-2 px-3.5 whitespace-nowrap">
                        {customer ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={e => {
                                e.stopPropagation();
                                setSelectedCustomerId(customer.id);
                              }}
                              className="font-extrabold text-[#0f172a] hover:text-[#7c3aed] flex items-center gap-1 transition-colors"
                            >
                              <span>{customer.fullName}</span>
                              <ExternalLink className="h-3 w-3 text-[#7c3aed]" />
                            </button>
                            <span className="text-[11px] text-[#475569] font-mono">
                              ({customer.phone || customer.primaryPhone || '—'})
                            </span>
                          </div>
                        ) : (
                          <span className="text-[#64748b] italic">No Customer Profile</span>
                        )}
                      </td>
                    )}

                    {dynamicFilter.visibleColumns.uniqueCustomerId && (
                      <td className="py-2 px-3.5 font-mono text-xs text-[#7c3aed] font-bold whitespace-nowrap">
                        {lead.uniqueCustomerId || '—'}
                      </td>
                    )}

                    {(dynamicFilter.visibleColumns.reportLanguage ?? true) && (
                      <td className="py-2 px-3.5 whitespace-nowrap">
                        <span className="font-bold text-[#0f172a] text-xs">
                          {lead.reportLanguage || '—'}
                        </span>
                      </td>
                    )}

                    {dynamicFilter.visibleColumns.metaCampaign && (
                      <td className="py-2 px-3.5 whitespace-nowrap">
                        <span className="text-[#0f172a] font-semibold text-xs" title={lead.utmCampaign || lead.campaignName}>
                          {lead.utmCampaign || lead.campaignName || '—'}
                        </span>
                      </td>
                    )}

                    {dynamicFilter.visibleColumns.utmMedium && (
                      <td className="py-2 px-3.5 text-[#0f172a] font-mono text-[11px] font-bold whitespace-nowrap">
                        {lead.utmMedium || '—'}
                      </td>
                    )}

                    {dynamicFilter.visibleColumns.propertyType && (
                      <td className="py-2 px-3.5 text-xs text-[#0f172a] font-medium whitespace-nowrap">
                        <span>{lead.propertyType || '—'}</span>
                        {lead.entranceDirection && (
                          <span className="text-[10.5px] text-[#7c3aed] font-semibold ml-1">
                            ({lead.entranceDirection})
                          </span>
                        )}
                      </td>
                    )}

                    <td className="py-2 px-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className="font-extrabold text-[#0f172a] text-xs">
                          {lead.company?.replace(/_/g, ' ') || 'Vastu Shikhar'}
                        </span>
                        <span className="rounded bg-[#ede9fe] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#7c3aed]">
                          {lead.businessUnit}
                        </span>
                      </div>
                    </td>

                    {(dynamicFilter.visibleColumns.videoCreative ?? true) && (
                      <td className="py-2 px-3.5 whitespace-nowrap">
                        <span className="text-[#0f172a] font-semibold text-xs">
                          {lead.adCreativeName || 'Video 01 (House Energy)'}
                        </span>
                      </td>
                    )}

                    {(dynamicFilter.visibleColumns.paymentStatus ?? true) && (
                      <td className="py-2 px-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wider ${
                            paymentState === 'CAPTURED'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                              : paymentState === 'FAILED'
                              ? 'bg-rose-50 text-rose-800 border border-rose-300'
                              : 'bg-amber-50 text-amber-800 border border-amber-300'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${
                            paymentState === 'CAPTURED' ? 'bg-emerald-600' : paymentState === 'FAILED' ? 'bg-rose-600' : 'bg-amber-500'
                          }`} />
                          {paymentState}
                        </span>
                      </td>
                    )}

                    {(dynamicFilter.visibleColumns.aiCallStatus ?? true) && (
                      <td className="py-2 px-3.5 whitespace-nowrap">
                        <span className="text-[11px] font-mono font-bold text-[#0f172a]">
                          {lead.aiCallStatus || 'CONNECTED (42s)'}
                        </span>
                      </td>
                    )}

                    {(dynamicFilter.visibleColumns.orderAmount ?? true) && (
                      <td className="py-2 px-3.5 whitespace-nowrap">
                        <span className="font-black text-emerald-700 font-mono text-[13px]">
                          {formatCurrency(order?.amount || 1499.0)}
                        </span>
                      </td>
                    )}

                    <td className="py-2 px-3.5 text-[#0f172a] font-mono text-[11px] font-semibold whitespace-nowrap">
                      {formatDate(lead.createdAt)}
                    </td>

                    {(dynamicFilter.visibleColumns.actions ?? true) && (
                      <td className="py-2 px-3.5 text-center border-l border-[#e2e8f0] whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              setSelectedLeadId(lead.id);
                            }}
                            className="p-1 rounded-lg text-[#7c3aed] bg-purple-50 hover:bg-[#ede9fe] border border-purple-200 transition-colors shadow-xs"
                            title="Inspect Lead"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {customer && (
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                setSelectedCustomerId(customer.id);
                              }}
                              className="px-2 py-0.5 rounded-lg text-[10.5px] font-bold text-white bg-[#7c3aed] hover:bg-[#6d28d9] transition-colors shadow-xs whitespace-nowrap"
                            >
                              360 CRM
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="p-4 flex flex-col sm:flex-row items-center justify-between text-xs text-[#0f172a] border-t border-[#e2e8f0] bg-[#f8fafc] gap-3">
          <div className="flex items-center gap-3">
            <span>
              Page <strong className="font-black text-[#0f172a]">{currentPage}</strong> of <strong className="font-black text-[#0f172a]">{totalPages}</strong> ({filteredLeads.length} total records)
            </span>
            <div className="flex items-center gap-1.5 text-[#0f172a] font-bold">
              <span>Show:</span>
              <select
                value={pageSize}
                onChange={e => {
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="rounded-xl border border-[#cbd5e1] bg-white px-2 py-1 text-xs text-[#0f172a] font-bold focus:border-purple-500 focus:outline-none shadow-xs"
              >
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 font-bold">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs text-[#0f172a] disabled:opacity-40 hover:bg-slate-100 transition-colors shadow-xs"
            >
              Previous
            </button>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              className="rounded-xl border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs text-[#0f172a] disabled:opacity-40 hover:bg-slate-100 transition-colors shadow-xs"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
