'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import * as echarts from 'echarts';
import { useApp, resolveActiveDateRange } from '../../../context/AppContext';
import { themeLabApi } from '../../../lib/api';
import { buildPathForModule, parseRouteUrl, syncBrowserUrl } from '../../../lib/routeSync';
import { exportToXLSX } from '../../../utils/exportUtils';
import { EChartBox } from '../../charts/EChartBox';
import { AnimatedNumber } from '../../ui/AnimatedNumber';
import { StrategySimulatorCard } from './StrategySimulatorCard';
import { AudienceCohortDeepGrid } from './AudienceCohortDeepGrid';
import { TimingStrategyGrid } from './TimingStrategyGrid';
import { AnalyticsDeepDiveView, AnalyticsDeepDiveTopic } from './AnalyticsDeepDiveView';
import { MetaCreativeThumb } from '../../ui/MetaCreativeThumb';
import { MetaVideoPlayerModal, PlayableAdSummary } from '../../modals/MetaVideoPlayerModal';
import {
  TrendingUp,
  Target,
  AlertTriangle,
  RefreshCw,
  Download,
  ArrowUpRight,
  Layers,
  Globe,
  Clock,
  Languages,
  Video,
  IndianRupee,
  Wallet,
  Sparkles,
} from 'lucide-react';

