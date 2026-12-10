'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp, resolveActiveDateRange } from '../../../context/AppContext';
import { themeLabApi } from '../../../lib/api';
import { buildPathForModule, parseRouteUrl, syncBrowserUrl } from '../../../lib/routeSync';
import { exportToXLSX } from '../../../utils/exportUtils';
import { MiniBarChart, MiniBarDetail } from '../../dashboard/MiniBarChart';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { MetaPerformanceTrendCard } from './MetaPerformanceTrendCard';
import { MetaAdFunnelCard } from './MetaAdFunnelCard';
import { MetaPlacementVideoGrid } from './MetaPlacementVideoGrid';
import { CampaignOverviewModal } from '../../modals/CampaignOverviewModal';
import { MetaVideoPlayerModal, PlayableAdSummary } from '../../modals/MetaVideoPlayerModal';
import { MetaCreativeThumb } from '../../ui/MetaCreativeThumb';
import { TableLoadingOverlay, ServerPaginationFooter } from '../../ui/TableLoadingOverlay';
import {
  TrendingUp,
  Download,
  Search,
  RefreshCw,
  Film,
  Layers,
  Target,
  MousePointerClick,
  IndianRupee,
  Users,
  Video,
  Play,
} from 'lucide-react';

function buildWeeklyDetails(
  series: any[],
  field: string,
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
    buckets[bIdx] += Number(pt?.[field] || 0);
  });
  const maxB = Math.max(1, ...buckets);
  return buckets.map((val, i) => ({
    period: `Wk ${i + 1}`,
    value: formatter(val),
    height: Math.max(16, Math.round((val / maxB) * 95)),
  }));
}

