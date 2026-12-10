'use client';

import React, { useState, useEffect } from 'react';
import { themeLabApi } from '../../../lib/api';
import { exportToXLSX, exportToCSV } from '../../../utils/exportUtils';
import {
  FileSpreadsheet,
  Download,
  DollarSign,
  Users,
  CreditCard,
  TrendingUp,
  Globe,
  Bot,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';

export const ReportsCentreView: React.FC = () => {
  const [selectedCat, setSelectedCat] = useState<'ALL' | 'FINANCIAL' | 'MARKETING' | 'RECOVERY'>('ALL');
  const [journeys, setJourneys] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [rawRzp, setRawRzp] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lastExportMsg, setLastExportMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      setIsLoading(true);
      try {
        const [jRes, aRes, rRes] = await Promise.all([
          themeLabApi.getJourneys({ limit: 5000, excludeTests: true }),
          themeLabApi.getJourneyAnalytics({ excludeTests: true }),
          themeLabApi.getRawRazorpayPayments({ excludeTests: true }),
        ]);
        setJourneys(Array.isArray(jRes?.data) ? jRes.data : []);
        setAnalytics(aRes || null);
        setRawRzp(Array.isArray(rRes?.data) ? rRes.data : []);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const kpis = analytics?.kpis || {};

  const reports = [
    {
      id: 'exec_pnl',
      category: 'FINANCIAL',
      title: 'Executive Revenue, Spend & ROAS Summary',
      desc: 'Consolidated Gross Revenue, Gateway Fees, GST, Net Settlement, Meta Spend, Blended ROAS, and Net Profit.',
      icon: DollarSign,
      countLabel: '1 Summary Sheet',
      buildRows: () => [
        { Metric: 'Total Customer Journeys (Excl Tests)', Value: kpis.totalJourneys || 0 },
        { Metric: 'Captured Customers', Value: kpis.capturedJourneys || 0 },
        { Metric: 'Failed Only Customers (Last End)', Value: kpis.failedOnlyJourneys || 0 },
        { Metric: 'Self-Recovered After Failures', Value: kpis.recoveredJourneys || 0 },
        { Metric: 'Upgraded / Bump Buyers', Value: kpis.upgradedJourneys || 0 },
        { Metric: 'Gross Captured Revenue (INR)', Value: kpis.grossRevenueInr || 0 },
        { Metric: 'Razorpay Gateway Fee (INR)', Value: kpis.totalFeeInr || 0 },
        { Metric: 'Razorpay GST Tax (INR)', Value: kpis.totalTaxInr || 0 },
        { Metric: 'Net Bank Settlement (INR)', Value: kpis.netRevenueInr || 0 },
        { Metric: 'Meta Ad Spend (INR)', Value: kpis.metaSpendInr || 0 },
        { Metric: 'Net Profit After Ad Spend (INR)', Value: kpis.netProfitAfterAdSpendInr || 0 },
        { Metric: 'Blended ROAS (x)', Value: kpis.blendedRoas || 0 },
        { Metric: 'Average Order Value (INR)', Value: kpis.aovInr || 0 },
        { Metric: 'Cost Per Acquisition (INR)', Value: kpis.cpaInr || 0 },
      ],
    },
    {
      id: 'all_journeys',
      category: 'FINANCIAL',
      title: 'Complete Customer Journeys Ledger (29 Fields)',
      desc: 'Every unique customer row with base + upgrade spend, failed count, Meta campaign/adset/ad & Razorpay IDs.',
      icon: Users,
      countLabel: `${journeys.length} Customers`,
      buildRows: () =>
        journeys.map((j) => ({
          'Customer ID': j.unique_customer_id || j.journey_key,
          'Customer Name': j.customer_name,
          Phone: j.phone_number || '',
          Email: j.email_id || '',
          'Landing Funnel': j.landing_funnel ? `/${j.landing_funnel}` : 'direct',
          Language: j.report_language || '',
          'Product Plan': j.product_plan || '',
          'Upgrade Status': j.upgrade_status,
          'Upgrade Amount (INR)': Number(j.upgrade_amount_inr || 0),
          'Total Attempts': j.total_attempts_count,
          'Failed Attempts': j.failed_attempts_count,
          'Recovered After Fail': j.recovered_after_failure ? 'YES' : 'NO',
          'Final Status': j.final_status,
          'Gross Revenue (INR)': Number(j.total_captured_revenue_inr || 0),
          'Net Settlement (INR)': Number(j.total_net_revenue_inr || 0),
          'Payment Method': j.payment_method || '',
          'Latest Order ID': j.latest_razorpay_order_id || '',
          'Latest Payment ID': j.latest_razorpay_payment_id || '',
          'Meta Campaign': j.meta_campaign_name || 'Direct',
          'Meta Ad Set': j.meta_adset_name || '',
          'Meta Ad': j.meta_ad_name || '',
          Placement: j.placement || '',
          'AI Telemate Status': j.ai_call_status || 'NOT_CALLED',
          'AI Call Attempts': j.ai_call_attempts || 0,
          'Last Activity': j.last_attempt_at ? new Date(j.last_attempt_at).toLocaleString('en-IN') : '',
        })),
    },
    {
      id: 'failed_recovery',
      category: 'RECOVERY',
      title: 'Failed-Only AI Telemate Calling Queue',
      desc: 'Customers whose final checkout attempt failed (0 captures). Ready for AI Telemate voice follow-up.',
      icon: Bot,
      countLabel: `${journeys.filter((j) => j.final_status === 'FAILED').length} Leads`,
      buildRows: () =>
        journeys
          .filter((j) => j.final_status === 'FAILED')
          .map((j) => ({
            'Customer Name': j.customer_name,
            Phone: j.phone_number || '',
            Email: j.email_id || '',
            Funnel: j.landing_funnel ? `/${j.landing_funnel}` : 'direct',
            Language: j.report_language || '',
            'Failed Attempts': j.failed_attempts_count,
            'Last Failure Reason': j.last_failure_reason || '',
            'Payment Method': j.payment_method || '',
            'Order ID': j.latest_razorpay_order_id || '',
            'Meta Campaign': j.meta_campaign_name || 'Direct',
            'AI Call Status': j.ai_call_status || 'NOT_CALLED',
            'Last Attempt (IST)': j.last_attempt_at
              ? new Date(j.last_attempt_at).toLocaleString('en-IN')
              : '',
          })),
    },
    {
      id: 'upgraded_buyers',
      category: 'FINANCIAL',
      title: 'Upgraded & Bump High-LTV Buyers',
      desc: 'Customers who purchased Base + Upgrade or Consultation Bump.',
      icon: Sparkles,
      countLabel: `${
        journeys.filter((j) => j.upgrade_status === 'CAPTURED' || j.upgrade_status === 'BUMP_CAPTURED')
          .length
      } Buyers`,
      buildRows: () =>
        journeys
          .filter((j) => j.upgrade_status === 'CAPTURED' || j.upgrade_status === 'BUMP_CAPTURED')
          .map((j) => ({
            'Customer Name': j.customer_name,
            Phone: j.phone_number || '',
            Email: j.email_id || '',
            Funnel: j.landing_funnel ? `/${j.landing_funnel}` : '',
            'Upgrade Type': j.upgrade_status,
            'Base INR': Number(j.base_report_amount_inr || 0),
            'Upgrade INR': Number(j.upgrade_amount_inr || 0),
            'Total Revenue INR': Number(j.total_captured_revenue_inr || 0),
            'Meta Campaign': j.meta_campaign_name || 'Direct',
            'Meta Ad': j.meta_ad_name || '',
          })),
    },
    {
      id: 'campaign_roas',
      category: 'MARKETING',
      title: 'Meta Campaign Spend & ROAS Ledger',
      desc: 'Every Meta campaign with Spend, Impressions, Clicks, CTR, CPC, Attributed Revenue, CPA & ROAS.',
      icon: TrendingUp,
      countLabel: `${(analytics?.campaigns || []).length} Campaigns`,
      buildRows: () => analytics?.campaigns || [],
    },
    {
      id: 'ad_creatives',
      category: 'MARKETING',
      title: 'Meta Video Ad Creatives Attribution',
      desc: 'Ad-level spend, CTR, buyer conversions & revenue matched by utm_content.',
      icon: TrendingUp,
      countLabel: `${(analytics?.topAds || []).length} Creatives`,
      buildRows: () => analytics?.topAds || [],
    },
    {
      id: 'funnels_langs',
      category: 'MARKETING',
      title: 'Landing Funnels & Language Breakdown',
      desc: 'Conversion rates, upgrade rates & revenue split across /fb4, /sales, /main, /fb1.',
      icon: Globe,
      countLabel: `${(analytics?.funnels || []).length} Funnels`,
      buildRows: () => [
        ...(analytics?.funnels || []).map((f: any) => ({ Type: 'Funnel', Name: `/${f.funnel}`, ...f })),
        ...(analytics?.languages || []).map((l: any) => ({ Type: 'Language', Name: l.language, ...l })),
      ],
    },
    {
      id: 'razorpay_tax_ledger',
      category: 'FINANCIAL',
      title: 'Raw Razorpay Gateway & GST Tax Ledger',
      desc: 'All individual Razorpay payment attempts with exact gateway fee, GST tax, VPA/bank & error reasons.',
      icon: CreditCard,
      countLabel: `${rawRzp.length} Transactions`,
      buildRows: () =>
        rawRzp.map((r) => ({
          'Payment ID': r.razorpay_payment_id,
          'Order ID': r.order_id,
          Status: r.status,
          'Amount (INR)': Number(r.amount_inr || 0),
          'Fee (INR)': Number(r.fee || 0) / 100,
          'GST Tax (INR)': Number(r.tax || 0) / 100,
          Method: r.method || '',
          Customer: r.notes?.name || '',
          Phone: r.contact || r.notes?.phone || '',
          'Failure Reason': r.error_description || '',
          'Created At (IST)': r.razorpay_created_at
            ? new Date(r.razorpay_created_at).toLocaleString('en-IN')
            : '',
        })),
    },
  ];

  const visibleReports =
    selectedCat === 'ALL' ? reports : reports.filter((r) => r.category === selectedCat);

  const handleDownload = (rep: (typeof reports)[number], format: 'xlsx' | 'csv') => {
    const data = rep.buildRows();
    const fname = `LeadPulse_${rep.id}_${new Date().toISOString().slice(0, 10)}`;
    if (format === 'xlsx') exportToXLSX(data, fname);
    else exportToCSV(data, fname);
    setLastExportMsg(`Downloaded ${rep.title} (${data.length} rows) as .${format}`);
    setTimeout(() => setLastExportMsg(null), 4000);
  };

  return (
    <div className="space-y-5">
      {/* Category Tabs */}
      <div className="bg-white rounded-2xl border border-[#e2e8f0] p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'FINANCIAL', 'MARKETING', 'RECOVERY'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCat(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-colors ${
                selectedCat === cat
                  ? 'bg-[#7c3aed] text-white'
                  : 'bg-[#f8fafc] text-[#475569] border border-[#e2e8f0]'
              }`}
            >
              {cat === 'ALL' ? 'All Reports' : cat}
            </button>
          ))}
        </div>
        {lastExportMsg && (
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{lastExportMsg}</span>
          </div>
        )}
      </div>

      {/* Report Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleReports.map((rep) => {
          const Icon = rep.icon;
          return (
            <div
              key={rep.id}
              className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-xs flex flex-col justify-between gap-4 hover:border-purple-300 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#ede9fe] text-[#7c3aed] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-[#0f172a]">{rep.title}</h4>
                    <p className="text-xs text-[#334155] mt-1 leading-relaxed">{rep.desc}</p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[#0f172a] text-[10.5px] font-semibold shrink-0">
                  {isLoading ? '...' : rep.countLabel}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#f1f5f9]">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleDownload(rep, 'csv')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs font-bold text-[#0f172a] hover:bg-slate-100 disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5 text-[#7c3aed]" />
                  <span>CSV</span>
                </button>
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => handleDownload(rep, 'xlsx')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-xs font-bold shadow-xs disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Download Excel (.xlsx)</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
