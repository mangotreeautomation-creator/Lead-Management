'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { themeLabApi } from '../../../lib/api';
import { CustomerJourneyItem } from '../../../lib/types';
import { JourneyDetailDrawer } from '../../journeys/JourneyDetailDrawer';
import { exportToXLSX } from '../../../utils/exportUtils';
import { TableLoadingOverlay, ServerPaginationFooter } from '../../ui/TableLoadingOverlay';
import {
  Bot,
  PhoneCall,
  Download,
  RefreshCw,
  AlertTriangle,
  Eye,
  Clock,
  IndianRupee,
  ShieldCheck,
} from 'lucide-react';

export const WhatsAppAiView: React.FC = () => {
  const [failedJourneys, setFailedJourneys] = useState<CustomerJourneyItem[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [selectedJourney, setSelectedJourney] = useState<CustomerJourneyItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const loadQueue = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await themeLabApi.getJourneys({
        page: currentPage,
        limit: pageSize,
        finalStatus: 'FAILED',
        excludeTests: true,
      });
      setFailedJourneys(Array.isArray(res?.data) ? res.data : []);
      setSummary(res?.summary || {});
      setTotalCount(Number(res?.pagination?.total ?? res?.summary?.failedOnlyJourneys ?? 0));
      setTotalPages(Math.max(1, Number(res?.pagination?.totalPages || 1)));
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, pageSize]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const recoverablePipeline = Number(totalCount || summary.failedOnlyJourneys || failedJourneys.length) * 1499;

  const handleExportQueue = async () => {
    const res = await themeLabApi.getJourneys({
      page: 1,
      limit: 10000,
      finalStatus: 'FAILED',
      excludeTests: true,
    });
    const allFailed: CustomerJourneyItem[] = Array.isArray(res?.data) ? res.data : failedJourneys;
    exportToXLSX(
      allFailed.map((j) => ({
        'Customer Name': j.customer_name,
        Phone: j.phone_number || '',
        Email: j.email_id || '',
        Funnel: j.landing_funnel ? `/${j.landing_funnel}` : 'direct',
        Language: j.report_language || '',
        'Failed Attempts': j.failed_attempts_count,
        'Failure Reason': j.last_failure_reason || '',
        'AI Telemate Status': j.ai_call_status || 'NOT_CALLED',
        'AI Call Attempts': j.ai_call_attempts || 0,
        'Meta Campaign': j.meta_campaign_name || 'Direct',
        'Last Checkout Attempt': j.last_attempt_at
          ? new Date(j.last_attempt_at).toLocaleString('en-IN')
          : '',
      })),
      `AI_Telemate_Recovery_Queue_${new Date().toISOString().slice(0, 10)}`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Integration Status Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0f172a] via-[#1e1b4b] to-[#312e81] text-white p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#7c3aed] flex items-center justify-center shrink-0">
            <Bot className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold">AI Telemate Outbound Voice Recovery Engine</h3>
              <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-200 border border-amber-300/30 text-[10px] font-semibold uppercase">
                Ready · Awaiting Telephony Hook
              </span>
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Automatically places personalized AI recovery calls when a Razorpay payment fails without subsequent capture. No historical November calls have been placed yet (0 executed).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadQueue}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh Queue</span>
          </button>
          <button
            type="button"
            onClick={handleExportQueue}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Call Queue (.xlsx)</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-[#e2e8f0] shadow-xs">
          <span className="text-[10.5px] font-semibold uppercase text-[#334155]">
            Eligible Failed Queue
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-rose-700">
            {failedJourneys.length}
          </div>
          <div className="text-[11px] font-semibold text-[#334155]">
            Unrecovered last-end failed customers
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#e2e8f0] shadow-xs">
          <span className="text-[10.5px] font-semibold uppercase text-[#334155]">
            Recoverable Pipeline
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#7c3aed]">
            ₹{recoverablePipeline.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] font-semibold text-[#334155]">@ ₹1,499 base Vastu Report</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#e2e8f0] shadow-xs">
          <span className="text-[10.5px] font-semibold uppercase text-[#334155]">
            AI Calls Triggered
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-[#0f172a]">
            {summary.aiCalledJourneys || 0}
          </div>
          <div className="text-[11px] font-semibold text-[#334155]">
            Honest baseline — 0 historical calls
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-[#e2e8f0] shadow-xs">
          <span className="text-[10.5px] font-semibold uppercase text-[#334155]">
            AI Recovered Orders
          </span>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
            {summary.aiRecoveredJourneys || 0}
          </div>
          <div className="text-[11px] font-semibold text-[#334155]">
            Updates automatically via webhook
          </div>
        </div>
      </div>

      {/* Live Failed-Only AI Calling Queue Table */}
      <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#e2e8f0] flex items-center justify-between">
          <div>
            <h4 className="text-sm font-semibold text-[#0f172a] flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-[#7c3aed]" />
              <span>AI Telemate Outbound Calling Queue ({failedJourneys.length} Customers)</span>
            </h4>
            <p className="text-xs text-[#334155]">
              Only customers whose final attempt failed (never captured) appear in this calling queue
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold border border-emerald-200">
            <ShieldCheck className="w-3.5 h-3.5" /> Zero Paid Customers Leaked
          </span>
        </div>

        <div className="relative overflow-x-auto">
          <TableLoadingOverlay
            isLoading={isLoading}
            hasRows={failedJourneys.length > 0}
            page={currentPage}
            totalPages={totalPages}
            label={`Loading ${pageSize} failed leads from database...`}
          />
          <table className={`w-full text-left text-xs transition-all duration-200 ${isLoading && failedJourneys.length > 0 ? 'blur-[2.5px] opacity-55 pointer-events-none select-none' : ''}`}>
            <thead className="bg-[#f8fafc] uppercase text-[10.5px] font-semibold text-[#0f172a] border-b border-[#e2e8f0]">
              <tr>
                <th className="py-2.5 px-4">Customer</th>
                <th className="py-2.5 px-4">Phone Number</th>
                <th className="py-2.5 px-4">Funnel / Lang</th>
                <th className="py-2.5 px-4">Fails</th>
                <th className="py-2.5 px-4">Last Failure Reason</th>
                <th className="py-2.5 px-4">AI Telemate Status</th>
                <th className="py-2.5 px-4">AI Calls</th>
                <th className="py-2.5 px-4">Failed At (IST)</th>
                <th className="py-2.5 px-4 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {isLoading && failedJourneys.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center font-bold text-[#334155]">
                    Loading unrecovered failed journeys...
                  </td>
                </tr>
              ) : (
                failedJourneys.map((j) => (
                  <tr
                    key={j.id}
                    onClick={() => setSelectedJourney(j)}
                    className="hover:bg-[#f8faff] cursor-pointer"
                  >
                    <td className="py-2.5 px-4 font-bold text-[#0f172a] whitespace-nowrap">
                      {j.customer_name}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-[#7c3aed] whitespace-nowrap">
                      {j.phone_number || '—'}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="font-bold text-[#7c3aed]">/{j.landing_funnel || 'direct'}</span>
                      <span className="ml-1.5 text-[#334155]">{j.report_language || ''}</span>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 tabular-nums font-semibold text-[11px]">
                        {j.failed_attempts_count}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 max-w-[260px] truncate text-rose-700 font-semibold">
                      {j.last_failure_reason ? (
                        <span className="inline-flex items-center gap-1" title={j.last_failure_reason}>
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          {j.last_failure_reason}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 text-[#7c3aed] border border-purple-200 font-bold text-[10px]">
                        <Bot className="w-3 h-3" />
                        {(j.ai_call_status || 'NOT_CALLED').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 tabular-nums font-bold text-[#475569]">
                      {j.ai_call_attempts || 0}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap text-[#334155]">
                      {j.last_attempt_at
                        ? new Date(j.last_attempt_at).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedJourney(j);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#7c3aed] text-white text-[11px] font-bold"
                      >
                        <Eye className="w-3 h-3" />
                        <span>360</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <ServerPaginationFooter
          page={currentPage}
          totalPages={totalPages}
          total={totalCount}
          pageSize={pageSize}
          noun="failed leads"
          isLoading={isLoading}
          onPageChange={setCurrentPage}
        />
      </div>

      <JourneyDetailDrawer journey={selectedJourney} onClose={() => setSelectedJourney(null)} />
    </div>
  );
};