function getRoasStyle(roas: number) {
  if (roas >= 1.4) {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (roas >= 1.0) {
    return 'bg-violet-50 text-[#6d28d9] border-violet-200';
  }
  if (roas >= 0.7) {
    return 'bg-amber-50 text-amber-800 border-amber-200';
  }
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

export const MarketingView: React.FC = () => {
  const { globalSearch, dateRange, customDateRange } = useApp();
  const [viewTab, setViewTab] = useState<'campaigns' | 'ads' | 'daily'>(() => {
    if (typeof window === 'undefined') return 'campaigns';
    const seg = (parseRouteUrl(window.location.pathname).subSegment || '').toLowerCase();
    return seg === 'ads' || seg === 'daily' ? seg : 'campaigns';
  });
  const [tierFilter, setTierFilter] = useState<'ALL' | 'WINNERS' | 'WATCH' | 'BLEEDERS'>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [rawRows, setRawRows] = useState<any[]>([]);
  const [rawPage, setRawPage] = useState(1);
  const [rawPageSize, setRawPageSize] = useState(10);
  const [rawTotalRows, setRawTotalRows] = useState(0);
  const [rawTotalPages, setRawTotalPages] = useState(1);
  const [analytics, setAnalytics] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState<{ campaign_id: string; campaign_name?: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    const cid = parseRouteUrl(window.location.pathname, window.location.search).campaignId;
    return cid ? { campaign_id: cid } : null;
  });
  const [selectedAd, setSelectedAd] = useState<PlayableAdSummary | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sub = viewTab === 'campaigns' ? undefined : viewTab;
    syncBrowserUrl(buildPathForModule('meta-ads', sub), {
      replace: window.location.pathname.includes('/meta-video-ads'),
      title: `LeadPulse · Meta Video Ads (${viewTab})`,
      query: {
        campaign: selectedCampaign?.campaign_id || null,
        video: selectedAd?.ad_id || null,
      },
    });
  }, [viewTab, selectedCampaign, selectedAd]);

  const effectiveSearch = searchTerm || globalSearch || '';

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(effectiveSearch), 220);
    return () => clearTimeout(t);
  }, [effectiveSearch]);

  useEffect(() => {
    setRawPage(1);
  }, [debouncedSearch, dateRange, customDateRange]);

  const loadMeta = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const { startDate, endDate } = resolveActiveDateRange(dateRange, customDateRange);
      const [rawRes, aRes] = await Promise.all([
        themeLabApi.getRawMetaInsights({
          search: debouncedSearch || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          page: rawPage,
          limit: rawPageSize,
        }),
        themeLabApi.getJourneyAnalytics({
          excludeTests: true,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
      ]);
      setRawRows(Array.isArray(rawRes?.data) ? rawRes.data : []);
      setRawTotalRows(Number(rawRes?.pagination?.total ?? rawRes?.summary?.total_rows ?? 0));
      setRawTotalPages(Math.max(1, Number(rawRes?.pagination?.totalPages || 1)));
      setAnalytics(aRes || null);
    } catch {
      setHasError(true);
      setRawRows([]);
      setRawTotalRows(0);
      setRawTotalPages(1);
      setAnalytics(null);
    } finally {
      setIsLoading(false);
    }
  }, [debouncedSearch, dateRange, customDateRange, rawPage, rawPageSize]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta]);

  const campaigns = useMemo(() => {
    const q = effectiveSearch.toLowerCase().trim();
    let list: any[] = Array.isArray(analytics?.campaigns) ? analytics.campaigns : [];
    if (tierFilter === 'WINNERS') {
      list = list.filter((c) => Number(c.roas || 0) >= 1.0);
    } else if (tierFilter === 'WATCH') {
      list = list.filter((c) => Number(c.roas || 0) >= 0.7 && Number(c.roas || 0) < 1.0);
    } else if (tierFilter === 'BLEEDERS') {
      list = list.filter((c) => Number(c.spend || 0) > 0 && Number(c.roas || 0) < 0.7);
    }
    if (!q) return list;
    return list.filter(
      (c) =>
        (c.campaign_name || '').toLowerCase().includes(q) ||
        (c.campaign_id || '').toLowerCase().includes(q),
    );
  }, [analytics, effectiveSearch, tierFilter]);

  const topAds = useMemo(() => {
    const q = effectiveSearch.toLowerCase().trim();
    let list: any[] = Array.isArray(analytics?.topAds) ? analytics.topAds : [];
    if (tierFilter === 'WINNERS') {
      list = list.filter((a) => Number(a.roas || 0) >= 1.0);
    } else if (tierFilter === 'WATCH') {
      list = list.filter((a) => Number(a.roas || 0) >= 0.7 && Number(a.roas || 0) < 1.0);
    } else if (tierFilter === 'BLEEDERS') {
      list = list.filter((a) => Number(a.spend || 0) > 0 && Number(a.roas || 0) < 0.7);
    }
    if (!q) return list;
    return list.filter(
      (a) =>
        (a.ad_name || '').toLowerCase().includes(q) ||
        (a.campaign_name || '').toLowerCase().includes(q) ||
        (a.ad_id || '').toLowerCase().includes(q),
    );
  }, [analytics, effectiveSearch, tierFilter]);

  const kpis = analytics?.kpis || {};
  const dailySeries: any[] = Array.isArray(analytics?.dailySeries) ? analytics.dailySeries : [];
  const placements: any[] = Array.isArray(analytics?.placements) ? analytics.placements : [];

  const totalSpend = Number(kpis.metaSpendInr || 0);
  const totalImp = Number(kpis.metaImpressions || 0);
  const totalClicks = Number(kpis.metaClicks || 0);
  const attributedRev = Number(kpis.attributedRevenueInr || 0);
  const directRoas = totalSpend > 0 ? attributedRev / totalSpend : Number(kpis.directMetaRoas || 0);
  const ctr = totalImp > 0 ? ((totalClicks / totalImp) * 100).toFixed(2) : '0.00';
  const cpc = totalClicks > 0 ? (totalSpend / totalClicks).toFixed(2) : '0.00';
  const cpm = totalImp > 0 ? Math.round((totalSpend / totalImp) * 1000) : 0;

  // Derived verified Meta Buyers from campaign sum
  const allCampaigns: any[] = Array.isArray(analytics?.campaigns) ? analytics.campaigns : [];
  const metaPaidBuyers = allCampaigns.reduce((acc, c) => acc + Number(c.captured || 0), 0);
  const metaFailedLeads = allCampaigns.reduce((acc, c) => acc + Number(c.failed_only || 0), 0);
  const metaCpa = metaPaidBuyers > 0 && totalSpend > 0 ? Math.round(totalSpend / metaPaidBuyers) : 0;

  const spendBars = useMemo(
    () => buildWeeklyDetails(dailySeries, 'spend', (s) => `₹${Math.round(s).toLocaleString('en-IN')}`),
    [dailySeries],
  );
  const revBars = useMemo(
    () =>
      buildWeeklyDetails(
        dailySeries,
        'attributed_revenue',
        (s) => `₹${Math.round(s).toLocaleString('en-IN')}`,
      ),
    [dailySeries],
  );
  const clickBars = useMemo(
    () => buildWeeklyDetails(dailySeries, 'clicks', (s) => `${Math.round(s).toLocaleString('en-IN')} Clicks`),
    [dailySeries],
  );
  const buyerBars = useMemo(
    () => buildWeeklyDetails(dailySeries, 'meta_buyers', (s) => `${Math.round(s)} Buyers`),
    [dailySeries],
  );

  const handleExport = async () => {
    if (viewTab === 'campaigns') {
      exportToXLSX(campaigns, 'Meta_Campaigns_ROAS_Performance');
    } else if (viewTab === 'ads') {
      exportToXLSX(topAds, 'Meta_Ads_Creative_Leaderboard');
    } else {
      const { startDate, endDate } = resolveActiveDateRange(dateRange, customDateRange);
      const fullRes = await themeLabApi.getRawMetaInsights({
        search: debouncedSearch || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page: 1,
        limit: 10000,
      });
      const source: any[] = Array.isArray(fullRes?.data) ? fullRes.data : rawRows;
      exportToXLSX(
        source.map((r) => ({
          Date: r.date_start ? String(r.date_start).slice(0, 10) : '',
          Campaign: r.campaign_name,
          'Campaign ID': r.campaign_id,
          'Ad Set': r.adset_name,
          'Ad Set ID': r.adset_id,
          Ad: r.ad_name,
          'Ad ID': r.ad_id,
          'Spend (INR)': Number(r.spend || 0),
          Impressions: Number(r.impressions || 0),
          Clicks: Number(r.clicks || 0),
          CTR: Number(r.ctr || 0),
          CPC: Number(r.cpc || 0),
        })),
        'Meta_Raw_Daily_Insights',
      );
    }
  };

  const handleSelectTier = (tier: 'ALL' | 'WINNERS' | 'WATCH' | 'BLEEDERS') => {
    setTierFilter(tier);
    setViewTab('campaigns');
  };

  return (
    <div className="space-y-6">
      {/* Row 1: Signature 4 Meta Executive KPI Cards with MiniBarChart */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* KPI 1: Meta Ad Spend */}
        <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 px-4 py-5 xl:px-5 flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#334155]">
              <IndianRupee className="w-3.5 h-3.5 text-[#7c3aed]" />
              <span>Total Meta Ad Spend</span>
            </div>
            <div className="mt-2 text-[26px] xl:text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#1e1b4b] whitespace-nowrap">
              <AnimatedNumber prefix="₹" value={Math.round(totalSpend)} isLoading={isLoading} hasError={hasError} pendingMaxHint={210000} />
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] text-[11px] font-semibold whitespace-nowrap">
              <span>{allCampaigns.length} Campaigns · {rawTotalRows.toLocaleString('en-IN')} Rows</span>
            </div>
          </div>
          <MiniBarChart variant="purple" details={spendBars} />
        </div>

        {/* KPI 2: Direct Meta Revenue & ROAS */}
        <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 px-4 py-5 xl:px-5 flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#334155]">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              <span>Meta Attributed Rev</span>
            </div>
            <div className="mt-2 text-[26px] xl:text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#1e1b4b] whitespace-nowrap">
              <AnimatedNumber prefix="₹" value={Math.round(attributedRev)} isLoading={isLoading} hasError={hasError} pendingMaxHint={240000} />
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold tabular-nums whitespace-nowrap">
              <span>{directRoas.toFixed(2)}x Direct · {kpis.blendedRoas || 0}x Store</span>
            </div>
          </div>
          <MiniBarChart variant="green" details={revBars} />
        </div>

        {/* KPI 3: Clicks, CTR & CPC */}
        <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 px-4 py-5 xl:px-5 flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#334155]">
              <MousePointerClick className="w-3.5 h-3.5 text-amber-600" />
              <span>Meta Clicks &amp; Efficiency</span>
            </div>
            <div className="mt-2 text-[26px] xl:text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#1e1b4b] whitespace-nowrap">
              <AnimatedNumber value={totalClicks} isLoading={isLoading} hasError={hasError} pendingMaxHint={18000} />
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-semibold tabular-nums whitespace-nowrap">
              <span>{ctr}% CTR · ₹{cpc} CPC · ₹{cpm} CPM</span>
            </div>
          </div>
          <MiniBarChart variant="orange" details={clickBars} />
        </div>

        {/* KPI 4: Verified Meta Buyers & CPA */}
        <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 px-4 py-5 xl:px-5 flex items-end justify-between gap-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#334155]">
              <Users className="w-3.5 h-3.5 text-rose-600" />
              <span>Meta Paid Buyers &amp; CPA</span>
            </div>
            <div className="mt-2 text-[26px] xl:text-[28px] leading-tight font-bold tracking-tight tabular-nums text-[#1e1b4b] whitespace-nowrap">
              <AnimatedNumber value={metaPaidBuyers} isLoading={isLoading} hasError={hasError} pendingMaxHint={150} /> <span className="text-base font-semibold text-[#334155]">Paid</span>
            </div>
            <div className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-semibold tabular-nums whitespace-nowrap">
              <span>₹{metaCpa.toLocaleString('en-IN')} CPA · {metaFailedLeads} Failed</span>
            </div>
          </div>
          <MiniBarChart variant="rose" details={buyerBars} />
        </div>
      </div>

      {/* Row 2: Daily Meta Trend (8 cols) + Full Meta Ad Funnel (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-8">
          <MetaPerformanceTrendCard dailySeries={dailySeries} />
        </div>
        <div className="lg:col-span-4">
          <MetaAdFunnelCard
            spend={totalSpend}
            impressions={totalImp}
            clicks={totalClicks}
            linkClicks={Number(kpis.metaInlineLinkClicks || 0)}
            landingPageViews={Number(kpis.metaLandingPageViews || 0)}
            addToCarts={Number(kpis.metaAddToCarts || 0)}
            pixelPurchases={Number(kpis.metaPixelPurchases || 0)}
            verifiedBuyers={metaPaidBuyers}
          />
        </div>
      </div>

      {/* Row 3: Placement Intelligence + Video Hook Retention & ROAS Tiers */}
      <MetaPlacementVideoGrid
        placements={placements}
        campaigns={allCampaigns}
        videoPlays={Number(kpis.metaVideoPlays || 0)}
        videoP25={Number(kpis.metaVideoP25 || 0)}
        videoP50={Number(kpis.metaVideoP50 || 0)}
        videoP75={Number(kpis.metaVideoP75 || 0)}
        videoP100={Number(kpis.metaVideoP100 || 0)}
        videoThruplays={Number(kpis.metaVideoThruplays || 0)}
        onSelectCampaignTier={handleSelectTier}
      />

      {/* Row 4: Interactive Campaign ROAS, Creative Leaderboard & Raw Insights Explorer */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card overflow-hidden">
        {/* Controls Header */}
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setViewTab('campaigns')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                viewTab === 'campaigns'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'bg-[#f8fafc] text-[#334155] border border-[#e2e8f0] hover:text-[#1e1b4b]'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Campaign ROAS ({campaigns.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setViewTab('ads')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                viewTab === 'ads'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'bg-[#f8fafc] text-[#334155] border border-[#e2e8f0] hover:text-[#1e1b4b]'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Top Video Creatives ({topAds.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setViewTab('daily')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                viewTab === 'daily'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'bg-[#f8fafc] text-[#334155] border border-[#e2e8f0] hover:text-[#1e1b4b]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Raw Daily Insights ({rawTotalRows.toLocaleString('en-IN')})</span>
            </button>

            {viewTab !== 'daily' && (
              <div className="flex items-center gap-1 pl-2 border-l border-slate-200">
                {(
                  [
                    { id: 'ALL', label: 'All Tiers' },
                    { id: 'WINNERS', label: '≥1.0x Winners' },
                    { id: 'WATCH', label: '0.7–0.99x' },
                    { id: 'BLEEDERS', label: '<0.7x' },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setTierFilter(chip.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all ${
                      tierFilter === chip.id
                        ? 'bg-[#1e1b4b] text-white'
                        : 'bg-[#f8fafc] text-[#334155] border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#334155] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search campaign, adset, ad..."
                className="pl-8 pr-3 py-1.5 w-56 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs font-medium text-[#0f172a] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/30"
              />
            </div>

            <button
              type="button"
              onClick={loadMeta}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-[#cbd5e1] text-xs font-semibold text-[#1e1b4b] hover:bg-slate-100"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1e1b4b] text-white text-xs font-semibold hover:bg-[#312e81]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Meta Excel (.xlsx)</span>
            </button>
          </div>
        </div>

        {/* Table Body */}
        <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
          {viewTab === 'campaigns' && (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-[#e2e8f0] z-10">
                <tr>
                  <th className="py-3 px-4">Campaign Name &amp; ID</th>
                  <th className="py-3 px-4 text-right">Spend</th>
                  <th className="py-3 px-4 text-right">Impressions</th>
                  <th className="py-3 px-4 text-right">Clicks (CTR)</th>
                  <th className="py-3 px-4 text-right">CPC</th>
                  <th className="py-3 px-4 text-right">Paid / Failed</th>
                  <th className="py-3 px-4 text-right">Attributed Rev</th>
                  <th className="py-3 px-4 text-right">ROAS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {campaigns.map((c) => {
                  const rVal = Number(c.roas || 0);
                  return (
                    <tr
                      key={c.campaign_id}
                      onClick={() => setSelectedCampaign({ campaign_id: c.campaign_id, campaign_name: c.campaign_name })}
                      className="hover:bg-[#f5f3ff]/60 cursor-pointer transition-colors"
                      title="Click to inspect full campaign overview"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#1e1b4b] hover:text-[#6d28d9]">{c.campaign_name}</div>
                        <div className="text-[10.5px] font-mono text-[#475569]">{c.campaign_id}</div>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-[#0f172a]">
                        ₹{Math.round(c.spend).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#334155]">
                        {Number(c.impressions || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#334155]">
                        {Number(c.clicks || 0).toLocaleString('en-IN')} ({c.ctr}%)
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#334155]">₹{c.cpc}</td>
                      <td className="py-3 px-4 text-right tabular-nums font-semibold">
                        <span className="text-emerald-700">{c.captured}</span>
                        <span className="text-[#475569]"> / </span>
                        <span className="text-rose-600">{c.failed_only}</span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-emerald-700">
                        ₹{Math.round(c.revenue).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-bold ${getRoasStyle(rVal)}`}
                        >
                          {rVal.toFixed(2)}x
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {viewTab === 'ads' && (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-[#e2e8f0] z-10">
                <tr>
                  <th className="py-3 px-4">Ad Creative &amp; Campaign</th>
                  <th className="py-3 px-4 text-right">Spend</th>
                  <th className="py-3 px-4 text-right">Video Plays / ThruPlay</th>
                  <th className="py-3 px-4 text-right">Clicks (CTR)</th>
                  <th className="py-3 px-4 text-right">Buyers</th>
                  <th className="py-3 px-4 text-right">Attributed Rev</th>
                  <th className="py-3 px-4 text-right">ROAS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9]">
                {topAds.map((a) => {
                  const rVal = Number(a.roas || 0);
                  return (
                    <tr
                      key={a.ad_id}
                      onClick={() => setSelectedAd(a)}
                      className="hover:bg-[#f5f3ff]/60 cursor-pointer transition-colors group"
                      title="Click to play video creative"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <MetaCreativeThumb
                            adId={a.ad_id}
                            src={a.thumbnail_url}
                            className="w-11 h-11 rounded-lg"
                            showPlayBadge
                          />
                          <div className="min-w-0">
                            <div className="font-semibold text-[#1e1b4b] truncate max-w-[320px]">
                              {a.ad_name}
                            </div>
                            <div className="text-[11px] text-[#475569] truncate max-w-[320px]">
                              {a.campaign_name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-[#0f172a]">
                        ₹{Math.round(a.spend).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#334155]">
                        {Number(a.video_plays || 0).toLocaleString('en-IN')} /{' '}
                        <span className="font-semibold text-[#6d28d9]">
                          {Number(a.thruplays || 0).toLocaleString('en-IN')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-[#334155]">
                        {a.clicks} ({a.ctr}%)
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-emerald-700">
                        {a.captured}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums font-bold text-emerald-700">
                        ₹{Math.round(a.revenue).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-bold ${getRoasStyle(rVal)}`}
                        >
                          {rVal.toFixed(2)}x
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          {viewTab === 'daily' && (
            <div className="relative">
              <TableLoadingOverlay
                isLoading={isLoading}
                hasRows={rawRows.length > 0}
                page={rawPage}
                totalPages={rawTotalPages}
                label={`Fetching ${rawPageSize} Meta insight rows from database...`}
              />
              <table className={`w-full text-left text-xs transition-all duration-200 ${isLoading && rawRows.length > 0 ? 'blur-[2.5px] opacity-55 pointer-events-none select-none' : ''}`}>
                <thead className="sticky top-0 bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-[#e2e8f0] z-10">
                  <tr>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Campaign</th>
                    <th className="py-3 px-4">Ad Set</th>
                    <th className="py-3 px-4">Ad Name</th>
                    <th className="py-3 px-4 text-right">Spend</th>
                    <th className="py-3 px-4 text-right">Impressions</th>
                    <th className="py-3 px-4 text-right">Clicks</th>
                    <th className="py-3 px-4 text-right">CTR / CPC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {rawRows.map((r) => (
                    <tr key={r.id} className="hover:bg-[#f5f3ff]/40 transition-colors">
                      <td className="py-2.5 px-4 whitespace-nowrap tabular-nums font-semibold text-[#1e1b4b]">
                        {r.date_start ? String(r.date_start).slice(0, 10) : ''}
                      </td>
                      <td className="py-2.5 px-4 max-w-[220px] truncate font-medium text-[#0f172a]" title={r.campaign_name}>
                        {r.campaign_name}
                      </td>
                      <td className="py-2.5 px-4 max-w-[180px] truncate text-[#475569]" title={r.adset_name}>
                        {r.adset_name}
                      </td>
                      <td className="py-2.5 px-4 max-w-[220px] truncate font-semibold text-[#6d28d9]" title={r.ad_name}>
                        {r.ad_name}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-bold text-[#0f172a]">
                        ₹{Number(r.spend || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#334155]">
                        {Number(r.impressions || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#334155]">{r.clicks || 0}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#334155]">
                        {Number(r.ctr || 0).toFixed(2)}% · ₹{Number(r.cpc || 0).toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ServerPaginationFooter
                page={rawPage}
                totalPages={rawTotalPages}
                total={rawTotalRows}
                pageSize={rawPageSize}
                noun="Meta daily rows"
                isLoading={isLoading}
                onPageChange={setRawPage}
              />
            </div>
          )}
        </div>
      </div>

      <CampaignOverviewModal
        campaignId={selectedCampaign?.campaign_id || null}
        campaignName={selectedCampaign?.campaign_name}
        startDate={resolveActiveDateRange(dateRange, customDateRange).startDate}
        endDate={resolveActiveDateRange(dateRange, customDateRange).endDate}
        onClose={() => setSelectedCampaign(null)}
        onPlayAd={(ad) => setSelectedAd(ad)}
      />
      <MetaVideoPlayerModal ad={selectedAd} onClose={() => setSelectedAd(null)} />
    </div>
  );
};