function renderAreaSparkline(
  series: any[],
  accessor: (d: any) => number,
  strokeHex: string,
  gradId: string,
) {
  const pts = (series || []).slice(-18).map((d) => Math.max(0, accessor(d)));
  if (pts.length < 2) return null;
  const minV = Math.min(...pts);
  const maxV = Math.max(minV + 1, ...pts);
  const W = 82;
  const H = 34;
  const coords = pts.map((v, i) => {
    const x = (i / (pts.length - 1)) * W;
    const y = 4 + (H - 8) - ((v - minV) / (maxV - minV)) * (H - 8);
    return { x, y };
  });
  let d = `M ${coords[0].x.toFixed(1)},${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const mx = ((p1.x + p2.x) / 2).toFixed(1);
    d += ` C ${mx},${p1.y.toFixed(1)} ${mx},${p2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  const area = `${d} L ${W},${H} L 0,${H} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-[82px] h-[34px] shrink-0 overflow-visible">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={strokeHex} stopOpacity="0.28" />
          <stop offset="100%" stopColor={strokeHex} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <g key={`${gradId}-${pts.length}-${Math.round(maxV)}`} className="animate-sparkline-reveal-x">
        <path d={area} fill={`url(#${gradId})`} />
        <path d={d} fill="none" stroke={strokeHex} strokeWidth="2" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(15, 23, 42, 0.95)',
  borderColor: 'rgba(148, 163, 184, 0.2)',
  borderWidth: 1,
  padding: [10, 14],
  textStyle: {
    color: '#f8fafc',
    fontFamily: 'var(--font-inter), sans-serif',
    fontSize: 12,
  },
};

const DEEP_DIVE_SLUGS: Record<AnalyticsDeepDiveTopic, string> = {
  CAMPAIGNS_DEEP: 'campaigns-lab',
  VIDEO_CREATIVES_DEEP: 'video-creatives-lab',
  REVENUE_SPEND_DEEP: 'daily-pnl',
  FUNNEL_PERSONAS_DEEP: 'funnel-personas',
  DAYPARTING_TIMING_DEEP: 'dayparting',
  FAILURES_METHODS_DEEP: 'declines-methods',
  SIMULATOR_DEEP: 'what-if-strategy',
};

const SLUG_TO_DEEP_DIVE: Record<string, AnalyticsDeepDiveTopic> = Object.entries(DEEP_DIVE_SLUGS).reduce(
  (acc, [k, v]) => {
    acc[v] = k as AnalyticsDeepDiveTopic;
    return acc;
  },
  {} as Record<string, AnalyticsDeepDiveTopic>
);

export const AnalyticsSuiteView: React.FC = () => {
  const { dateRange, customDateRange } = useApp();
  const [excludeTests, setExcludeTests] = useState(true);
  const [data, setData] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [activeTab, setActiveTab] = useState<'ALL' | 'SIMULATOR' | 'META' | 'FUNNEL' | 'PAYMENTS'>(() => {
    if (typeof window === 'undefined') return 'ALL';
    const seg = (parseRouteUrl(window.location.pathname).subSegment || '').toUpperCase();
    return seg === 'SIMULATOR' || seg === 'META' || seg === 'FUNNEL' || seg === 'PAYMENTS' ? (seg as any) : 'ALL';
  });

  const [matrixMode, setMatrixMode] = useState<'campaigns' | 'adsets'>('campaigns');
  const [deepDiveTopic, setDeepDiveTopic] = useState<AnalyticsDeepDiveTopic | null>(() => {
    if (typeof window === 'undefined') return null;
    const seg = (parseRouteUrl(window.location.pathname).subSegment || '').toLowerCase();
    return SLUG_TO_DEEP_DIVE[seg] || null;
  });
  const [selectedAd, setSelectedAd] = useState<PlayableAdSummary | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const parsed = parseRouteUrl(window.location.pathname, window.location.search);
      if (parsed.module !== 'analytics') return;
      const seg = (parsed.subSegment || '').toLowerCase();
      if (SLUG_TO_DEEP_DIVE[seg]) {
        setDeepDiveTopic(SLUG_TO_DEEP_DIVE[seg]);
      } else {
        setDeepDiveTopic(null);
        const upper = seg.toUpperCase();
        setActiveTab(
          upper === 'SIMULATOR' || upper === 'META' || upper === 'FUNNEL' || upper === 'PAYMENTS'
            ? (upper as any)
            : 'ALL'
        );
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sub = deepDiveTopic
      ? DEEP_DIVE_SLUGS[deepDiveTopic]
      : activeTab === 'ALL'
        ? undefined
        : activeTab.toLowerCase();
    const target = buildPathForModule('analytics', sub);
    const isSamePath = window.location.pathname.replace(/\/+$/, '') === target;
    syncBrowserUrl(target, {
      replace: isSamePath,
      title: `LeadPulse · Analytics${sub ? ` (${sub})` : ''}`,
      query: { video: selectedAd?.ad_id || null },
    });
  }, [activeTab, deepDiveTopic, selectedAd]);

  const fetchAnalytics = useCallback(async () => {
    setIsLoading(true);
    setHasError(false);
    try {
      const { startDate, endDate } = resolveActiveDateRange(dateRange, customDateRange);
      const res = await themeLabApi.getJourneyAnalytics({
        excludeTests,
        startDate,
        endDate,
      });
      setData(res);
    } catch {
      setHasError(true);
      setData(null);
    } finally {
      setIsLoading(false);
    }
  }, [excludeTests, dateRange, customDateRange]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const kpis = data?.kpis || {};
  const dailySeries: any[] = Array.isArray(data?.dailySeries) ? data.dailySeries : [];
  const campaigns: any[] = Array.isArray(data?.campaigns) ? data.campaigns : [];
  const adsets: any[] = Array.isArray(data?.adsets) ? data.adsets : [];
  const topAds: any[] = Array.isArray(data?.topAds) ? data.topAds : [];
  const funnels: any[] = Array.isArray(data?.funnels) ? data.funnels : [];
  const languages: any[] = Array.isArray(data?.languages) ? data.languages : [];
  const propertyTypes: any[] = Array.isArray(data?.propertyTypes) ? data.propertyTypes : [];
  const directions: any[] = Array.isArray(data?.directions) ? data.directions : [];
  const methods: any[] = Array.isArray(data?.methods) ? data.methods : [];
  const failureReasons: any[] = Array.isArray(data?.failureReasons) ? data.failureReasons : [];
  const hourlyTrend: any[] = Array.isArray(data?.hourlyTrend) ? data.hourlyTrend : [];
  const dowSummary: any[] = Array.isArray(data?.dowSummary) ? data.dowSummary : [];
  const attributionMix: any[] = Array.isArray(data?.attributionMix) ? data.attributionMix : [];
  const audienceCohorts: any[] = Array.isArray(data?.audienceCohorts) ? data.audienceCohorts : [];

  const handleExportAnalytics = () => {
    const rows = campaigns.map((c) => ({
      'Campaign Name': c.campaign_name,
      'Campaign ID': c.campaign_id,
      'Meta Spend (INR)': c.spend,
      Impressions: c.impressions,
      Clicks: c.clicks,
      'CTR (%)': c.ctr,
      'CPC (INR)': c.cpc,
      Journeys: c.journeys,
      'Captured Orders': c.captured,
      'Failed Only': c.failed_only,
      Upgraded: c.upgraded,
      'Attributed Revenue (INR)': c.revenue,
      'ROAS (x)': c.roas,
      'CPA (INR)': c.cpa,
    }));
    exportToXLSX(rows, `LeadPulse_Strategy_Analytics_${new Date().toISOString().slice(0, 10)}`);
  };

  // 1. Monotone Daily Revenue vs Spend (NO looping spline overshoot below zero)
  const dailyComboOption: echarts.EChartsOption = useMemo(() => {
    const dates = dailySeries.map((d) => String(d.date).slice(5));
    const rev = dailySeries.map((d) => Math.round(Number(d.revenue || 0)));
    const spend = dailySeries.map((d) => Math.round(Number(d.spend || 0)));
    const profit = dailySeries.map((d) => Math.round(Number(d.net_profit || 0)));

    return {
      animationDuration: 3000,
      tooltip: {
        ...TOOLTIP_STYLE,
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: '#cbd5e1', type: 'dashed' } },
      },
      legend: {
        top: 0,
        right: 0,
        itemWidth: 10,
        itemHeight: 10,
        icon: 'circle',
        textStyle: { color: '#64748b', fontSize: 11, fontWeight: 500 },
      },
      grid: { top: 38, left: 52, right: 16, bottom: 26 },
      xAxis: {
        type: 'category',
        boundaryGap: true,
        data: dates,
        axisLine: { lineStyle: { color: '#e2e8f0' } },
        axisTick: { show: false },
        axisLabel: { color: '#64748b', fontSize: 10.5 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          fontSize: 10.5,
          formatter: (v: number) => (v >= 1000 || v <= -1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`),
        },
      },
      series: [
        {
          name: 'Net Profit / Loss',
          type: 'bar',
          barMaxWidth: 12,
          data: profit.map((val) => ({
            value: val,
            itemStyle: {
              borderRadius: val >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4],
              color: val >= 0 ? 'rgba(16, 185, 129, 0.32)' : 'rgba(244, 63, 94, 0.28)',
            },
          })),
        },
        {
          name: 'Captured Revenue',
          type: 'line',
          smooth: 0.15,
          smoothMonotone: 'x',
          showSymbol: false,
          symbol: 'circle',
          symbolSize: 6,
          lineStyle: { width: 2.5, color: '#6d28d9' },
          itemStyle: { color: '#6d28d9', borderColor: '#fff', borderWidth: 2 },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(109, 40, 217, 0.18)' },
              { offset: 1, color: 'rgba(109, 40, 217, 0.01)' },
            ]),
          },
          data: rev,
        },
        {
          name: 'Meta Ad Spend',
          type: 'line',
          smooth: 0.15,
          smoothMonotone: 'x',
          showSymbol: false,
          lineStyle: { width: 2, type: 'dashed', color: '#2563eb' },
          itemStyle: { color: '#2563eb' },
          data: spend,
        },
      ],
    };
  }, [dailySeries]);

  // 2. Campaign Spend vs Revenue Quadrant Scatter Plot
  const scatterOption: echarts.EChartsOption = useMemo(() => {
    const activeCamps = campaigns.filter((c) => Number(c.spend) > 0);
    const maxAxis = Math.max(
      10000,
      ...activeCamps.map((c) => Math.max(Number(c.spend || 0), Number(c.revenue || 0))),
    );

    return {
      tooltip: {
        ...TOOLTIP_STYLE,
        trigger: 'item',
        formatter: (p: any) => {
          const d = p.data.raw;
          return `<div style="font-weight:600;margin-bottom:4px">${d.campaign_name}</div>
            Spend: <b>₹${Math.round(d.spend).toLocaleString('en-IN')}</b><br/>
            Revenue: <b>₹${Math.round(d.revenue).toLocaleString('en-IN')}</b><br/>
            ROAS: <b>${d.roas}x</b> · Buyers: <b>${d.captured}</b>`;
        },
      },
      grid: { top: 24, left: 56, right: 20, bottom: 38 },
      xAxis: {
        name: 'Ad Spend (₹)',
        nameLocation: 'middle',
        nameGap: 24,
        nameTextStyle: { color: '#64748b', fontSize: 11, fontWeight: 500 },
        type: 'value',
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          fontSize: 10.5,
          formatter: (v: number) => `₹${Math.round(v / 1000)}k`,
        },
      },
      yAxis: {
        name: 'Revenue (₹)',
        nameTextStyle: { color: '#64748b', fontSize: 11, fontWeight: 500 },
        type: 'value',
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          fontSize: 10.5,
          formatter: (v: number) => `₹${Math.round(v / 1000)}k`,
        },
      },
      series: [
        {
          type: 'scatter',
          data: activeCamps.map((c) => {
            const color =
              c.roas >= 1.5
                ? '#10b981'
                : c.roas >= 1.0
                ? '#3b82f6'
                : '#f43f5e';
            return {
              value: [Math.round(c.spend), Math.round(c.revenue)],
              raw: c,
              symbolSize: Math.max(12, Math.min(38, Math.sqrt(Number(c.captured || 1)) * 8)),
              itemStyle: {
                color,
                opacity: 0.88,
                borderColor: '#fff',
                borderWidth: 1.5,
                shadowBlur: 10,
                shadowColor: 'rgba(15, 23, 42, 0.14)',
              },
            };
          }),
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#94a3b8', type: 'dashed', width: 1.2 },
            label: { formatter: '1.0x Breakeven', color: '#64748b', fontSize: 10 },
            data: [
              [
                { coord: [0, 0] },
                { coord: [maxAxis, maxAxis] },
              ],
            ],
          },
        },
      ],
    };
  }, [campaigns]);

  // 3. Dimensional Column Chart for Top 8 Campaigns
  const campaignBarsOption: echarts.EChartsOption = useMemo(() => {
    const top8 = campaigns.slice(0, 8);
    const names = top8.map((c) =>
      c.campaign_name.length > 20 ? `${c.campaign_name.slice(0, 18)}…` : c.campaign_name,
    );

    return {
      tooltip: {
        ...TOOLTIP_STYLE,
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
      },
      legend: {
        top: 0,
        right: 0,
        itemWidth: 10,
        itemHeight: 10,
        icon: 'circle',
        textStyle: { color: '#64748b', fontSize: 11, fontWeight: 500 },
      },
      grid: { top: 36, left: 52, right: 16, bottom: 52 },
      xAxis: {
        type: 'category',
        data: names,
        axisLabel: { color: '#475569', fontSize: 10, rotate: 18 },
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
        axisLabel: {
          color: '#64748b',
          fontSize: 10.5,
          formatter: (v: number) => `₹${Math.round(v / 1000)}k`,
        },
      },
      series: [
        {
          name: 'Meta Spend',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: {
            borderRadius: [5, 5, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#3b82f6' },
              { offset: 1, color: '#1d4ed8' },
            ]),
          },
          data: top8.map((c) => Math.round(c.spend || 0)),
        },
        {
          name: 'Attributed Revenue',
          type: 'bar',
          barMaxWidth: 16,
          itemStyle: {
            borderRadius: [5, 5, 0, 0],
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: '#8b5cf6' },
              { offset: 1, color: '#6d28d9' },
            ]),
          },
          data: top8.map((c) => Math.round(c.revenue || 0)),
        },
      ],
    };
  }, [campaigns]);

  // 4. Clean Ring Donut — Payment Methods
  const methodDonutOption: echarts.EChartsOption = useMemo(() => {
    const palette = ['#6d28d9', '#2563eb', '#10b981', '#f59e0b'];
    return {
      tooltip: {
        ...TOOLTIP_STYLE,
        trigger: 'item',
        formatter: (p: any) =>
          `<b>${String(p.name).toUpperCase()}</b><br/>Captured: <b>₹${Math.round(p.value).toLocaleString('en-IN')}</b> (${p.percent}%)<br/>Success Rate: <b>${p.data.sr}%</b>`,
      },
      series: [
        {
          name: 'Payment Method',
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '50%'],
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: {
            color: '#334155',
            fontSize: 11,
            fontWeight: 500,
            formatter: '{b} {d}%',
          },
          data: methods.map((m, i) => ({
            name: String(m.method || 'other').toUpperCase(),
            value: Math.max(100, Math.round(m.revenue || 0)),
            sr: m.attempts > 0 ? ((m.captured / m.attempts) * 100).toFixed(1) : '0.0',
            itemStyle: { color: palette[i % palette.length] },
          })),
        },
      ],
    };
  }, [methods]);

  // 5. Clean Ring Donut — Report Languages
  const languageDonutOption: echarts.EChartsOption = useMemo(() => {
    const palette = ['#6d28d9', '#3b82f6', '#059669', '#d97706', '#0ea5e9', '#64748b'];
    return {
      tooltip: {
        ...TOOLTIP_STYLE,
        trigger: 'item',
        formatter: (p: any) =>
          `<b>${p.name}</b><br/>Revenue: <b>₹${Math.round(p.value).toLocaleString('en-IN')}</b><br/>Paid Buyers: <b>${p.data.paid}</b> / ${p.data.total}`,
      },
      series: [
        {
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '50%'],
          itemStyle: {
            borderRadius: 6,
            borderColor: '#fff',
            borderWidth: 2,
          },
          label: {
            fontSize: 11,
            fontWeight: 500,
            color: '#334155',
            formatter: '{b} ({d}%)',
          },
          data: languages.slice(0, 6).map((l, i) => ({
            name: l.language,
            value: Math.max(1, Math.round(l.revenue || l.journeys)),
            paid: l.captured,
            total: l.journeys,
            itemStyle: { color: palette[i % palette.length] },
          })),
        },
      ],
    };
  }, [languages]);

  // 6. 24-Hour Checkout Volume + Revenue Trend
  const hourlyOption: echarts.EChartsOption = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`);
    const capArr = Array.from({ length: 24 }, (_, h) => Number(hourlyTrend.find((x) => Number(x.hour) === h)?.captured || 0));
    const failArr = Array.from({ length: 24 }, (_, h) => Number(hourlyTrend.find((x) => Number(x.hour) === h)?.failed || 0));
    const revArr = Array.from({ length: 24 }, (_, h) => Math.round(Number(hourlyTrend.find((x) => Number(x.hour) === h)?.revenue || 0)));

    return {
      tooltip: { ...TOOLTIP_STYLE, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: {
        top: 0,
        right: 0,
        itemWidth: 10,
        itemHeight: 10,
        icon: 'circle',
        textStyle: { color: '#64748b', fontSize: 11, fontWeight: 500 },
      },
      grid: { top: 36, left: 42, right: 54, bottom: 26 },
      xAxis: {
        type: 'category',
        data: hours,
        axisLabel: { color: '#64748b', fontSize: 10, interval: 1 },
        axisTick: { show: false },
        axisLine: { lineStyle: { color: '#e2e8f0' } },
      },
      yAxis: [
        {
          type: 'value',
          splitLine: { lineStyle: { color: '#f1f5f9', type: 'dashed' } },
          axisLabel: { color: '#64748b', fontSize: 10 },
        },
        {
          type: 'value',
          splitLine: { show: false },
          axisLabel: {
            color: '#64748b',
            fontSize: 10,
            formatter: (v: number) => `₹${Math.round(v / 1000)}k`,
          },
        },
      ],
      series: [
        {
          name: 'Captured',
          type: 'bar',
          stack: 'txns',
          barMaxWidth: 14,
          itemStyle: { color: '#10b981', borderRadius: [0, 0, 2, 2] },
          data: capArr,
        },
        {
          name: 'Failed',
          type: 'bar',
          stack: 'txns',
          barMaxWidth: 14,
          itemStyle: { color: '#fb7185', borderRadius: [3, 3, 0, 0] },
          data: failArr,
        },
        {
          name: 'Revenue',
          type: 'line',
          yAxisIndex: 1,
          smooth: 0.15,
          smoothMonotone: 'x',
          showSymbol: false,
          lineStyle: { width: 2.2, color: '#6d28d9' },
          itemStyle: { color: '#6d28d9' },
          data: revArr,
        },
      ],
    };
  }, [hourlyTrend]);

  const bestScaleCampaign = campaigns.find((c) => c.roas >= 1.5 && c.captured >= 3);
  const bestAdset = [...adsets]
    .filter((a) => Number(a.roas || 0) >= 1.1 && Number(a.captured || 0) >= 3)
    .sort((a, b) => Number(b.roas || 0) - Number(a.roas || 0))[0];
  const topBleederCampaign = [...campaigns]
    .filter((c) => c.spend >= 4000 && c.roas < 0.8)
    .sort((a, b) => b.spend - a.spend)[0];
  const bestAd = topAds.find((a) => a.captured >= 3);
  const bestCohort = [...audienceCohorts]
    .filter((c) => Number(c.captured || 0) >= 5)
    .sort((a, b) => {
      const rateA = a.captured > 0 ? a.upgraded / a.captured : 0;
      const rateB = b.captured > 0 ? b.upgraded / b.captured : 0;
      return rateB - rateA;
    })[0];
  const maxFailReason = Math.max(1, ...failureReasons.map((r) => Number(r.count || 0)));

  const totalJ = Math.max(1, Number(kpis.totalJourneys || 0));
  const funnelSteps = [
    {
      label: 'Checkouts Started',
      count: Number(kpis.totalJourneys || 0),
      pct: 100,
      color: 'bg-indigo-600',
      sub: 'Unique customers entering Razorpay',
    },
    {
      label: 'Final Paid Buyers',
      count: Number(kpis.capturedJourneys || 0),
      pct: Number(((Number(kpis.capturedJourneys || 0) / totalJ) * 100).toFixed(1)),
      color: 'bg-emerald-600',
      sub: `${kpis.conversionRate || 0}% overall conversion`,
    },
    {
      label: 'First-Attempt Direct Pay',
      count: Math.max(0, Number(kpis.capturedJourneys || 0) - Number(kpis.recoveredJourneys || 0)),
      pct: Number(
        (
          (Math.max(0, Number(kpis.capturedJourneys || 0) - Number(kpis.recoveredJourneys || 0)) /
            totalJ) *
          100
        ).toFixed(1),
      ),
      color: 'bg-sky-600',
      sub: 'Zero friction checkouts',
    },
    {
      label: 'Recovered After Failure',
      count: Number(kpis.recoveredJourneys || 0),
      pct: Number(((Number(kpis.recoveredJourneys || 0) / totalJ) * 100).toFixed(1)),
      color: 'bg-amber-500',
      sub: `+₹${Math.round(kpis.recoveredRevenueInr || 0).toLocaleString('en-IN')} rescued`,
    },
    {
      label: 'Post-Purchase Upgrades',
      count: Number(kpis.upgradedJourneys || 0),
      pct: Number(((Number(kpis.upgradedJourneys || 0) / totalJ) * 100).toFixed(1)),
      color: 'bg-violet-600',
      sub: `+₹${Math.round(kpis.upgradeRevenueInr || 0).toLocaleString('en-IN')} expansion`,
    },
  ];

  if (deepDiveTopic) {
    return (
      <AnalyticsDeepDiveView
        topic={deepDiveTopic}
        data={data}
        onBack={() => setDeepDiveTopic(null)}
        onSwitchTopic={(t) => setDeepDiveTopic(t)}
      />
    );
  }

  const metaSpendVal = Number(kpis.metaSpendInr || 0);
  const metaImpVal = Number(kpis.metaImpressions || 0);
  const metaClickVal = Number(kpis.metaClicks || 0);
  const metaCtr = metaImpVal > 0 ? ((metaClickVal / metaImpVal) * 100).toFixed(2) : '0.00';
  const metaCpc = metaClickVal > 0 ? (metaSpendVal / metaClickVal).toFixed(2) : '0.00';
  const metaCpm = metaImpVal > 0 ? Math.round((metaSpendVal / metaImpVal) * 1000) : 0;
  const contributionMarginPct = kpis.grossRevenueInr > 0
    ? ((Number(kpis.netProfitAfterAdSpendInr || 0) / Number(kpis.grossRevenueInr || 1)) * 100).toFixed(1)
    : '0.0';
  const blendedRoas = Number(kpis.blendedRoas || 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Calm Analytics Control Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/70 px-4 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'ALL', label: 'All Analytics' },
            { id: 'META', label: 'Campaigns & Creatives' },
            { id: 'FUNNEL', label: 'Funnels & Personas' },
            { id: 'PAYMENTS', label: 'Dayparting & Declines' },
            { id: 'SIMULATOR', label: 'What-If Simulator' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className={`px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium transition-all ${
                activeTab === t.id
                  ? 'bg-[#6d28d9] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0f172a] hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setExcludeTests(!excludeTests)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
              excludeTests
                ? 'bg-emerald-50/80 text-emerald-700 border-emerald-200/80'
                : 'bg-slate-50 text-[#334155] border-slate-200'
            }`}
          >
            {excludeTests ? '₹1 Tests Excluded' : 'Including ₹1 Tests'}
          </button>

          <button
            type="button"
            onClick={fetchAnalytics}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-medium text-[#334155] hover:text-[#0f172a] hover:border-slate-300"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#6d28d9]' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportAnalytics}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0f172a] hover:bg-slate-800 text-white text-xs font-medium shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Excel</span>
          </button>
        </div>
      </div>

      {/* Executive Colorful & Balanced 4-Column KPI Strip with Smooth Sparklines */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* Card 1: Meta Ad Spend (Indigo Accent) */}
        <button
          type="button"
          onClick={() => setDeepDiveTopic('CAMPAIGNS_DEEP')}
          className="text-left bg-white rounded-2xl border border-indigo-100/90 border-t-[3px] border-t-[#4f46e5] p-5 shadow-theme-card hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-indigo-50 text-[#4f46e5] flex items-center justify-center">
                <Target className="w-3.5 h-3.5" />
              </span>
              Meta Ad Spend
            </span>
            <ArrowUpRight className="w-4 h-4 text-indigo-400 group-hover:text-[#4f46e5] transition-colors" />
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="text-[26px] xl:text-[28px] leading-none font-bold tabular-nums tracking-[-0.02em] text-[#3730a3] whitespace-nowrap">
              <AnimatedNumber prefix="₹" value={Math.round(metaSpendVal)} isLoading={isLoading} hasError={hasError} pendingMaxHint={210000} />
            </div>
            {renderAreaSparkline(dailySeries, (d) => Number(d.spend || 0), '#4f46e5', 'sparkSpend')}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11.5px] tabular-nums">
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#4338ca] font-semibold">
              {metaCtr}% CTR
            </span>
            <span className="text-[#475569] font-medium">₹{metaCpc} CPC · ₹{metaCpm} CPM</span>
          </div>
        </button>

        {/* Card 2: Gross Revenue (Emerald Accent) */}
        <button
          type="button"
          onClick={() => setDeepDiveTopic('REVENUE_SPEND_DEEP')}
          className="text-left bg-white rounded-2xl border border-emerald-100/90 border-t-[3px] border-t-[#10b981] p-5 shadow-theme-card hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <IndianRupee className="w-3.5 h-3.5" />
              </span>
              Gross Revenue
            </span>
            <ArrowUpRight className="w-4 h-4 text-emerald-400 group-hover:text-emerald-600 transition-colors" />
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="text-[26px] xl:text-[28px] leading-none font-bold tabular-nums tracking-[-0.02em] text-emerald-700 whitespace-nowrap">
              <AnimatedNumber prefix="₹" value={Math.round(kpis.grossRevenueInr || 0)} isLoading={isLoading} hasError={hasError} pendingMaxHint={320000} />
            </div>
            {renderAreaSparkline(dailySeries, (d) => Number(d.revenue || 0), '#10b981', 'sparkRev')}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11.5px] tabular-nums">
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
              {kpis.capturedJourneys || 0} Paid
            </span>
            <span className="text-[#475569] font-medium">
              Net ₹{Math.round(kpis.netRevenueInr || 0).toLocaleString('en-IN')}
            </span>
          </div>
        </button>

        {/* Card 3: Blended ROAS (Violet Accent) */}
        <button
          type="button"
          onClick={() => setDeepDiveTopic('CAMPAIGNS_DEEP')}
          className="text-left bg-white rounded-2xl border border-violet-100/90 border-t-[3px] border-t-[#7c3aed] p-5 shadow-theme-card hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-violet-50 text-[#7c3aed] flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              Blended ROAS
            </span>
            <ArrowUpRight className="w-4 h-4 text-violet-400 group-hover:text-[#7c3aed] transition-colors" />
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-[26px] xl:text-[28px] leading-none font-bold tabular-nums tracking-[-0.02em] text-[#6d28d9]">
              <AnimatedNumber value={blendedRoas} decimals={2} suffix="x" isLoading={isLoading} hasError={hasError} pendingMaxHint={1.6} />
            </span>
            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] text-[11.5px] font-semibold tabular-nums">
              Direct {Number(kpis.directMetaRoas || 0).toFixed(2)}x
            </span>
          </div>
          <div className="mt-3.5 h-2 w-full rounded-full bg-violet-100/80 overflow-hidden">
            <div
              key={`roas-${blendedRoas.toFixed(2)}`}
              className="h-full rounded-full bg-gradient-to-r from-[#6d28d9] via-[#7c3aed] to-[#a78bfa] animate-bar-fill-x"
              style={{ width: `${Math.min(100, (blendedRoas / 2.2) * 100)}%` }}
            />
          </div>
        </button>

        {/* Card 4: Net Profit After Ads (Teal / Cyan Accent) */}
        <button
          type="button"
          onClick={() => setDeepDiveTopic('SIMULATOR_DEEP')}
          className="text-left bg-white rounded-2xl border border-teal-100/90 border-t-[3px] border-t-[#0d9488] p-5 shadow-theme-card hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                <Wallet className="w-3.5 h-3.5" />
              </span>
              Net Profit After Ads
            </span>
            <ArrowUpRight className="w-4 h-4 text-teal-400 group-hover:text-teal-700 transition-colors" />
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <div className="text-[26px] xl:text-[28px] leading-none font-bold tabular-nums tracking-[-0.02em] text-teal-700 whitespace-nowrap">
              <AnimatedNumber prefix="₹" value={Math.round(kpis.netProfitAfterAdSpendInr || 0)} isLoading={isLoading} hasError={hasError} pendingMaxHint={125000} />
            </div>
            {renderAreaSparkline(dailySeries, (d) => Math.max(0, Number(d.net_profit || 0)), '#0d9488', 'sparkProfit')}
          </div>
          <div className="mt-3 flex items-center gap-2 text-[11.5px] tabular-nums">
            <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 font-semibold">
              {contributionMarginPct}% Margin
            </span>
            <span className="text-[#475569] font-medium">CPA ₹{Math.round(kpis.cpaInr || 0).toLocaleString('en-IN')}</span>
          </div>
        </button>
      </div>

      {/* Balanced Colorful Single-Row Quick Insights Strip */}
      <div className="bg-white rounded-2xl border border-slate-200/75 px-5 py-3 shadow-xs flex flex-wrap items-center justify-between gap-3 text-[12.5px]">
        <button
          type="button"
          onClick={() => setDeepDiveTopic('CAMPAIGNS_DEEP')}
          className="inline-flex items-center gap-2 hover:opacity-85 transition-opacity text-left"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span className="text-[#475569] font-medium">Winner:</span>
          <strong className="font-semibold text-[#0f172a]">
            {bestScaleCampaign?.campaign_name ? `${bestScaleCampaign.campaign_name.slice(0, 24)}…` : '21/10 CBO'}
          </strong>
          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px] tabular-nums">
            {bestScaleCampaign?.roas || 0}x
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDeepDiveTopic('VIDEO_CREATIVES_DEEP')}
          className="inline-flex items-center gap-2 hover:opacity-85 transition-opacity text-left"
        >
          <span className="w-2 h-2 rounded-full bg-[#7c3aed] shrink-0" />
          <span className="text-[#475569] font-medium">Top Video:</span>
          <strong className="font-semibold text-[#0f172a]">
            {bestAd?.ad_name ? `${bestAd.ad_name.slice(0, 22)}…` : 'VW_55'}
          </strong>
          <span className="px-2 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] font-bold text-[11px] tabular-nums">
            ₹{Math.round(bestAd?.revenue || 0).toLocaleString('en-IN')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDeepDiveTopic('FUNNEL_PERSONAS_DEEP')}
          className="inline-flex items-center gap-2 hover:opacity-85 transition-opacity text-left"
        >
          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
          <span className="text-[#475569] font-medium">Best Upsell:</span>
          <strong className="font-semibold text-[#0f172a]">
            {bestCohort ? `${bestCohort.language.replace('Vastu Wheels ', '')}` : 'Hindi SALES'}
          </strong>
          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold text-[11px] tabular-nums">
            {bestCohort && bestCohort.captured > 0 ? `${((bestCohort.upgraded / bestCohort.captured) * 100).toFixed(0)}% lift` : 'high'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setDeepDiveTopic('SIMULATOR_DEEP')}
          className="inline-flex items-center gap-2 hover:opacity-85 transition-opacity text-left"
        >
          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
          <span className="text-[#475569] font-medium">AI Recovery Pool:</span>
          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-bold text-[11px] tabular-nums">
            ₹{Math.round(kpis.aiTelematePipelineInr || 0).toLocaleString('en-IN')} ({kpis.failedOnlyJourneys || 0})
          </span>
        </button>
      </div>

      {/* ROW 1: Daily Revenue vs Meta Spend + Precision Horizontal Conversion Funnel */}
      {(activeTab === 'ALL' || activeTab === 'META') && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 bg-white rounded-2xl border border-slate-200/75 p-6 shadow-xs hover:border-violet-200 transition-colors">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0f172a] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#6d28d9]" />
                  <span>Daily Revenue vs Meta Ad Spend &amp; Net Profit</span>
                </h3>
                <p className="text-xs font-normal text-[#475569] mt-0.5">
                  Monotone daily revenue &amp; ad spend curves with net P&amp;L bars
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeepDiveTopic('REVENUE_SPEND_DEEP')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-violet-50 border border-slate-200/80 text-[11.5px] font-medium text-[#334155] hover:text-[#6d28d9] transition-colors"
              >
                <span>Deep Dive &amp; Data</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <EChartBox option={dailyComboOption} height={330} />
          </div>

          <div className="xl:col-span-4 bg-white rounded-2xl border border-slate-200/75 p-6 shadow-xs hover:border-violet-200 transition-colors flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-2 mb-5">
                <div>
                  <h3 className="text-[16px] font-semibold text-[#0f172a] flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#6d28d9]" />
                    <span>Checkout Conversion Funnel</span>
                  </h3>
                  <p className="text-xs font-normal text-[#475569] mt-0.5">
                    Stage-by-stage drop-off &amp; upgrade expansion
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeepDiveTopic('FUNNEL_PERSONAS_DEEP')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 hover:bg-violet-50 border border-slate-200/80 text-[11.5px] font-medium text-[#334155] hover:text-[#6d28d9] transition-colors shrink-0"
                >
                  <span>Explore</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-3.5">
                {funnelSteps.map((st) => (
                  <div key={st.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0f172a]">{st.label}</span>
                      <span className="font-semibold text-[#0f172a] tabular-nums">
                        {st.count}{' '}
                        <span className="text-[#475569] font-medium">({st.pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${st.color} transition-all duration-500`}
                        style={{ width: `${Math.max(4, st.pct)}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-medium text-[#475569]">{st.sub}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ROW 2: Campaign Column Chart + ROAS Quadrant Bubble Scatter */}
      {(activeTab === 'ALL' || activeTab === 'META') && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200/75 p-6 shadow-xs hover:border-violet-200 transition-colors">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0f172a] flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#6d28d9]" />
                  <span>Top Campaigns — Spend vs Attributed Revenue</span>
                </h3>
                <p className="text-xs font-normal text-[#475569] mt-0.5">
                  Click Explore Inside for all 19 campaigns &amp; 40 ad sets
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeepDiveTopic('CAMPAIGNS_DEEP')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-violet-50 border border-slate-200/80 text-[11.5px] font-medium text-[#334155] hover:text-[#6d28d9] transition-colors shrink-0"
              >
                <span>Explore Inside</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <EChartBox option={campaignBarsOption} height={330} />
          </div>

          <div className="xl:col-span-6 bg-white rounded-2xl border border-slate-200/75 p-6 shadow-xs hover:border-violet-200 transition-colors">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0f172a] flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>Campaign ROAS Efficiency Quadrant</span>
                </h3>
                <p className="text-xs font-normal text-[#475569] mt-0.5">
                  Bubbles above dashed 1.0x line are profitable; size = buyer count
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeepDiveTopic('CAMPAIGNS_DEEP')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-violet-50 border border-slate-200/80 text-[11.5px] font-medium text-[#334155] hover:text-[#6d28d9] transition-colors shrink-0"
              >
                <span>ROAS Matrix</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <EChartBox option={scatterOption} height={330} />
          </div>
        </div>
      )}

      {/* ROW 3: Campaign + Adset Matrix & Top Creatives */}
      {(activeTab === 'ALL' || activeTab === 'META') && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200/75 p-6 shadow-xs overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-[16px] font-bold text-[#1e1b4b]">
                  {matrixMode === 'campaigns'
                    ? `Campaign ROAS & Action Matrix (${campaigns.length})`
                    : `Ad Set Level ROAS & CPA Drill-Down (${adsets.length})`}
                </h3>
                <p className="text-xs font-medium text-[#334155]">
                  Switch between Campaign &amp; Adset granularity to pinpoint scaling vs cutting decisions
                </p>
              </div>
              <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setMatrixMode('campaigns')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    matrixMode === 'campaigns'
                      ? 'bg-[#7c3aed] text-white shadow-xs'
                      : 'text-[#334155] hover:text-[#1e1b4b]'
                  }`}
                >
                  Campaigns ({campaigns.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMatrixMode('adsets')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all ${
                    matrixMode === 'adsets'
                      ? 'bg-[#7c3aed] text-white shadow-xs'
                      : 'text-[#334155] hover:text-[#1e1b4b]'
                  }`}
                >
                  Ad Sets ({adsets.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDeepDiveTopic('CAMPAIGNS_DEEP')}
                  className="ml-1 inline-flex items-center gap-0.5 px-2 py-1 rounded-md bg-violet-50 hover:bg-[#7c3aed] text-[#6d28d9] hover:text-white text-[10.5px] font-bold transition-colors"
                >
                  <span>Full Lab</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[380px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">
                      {matrixMode === 'campaigns' ? 'Campaign' : 'Ad Set & Parent Campaign'}
                    </th>
                    <th className="py-2.5 px-3 text-right">Spend</th>
                    <th className="py-2.5 px-3 text-right">Revenue</th>
                    <th className="py-2.5 px-3 text-right">ROAS</th>
                    <th className="py-2.5 px-3 text-right">CPA</th>
                    <th className="py-2.5 px-3 text-center">Signal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(matrixMode === 'campaigns' ? campaigns : adsets).map((c) => {
                    const rowName = matrixMode === 'campaigns' ? c.campaign_name : c.adset_name;
                    const rowId = matrixMode === 'campaigns' ? c.campaign_id : c.adset_id;
                    const sig =
                      c.roas >= 1.4 && c.captured >= 3
                        ? 'bg-emerald-50 text-emerald-700'
                        : c.roas >= 1.0
                          ? 'bg-violet-50 text-[#6d28d9]'
                          : c.spend >= 4000
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-slate-100 text-[#1e293b]';
                    const label =
                      c.roas >= 1.4 && c.captured >= 3
                        ? 'SCALE'
                        : c.roas >= 1.0
                          ? 'PROFITABLE'
                          : c.spend >= 4000
                            ? 'CUT / AUDIT'
                            : 'WATCH';
                    return (
                      <tr key={rowId} className="hover:bg-[#f5f3ff]/40">
                        <td className="py-2.5 px-3 max-w-[235px]">
                          <div className="font-semibold text-[#1e1b4b] truncate" title={rowName}>
                            {rowName}
                          </div>
                          <div className="text-[10.5px] text-[#475569] tabular-nums truncate">
                            {matrixMode === 'adsets' ? `${c.campaign_name} · ` : ''}
                            {c.captured} paid · {c.failed_only} failed · CTR {c.ctr}%
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-medium">
                          ₹{Math.round(c.spend).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-emerald-700">
                          ₹{Math.round(c.revenue).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#6d28d9]">
                          {Number(c.roas || 0).toFixed(2)}x
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[#334155]">
                          {c.cpa > 0 ? `₹${Math.round(c.cpa).toLocaleString('en-IN')}` : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${sig}`}>
                            {label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200/75 p-6 shadow-xs hover:border-violet-200 transition-colors overflow-hidden">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-[16px] font-semibold text-[#0f172a] mb-0.5">
                  Top Video Creatives &amp; Thumbnails
                </h3>
                <p className="text-xs font-normal text-[#475569]">
                  Click Video Lab for multi-chart creative &amp; hook analysis
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeepDiveTopic('VIDEO_CREATIVES_DEEP')}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-violet-50 border border-slate-200/80 text-[11.5px] font-medium text-[#334155] hover:text-[#6d28d9] transition-colors shrink-0"
              >
                <span>Open Video Lab</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {topAds.slice(0, 12).map((ad) => {
                const maxRev = Math.max(1, ...topAds.map((x) => Number(x.revenue || 0)));
                const w = Math.max(4, Math.round((Number(ad.revenue || 0) / maxRev) * 100));
                return (
                  <button
                    key={ad.ad_id}
                    type="button"
                    onClick={() => setSelectedAd(ad)}
                    className="w-full text-left p-3 rounded-xl bg-[#f8fafc] border border-slate-200/70 hover:border-violet-300 hover:bg-white transition-all flex items-center gap-3 cursor-pointer"
                  >
                    <MetaCreativeThumb
                      adId={ad.ad_id}
                      src={ad.thumbnail_url}
                      className="w-11 h-11 rounded-lg"
                      showPlayBadge
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#1e1b4b] truncate" title={ad.ad_name}>
                          {ad.ad_name}
                        </span>
                        <span className="tabular-nums font-bold text-emerald-700 shrink-0">
                          ₹{Math.round(ad.revenue).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#6d28d9] to-[#10b981]"
                          style={{ width: `${w}%` }}
                        />
                      </div>
                      <div className="mt-1.5 flex justify-between text-[11px] font-medium text-[#334155] tabular-nums">
                        <span>{ad.captured} Buyers · {ad.thruplays || 0} ThruPlay · CTR {ad.ctr}%</span>
                        <span className="font-semibold text-[#6d28d9]">
                          Spend ₹{Math.round(ad.spend).toLocaleString('en-IN')} ({Number(ad.roas || 0).toFixed(2)}x)
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ROW 3B: Interactive What-If Strategy Simulator */}
      {(activeTab === 'ALL' || activeTab === 'SIMULATOR') && (
        <div className="space-y-2">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setDeepDiveTopic('SIMULATOR_DEEP')}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-violet-50 hover:bg-[#7c3aed] text-[#6d28d9] hover:text-white text-[11px] font-bold transition-colors"
            >
              <span>Open Full Strategy &amp; Attribution Audit</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <StrategySimulatorCard
            kpis={kpis}
            campaigns={campaigns}
            attributionMix={attributionMix}
          />
        </div>
      )}

      {/* ROW 4: Deep Multi-Dimensional Audience Cohorts & Funnel Yield */}
      {(activeTab === 'ALL' || activeTab === 'FUNNEL') && (
        <>
          <AudienceCohortDeepGrid
            cohorts={audienceCohorts}
            directions={directions}
            attributionMix={attributionMix}
          />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200/80 p-5 shadow-theme-card">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2 mb-0.5">
                  <Globe className="w-4 h-4 text-[#7c3aed]" />
                  <span>Landing Funnel Conversion &amp; Ticket Size</span>
                </h3>
                <p className="text-xs font-medium text-[#334155]">
                  Route performance across /fb4, /sales, /main, /fb1, and /qr_direct
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeepDiveTopic('FUNNEL_PERSONAS_DEEP')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-[#7c3aed] text-[#6d28d9] hover:text-white text-[11px] font-bold transition-colors shrink-0"
              >
                <span>Funnel Lab</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              {funnels.map((f) => {
                const conv = f.journeys > 0 ? ((f.captured / f.journeys) * 100).toFixed(1) : '0.0';
                const upgRate = f.captured > 0 ? ((f.upgraded / f.captured) * 100).toFixed(1) : '0.0';
                const aov = f.captured > 0 ? Math.round(f.revenue / f.captured) : 0;
                return (
                  <div key={f.funnel} className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200/70">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-violet-100/80 text-violet-700 font-semibold text-xs">
                          /{f.funnel}
                        </span>
                        <span className="text-xs font-semibold text-[#0f172a] tabular-nums">
                          {f.captured}/{f.journeys} Paid ({conv}%)
                        </span>
                      </div>
                      <span className="tabular-nums font-semibold text-sm text-[#0f172a]">
                        ₹{Math.round(f.revenue).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Number(conv))}%` }} />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] font-medium text-[#334155] tabular-nums">
                      <span>Upgrade Rate: {upgRate}% ({f.upgraded})</span>
                      <span>AOV ₹{aov.toLocaleString('en-IN')} · {f.failed_only} Failed</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6 bg-white rounded-xl border border-slate-200/80 p-5 shadow-theme-card">
            <h3 className="text-[15px] font-semibold text-[#0f172a] flex items-center gap-2 mb-0.5">
              <Languages className="w-4 h-4 text-violet-600" />
              <span>Report Language &amp; Vastu Demographics</span>
            </h3>
            <p className="text-xs font-medium text-[#334155] mb-2">
              Revenue distribution by Report Language &amp; Property Ownership
            </p>
            <EChartBox option={languageDonutOption} height={240} />
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 text-xs">
              <div>
                <div className="text-[10.5px] font-semibold uppercase text-[#475569] mb-1">Property Type</div>
                {propertyTypes.map((p) => (
                  <div key={p.property_type} className="flex justify-between py-0.5 font-medium text-[#1e293b]">
                    <span className="truncate pr-2">{p.property_type}</span>
                    <span className="tabular-nums font-semibold text-[#0f172a]">{p.captured}/{p.journeys}</span>
                  </div>
                ))}
              </div>
              <div>
                <div className="text-[10.5px] font-semibold uppercase text-[#475569] mb-1">Top Entrances</div>
                {directions.slice(0, 4).map((d) => (
                  <div key={d.direction} className="flex justify-between py-0.5 font-medium text-[#1e293b]">
                    <span className="truncate pr-2">{d.direction}</span>
                    <span className="tabular-nums font-semibold text-[#0f172a]">{d.captured} paid</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        </>
      )}

      {/* ROW 5: Dayparting Strategy Grid + Payment Method Donut + Failure Reasons */}
      {(activeTab === 'ALL' || activeTab === 'PAYMENTS') && (
        <>
          <TimingStrategyGrid dowSummary={dowSummary} hourlyTrend={hourlyTrend} />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card hover:border-violet-200 transition-colors">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div>
                  <h3 className="text-[16px] font-bold text-[#1e1b4b] mb-0.5">
                    Payment Method Share &amp; Success Rate
                  </h3>
                  <p className="text-xs font-medium text-[#334155]">
                    Revenue distribution across UPI, Card, Netbanking &amp; Wallet
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeepDiveTopic('FAILURES_METHODS_DEEP')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-[#7c3aed] text-[#6d28d9] hover:text-white text-[11px] font-bold transition-colors shrink-0"
                >
                  <span>Gateway Deep Dive</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <EChartBox option={methodDonutOption} height={260} />
            </div>

            <div className="lg:col-span-6 bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card hover:border-violet-200 transition-colors">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2 mb-0.5">
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                    <span>Top Payment Failure Reasons</span>
                  </h3>
                  <p className="text-xs font-medium text-[#334155]">
                    Exact Razorpay decline reasons for AI Telemate voice recovery scripts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeepDiveTopic('FAILURES_METHODS_DEEP')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[11px] font-bold transition-colors shrink-0"
                >
                  <span>Decline Audit</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="space-y-3">
                {failureReasons.map((r, idx) => {
                  const pct = Math.max(8, Math.round((Number(r.count || 0) / maxFailReason) * 100));
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-700 truncate pr-3" title={r.reason}>
                          {r.reason}
                        </span>
                        <span className="tabular-nums font-semibold text-rose-600 shrink-0">
                          {r.count}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full rounded-full bg-rose-500" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card hover:border-violet-200 transition-colors">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div>
                <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[#7c3aed]" />
                  <span>24-Hour Checkout Volume &amp; Revenue Trend (IST)</span>
                </h3>
                <p className="text-xs font-medium text-[#334155]">
                  Hourly captured vs failed checkout spikes for Meta ad scheduling &amp; AI Telemate call windows
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeepDiveTopic('DAYPARTING_TIMING_DEEP')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-[#7c3aed] text-[#6d28d9] hover:text-white text-[11px] font-bold transition-colors shrink-0"
              >
                <span>Dayparting Lab</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <EChartBox option={hourlyOption} height={270} />
          </div>
        </>
      )}
      <MetaVideoPlayerModal ad={selectedAd} onClose={() => setSelectedAd(null)} />
    </div>
  );
};
