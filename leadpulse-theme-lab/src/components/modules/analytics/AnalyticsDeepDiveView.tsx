'use client';

import React, { useState, useMemo } from 'react';
import * as echarts from 'echarts';
import { EChartBox } from '../../charts/EChartBox';
import { StrategySimulatorCard } from './StrategySimulatorCard';
import { exportToXLSX } from '../../../utils/exportUtils';
import { useApp, resolveActiveDateRange } from '../../../context/AppContext';
import { CampaignOverviewModal } from '../../modals/CampaignOverviewModal';
import { MetaVideoPlayerModal, PlayableAdSummary } from '../../modals/MetaVideoPlayerModal';
import {
  ArrowLeft,
  Download,
  Search,
  Target,
  Film,
  TrendingUp,
  Video,
  Play,
  Users,
  Clock,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

export type AnalyticsDeepDiveTopic =
  | 'CAMPAIGNS_DEEP'
  | 'VIDEO_CREATIVES_DEEP'
  | 'REVENUE_SPEND_DEEP'
  | 'FUNNEL_PERSONAS_DEEP'
  | 'DAYPARTING_TIMING_DEEP'
  | 'FAILURES_METHODS_DEEP'
  | 'SIMULATOR_DEEP';

interface AnalyticsDeepDiveViewProps {
  topic: AnalyticsDeepDiveTopic;
  data: any;
  onBack: () => void;
  onSwitchTopic: (topic: AnalyticsDeepDiveTopic) => void;
}

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(15, 23, 42, 0.96)',
  borderColor: 'rgba(148, 163, 184, 0.25)',
  borderWidth: 1,
  padding: [10, 14],
  textStyle: {
    color: '#f8fafc',
    fontFamily: 'var(--font-inter), sans-serif',
    fontSize: 12,
  },
};

const TOPIC_META: Record<
  AnalyticsDeepDiveTopic,
  { title: string; subtitle: string; badge: string }
> = {
  CAMPAIGNS_DEEP: {
    title: 'Campaigns & Ad Sets — Deep ROAS Strategy Explorer',
    subtitle:
      'Multi-chart Meta Spend vs Verified Revenue analysis across all campaigns and 40 ad sets with scaling playbook',
    badge: 'Meta Spend & ROAS Deep Dive',
  },
  VIDEO_CREATIVES_DEEP: {
    title: 'Video Creatives & Hook Performance Lab',
    subtitle:
      'Video creative leaderboard, ThruPlay retention vs CTR efficiency scatter, and creative winner/retire verdicts',
    badge: 'Creative Intelligence',
  },
  REVENUE_SPEND_DEEP: {
    title: 'Daily Revenue, Meta Spend & Net Profit Ledger',
    subtitle:
      'Day-by-day P&L trajectory, marginal CPA & daily ROAS curves, and complete November cashflow reconciliation',
    badge: 'Daily P&L Deep Dive',
  },
  FUNNEL_PERSONAS_DEEP: {
    title: 'Checkout Funnel, Landing Routes & Audience Personas',
    subtitle:
      'Route conversion efficiency (/fb4 vs /sales), Language × Property upsell lift, and Vastu entrance cohorts',
    badge: 'Funnel & Persona Deep Dive',
  },
  DAYPARTING_TIMING_DEEP: {
    title: 'IST Dayparting & Hourly Checkout Schedule Strategy',
    subtitle:
      'Monday–Sunday revenue concentration and 24-hour IST peak buying windows for Meta budget & AI call rules',
    badge: 'Timing & Dayparting',
  },
  FAILURES_METHODS_DEEP: {
    title: 'Payment Rails, Gateway Declines & Recovery Diagnostics',
    subtitle:
      'UPI vs Card authorization success rates, Pareto decline root-cause breakdown, and AI recovery playbooks',
    badge: 'Gateway Diagnostics',
  },
  SIMULATOR_DEEP: {
    title: 'Growth Strategy Simulator & Attribution Gap Audit',
    subtitle:
      'Interactive monthly net-profit projections, unit economics contribution margins, and UTM tracking gap audit',
    badge: 'Strategy War Room',
  },
};

const DOW_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const AnalyticsDeepDiveView: React.FC<AnalyticsDeepDiveViewProps> = ({
  topic,
  data,
  onBack,
  onSwitchTopic,
}) => {
  const { dateRange, customDateRange } = useApp();
  const [search, setSearch] = useState('');
  const [campLevel, setCampLevel] = useState<'campaigns' | 'adsets'>('campaigns');
  const [campTier, setCampTier] = useState<'ALL' | 'SCALE' | 'WATCH' | 'CUT'>('ALL');
  const [videoSort, setVideoSort] = useState<'revenue' | 'roas' | 'spend' | 'thruplays'>('revenue');
  const [selectedCampaign, setSelectedCampaign] = useState<{ campaign_id: string; campaign_name?: string } | null>(null);
  const [selectedAd, setSelectedAd] = useState<PlayableAdSummary | null>(null);

  const kpis = data?.kpis || {};
  const campaigns: any[] = Array.isArray(data?.campaigns) ? data.campaigns : [];
  const adsets: any[] = Array.isArray(data?.adsets) ? data.adsets : [];
  const topAds: any[] = Array.isArray(data?.topAds) ? data.topAds : [];
  const dailySeries: any[] = Array.isArray(data?.dailySeries) ? data.dailySeries : [];
  const funnels: any[] = Array.isArray(data?.funnels) ? data.funnels : [];
  const cohorts: any[] = Array.isArray(data?.audienceCohorts) ? data.audienceCohorts : [];
  const directions: any[] = Array.isArray(data?.directions) ? data.directions : [];
  const attributionMix: any[] = Array.isArray(data?.attributionMix) ? data.attributionMix : [];
  const methods: any[] = Array.isArray(data?.methods) ? data.methods : [];
  const failureReasons: any[] = Array.isArray(data?.failureReasons) ? data.failureReasons : [];
  const hourlyTrend: any[] = Array.isArray(data?.hourlyTrend) ? data.hourlyTrend : [];
  const dowSummary: any[] = Array.isArray(data?.dowSummary) ? data.dowSummary : [];

  const meta = TOPIC_META[topic];

  // Filtered Campaigns / Adsets for CAMPAIGNS_DEEP
  const filteredCampRows = useMemo(() => {
    const q = search.toLowerCase().trim();
    const source = campLevel === 'campaigns' ? campaigns : adsets;
    return source.filter((item) => {
      const roas = Number(item.roas || 0);
      if (campTier === 'SCALE' && roas < 1.0) return false;
      if (campTier === 'WATCH' && (roas < 0.7 || roas >= 1.0)) return false;
      if (campTier === 'CUT' && roas >= 0.7) return false;
      if (!q) return true;
      return (
        (item.campaign_name || '').toLowerCase().includes(q) ||
        (item.adset_name || '').toLowerCase().includes(q) ||
        (item.campaign_id || '').toLowerCase().includes(q)
      );
    });
  }, [campaigns, adsets, campLevel, campTier, search]);

  // Filtered & Sorted Video Creatives for VIDEO_CREATIVES_DEEP
  const sortedVideos = useMemo(() => {
    const q = search.toLowerCase().trim();
    const list = topAds.filter((a) =>
      !q
        ? true
        : (a.ad_name || '').toLowerCase().includes(q) ||
          (a.campaign_name || '').toLowerCase().includes(q),
    );
    return [...list].sort((a, b) => Number(b[videoSort] || 0) - Number(a[videoSort] || 0));
  }, [topAds, search, videoSort]);

  // CHART OPTIONS FOR SUB-PAGES
  const campComparisonOption: echarts.EChartsOption = useMemo(() => {
    const top10 = [...filteredCampRows]
      .sort((a, b) => Number(b.spend || 0) - Number(a.spend || 0))
      .slice(0, 10);
    return {
      tooltip: { ...TOOLTIP_STYLE, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: ['Meta Spend (₹)', 'Attributed Revenue (₹)'], top: 0, textStyle: { color: '#334155', fontSize: 11 } },
      grid: { left: 60, right: 20, top: 36, bottom: 72 },
      xAxis: {
        type: 'category',
        data: top10.map((c) => {
          const n = campLevel === 'campaigns' ? c.campaign_name : c.adset_name;
          return String(n || '').length > 22 ? `${String(n).slice(0, 22)}...` : n;
        }),
        axisLabel: { color: '#475569', fontSize: 10, rotate: 24 },
      },
      yAxis: {
        type: 'value',
        axisLabel: { color: '#475569', fontSize: 11, formatter: (v: number) => `₹${(v / 1000).toFixed(0)}k` },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          name: 'Meta Spend (₹)',
          type: 'bar',
          barMaxWidth: 20,
          itemStyle: { color: '#2563eb', borderRadius: [6, 6, 0, 0] },
          data: top10.map((c) => Math.round(Number(c.spend || 0))),
        },
        {
          name: 'Attributed Revenue (₹)',
          type: 'bar',
          barMaxWidth: 20,
          itemStyle: { color: '#7c3aed', borderRadius: [6, 6, 0, 0] },
          data: top10.map((c) => Math.round(Number(c.revenue || 0))),
        },
      ],
    };
  }, [filteredCampRows, campLevel]);

  const campTierDonutOption: echarts.EChartsOption = useMemo(() => {
    const winSpend = campaigns.filter((c) => Number(c.roas || 0) >= 1).reduce((s, c) => s + Number(c.spend || 0), 0);
    const watchSpend = campaigns.filter((c) => Number(c.roas || 0) >= 0.7 && Number(c.roas || 0) < 1).reduce((s, c) => s + Number(c.spend || 0), 0);
    const cutSpend = campaigns.filter((c) => Number(c.roas || 0) < 0.7).reduce((s, c) => s + Number(c.spend || 0), 0);
    return {
      tooltip: { ...TOOLTIP_STYLE, trigger: 'item', formatter: '{b}: ₹{c} ({d}%)' },
      legend: { bottom: 0, textStyle: { color: '#334155', fontSize: 11 } },
      series: [
        {
          type: 'pie',
          radius: ['48%', '74%'],
          center: ['50%', '44%'],
          label: { show: false },
          data: [
            { name: 'Profitable (≥1.0x ROAS)', value: Math.round(winSpend), itemStyle: { color: '#10b981' } },
            { name: 'Near Breakeven (0.7–0.99x)', value: Math.round(watchSpend), itemStyle: { color: '#f59e0b' } },
            { name: 'Underperforming (<0.7x)', value: Math.round(cutSpend), itemStyle: { color: '#f43f5e' } },
          ],
        },
      ],
    };
  }, [campaigns]);

  const videoEfficiencyOption: echarts.EChartsOption = useMemo(() => {
    const top10 = sortedVideos.slice(0, 10);
    return {
      tooltip: { ...TOOLTIP_STYLE, trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: ['Attributed Revenue (₹)', 'Meta Spend (₹)', 'ThruPlays'], top: 0, textStyle: { color: '#334155', fontSize: 11 } },
      grid: { left: 56, right: 52, top: 36, bottom: 72 },
      xAxis: {
        type: 'category',
        data: top10.map((a) => String(a.ad_name || '').slice(0, 18)),
        axisLabel: { color: '#475569', fontSize: 10, rotate: 24 },
      },
      yAxis: [
        {
          type: 'value',
          axisLabel: { color: '#475569', fontSize: 10.5, formatter: (v: number) => `₹${(v / 1000).toFixed(0)}k` },
          splitLine: { lineStyle: { color: '#f1f5f9' } },
        },
        {
          type: 'value',
          axisLabel: { color: '#059669', fontSize: 10.5 },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Attributed Revenue (₹)',
          type: 'bar',
          barMaxWidth: 18,
          itemStyle: { color: '#10b981', borderRadius: [5, 5, 0, 0] },
          data: top10.map((a) => Math.round(Number(a.revenue || 0))),
        },
        {
          name: 'Meta Spend (₹)',
          type: 'bar',
          barMaxWidth: 18,
          itemStyle: { color: '#6366f1', borderRadius: [5, 5, 0, 0] },
          data: top10.map((a) => Math.round(Number(a.spend || 0))),
        },
        {
          name: 'ThruPlays',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          lineStyle: { width: 2.5, color: '#f59e0b' },
          itemStyle: { color: '#f59e0b' },
          data: top10.map((a) => Number(a.thruplays || 0)),
        },
      ],
    };
  }, [sortedVideos]);

  const videoBubbleOption: echarts.EChartsOption = useMemo(() => {
    return {
      tooltip: {
        ...TOOLTIP_STYLE,
        formatter: (p: any) => {
          const d = p.data?.meta;
          if (!d) return '';
          return `<b>${d.ad_name}</b><br/>CTR: <b>${d.ctr}%</b> · ROAS: <b>${Number(d.roas).toFixed(2)}x</b><br/>Spend: ₹${Math.round(d.spend).toLocaleString('en-IN')} · Rev: ₹${Math.round(d.revenue).toLocaleString('en-IN')}<br/>Buyers: <b>${d.captured}</b> · ThruPlays: <b>${d.thruplays || 0}</b>`;
        },
      },
      grid: { left: 52, right: 24, top: 28, bottom: 44 },
      xAxis: {
        name: 'CTR %',
        nameLocation: 'middle',
        nameGap: 26,
        type: 'value',
        axisLabel: { color: '#475569', fontSize: 11, formatter: '{value}%' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      yAxis: {
        name: 'ROAS (x)',
        type: 'value',
        axisLabel: { color: '#475569', fontSize: 11, formatter: '{value}x' },
        splitLine: { lineStyle: { color: '#f1f5f9' } },
      },
      series: [
        {
          type: 'scatter',
          data: sortedVideos.slice(0, 25).map((a) => ({
            value: [Number(a.ctr || 0), Number(a.roas || 0)],
            symbolSize: Math.max(12, Math.min(40, Math.sqrt(Math.max(100, Number(a.spend || 0))) * 0.25)),
            itemStyle: {
              color: Number(a.roas || 0) >= 1.2 ? '#10b981' : Number(a.roas || 0) >= 0.9 ? '#7c3aed' : '#f43f5e',
              opacity: 0.85,
            },
            meta: a,
          })),
        },
      ],
    };
  }, [sortedVideos]);

  const dailyRoasOption: echarts.EChartsOption = useMemo(() => {
    const dates = dailySeries.map((d) => String(d.date).slice(5));
    return {
      tooltip: { ...TOOLTIP_STYLE, trigger: 'axis' },
      legend: { data: ['Gross Revenue (₹)', 'Meta Spend (₹)', 'Net P&L (₹)', 'Daily ROAS (x)'], top: 0, textStyle: { color: '#334155', fontSize: 11 } },
      grid: { left: 58, right: 48, top: 38, bottom: 32 },
      xAxis: { type: 'category', data: dates, axisLabel: { color: '#475569', fontSize: 11 } },
      yAxis: [
        {
          type: 'value',
          axisLabel: { color: '#475569', fontSize: 11, formatter: (v: number) => `₹${(v / 1000).toFixed(0)}k` },
          splitLine: { lineStyle: { color: '#f1f5f9' } },
        },
        {
          type: 'value',
          axisLabel: { color: '#7c3aed', fontSize: 11, formatter: '{value}x' },
          splitLine: { show: false },
        },
      ],
      series: [
        {
          name: 'Gross Revenue (₹)',
          type: 'line',
          smooth: true,
          lineStyle: { width: 2.5, color: '#7c3aed' },
          itemStyle: { color: '#7c3aed' },
          data: dailySeries.map((d) => Math.round(Number(d.revenue || 0))),
        },
        {
          name: 'Meta Spend (₹)',
          type: 'line',
          smooth: true,
          lineStyle: { width: 2, type: 'dashed', color: '#2563eb' },
          itemStyle: { color: '#2563eb' },
          data: dailySeries.map((d) => Math.round(Number(d.spend || 0))),
        },
        {
          name: 'Net P&L (₹)',
          type: 'bar',
          barMaxWidth: 12,
          itemStyle: {
            color: (p: any) => (Number(p.value) >= 0 ? 'rgba(16,185,129,0.55)' : 'rgba(244,63,94,0.55)'),
            borderRadius: [3, 3, 0, 0],
          },
          data: dailySeries.map((d) => Math.round(Number(d.net_profit || 0))),
        },
        {
          name: 'Daily ROAS (x)',
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          lineStyle: { width: 2, color: '#f59e0b' },
          itemStyle: { color: '#f59e0b' },
          data: dailySeries.map((d) => Number(d.roas || 0)),
        },
      ],
    };
  }, [dailySeries]);

  const dowChartOption: echarts.EChartsOption = useMemo(() => {
    const map = new Map<number, any>();
    for (const d of dowSummary) map.set(Number(d.dow), d);
    const ordered = [1, 2, 3, 4, 5, 6, 0].map((idx) => map.get(idx) || { dow: idx, captured: 0, failed: 0, revenue: 0 });
    return {
      tooltip: { ...TOOLTIP_STYLE, trigger: 'axis' },
      legend: { data: ['Revenue (₹)', 'Captured Orders', 'Failed Declines'], top: 0, textStyle: { color: '#334155', fontSize: 11 } },
      grid: { left: 56, right: 44, top: 36, bottom: 32 },
      xAxis: { type: 'category', data: ordered.map((o) => DOW_NAMES[o.dow]), axisLabel: { color: '#1e1b4b', fontSize: 11 } },
      yAxis: [
        { type: 'value', axisLabel: { color: '#475569', fontSize: 10.5, formatter: (v: number) => `₹${(v / 1000).toFixed(0)}k` }, splitLine: { lineStyle: { color: '#f1f5f9' } } },
        { type: 'value', axisLabel: { color: '#059669', fontSize: 10.5 }, splitLine: { show: false } },
      ],
      series: [
        { name: 'Revenue (₹)', type: 'bar', barMaxWidth: 28, itemStyle: { color: '#7c3aed', borderRadius: [6, 6, 0, 0] }, data: ordered.map((o) => Math.round(o.revenue)) },
        { name: 'Captured Orders', type: 'line', yAxisIndex: 1, smooth: true, lineStyle: { width: 2.5, color: '#10b981' }, itemStyle: { color: '#10b981' }, data: ordered.map((o) => o.captured) },
        { name: 'Failed Declines', type: 'line', yAxisIndex: 1, smooth: true, lineStyle: { width: 2, color: '#f43f5e' }, itemStyle: { color: '#f43f5e' }, data: ordered.map((o) => o.failed) },
      ],
    };
  }, [dowSummary]);

  const handleExportCurrentTopic = () => {
    if (topic === 'CAMPAIGNS_DEEP') {
      exportToXLSX(filteredCampRows, `DeepDive_${campLevel}_${new Date().toISOString().slice(0, 10)}`);
    } else if (topic === 'VIDEO_CREATIVES_DEEP') {
      exportToXLSX(sortedVideos, `DeepDive_Video_Creatives_${new Date().toISOString().slice(0, 10)}`);
    } else if (topic === 'REVENUE_SPEND_DEEP') {
      exportToXLSX(dailySeries, `DeepDive_Daily_PnL_${new Date().toISOString().slice(0, 10)}`);
    } else if (topic === 'FUNNEL_PERSONAS_DEEP') {
      exportToXLSX(cohorts, `DeepDive_Audience_Cohorts_${new Date().toISOString().slice(0, 10)}`);
    } else {
      exportToXLSX(failureReasons, `DeepDive_Diagnostics_${new Date().toISOString().slice(0, 10)}`);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Top Navigation & Topic Switcher Bar */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#f8fafc] border border-slate-200 hover:border-[#7c3aed] hover:text-[#7c3aed] text-xs font-bold text-[#1e1b4b] transition-all shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Analytics Overview</span>
            </button>
            <div className="min-w-0">
              <span className="inline-flex px-2.5 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] text-[10.5px] font-bold uppercase tracking-wide">
                {meta.badge}
              </span>
              <h2 className="text-[19px] font-bold text-[#1e1b4b] tracking-tight truncate mt-0.5">
                {meta.title}
              </h2>
              <p className="text-xs font-medium text-[#475569]">{meta.subtitle}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCurrentTopic}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1e1b4b] hover:bg-[#312e81] text-white text-xs font-semibold shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Deep-Dive Excel</span>
          </button>
        </div>

        {/* Quick Topic Switcher Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
          {(
            [
              { id: 'CAMPAIGNS_DEEP', label: 'Campaigns & Adsets' },
              { id: 'VIDEO_CREATIVES_DEEP', label: 'Video Creatives Lab' },
              { id: 'REVENUE_SPEND_DEEP', label: 'Daily P&L & Spend' },
              { id: 'FUNNEL_PERSONAS_DEEP', label: 'Funnels & Personas' },
              { id: 'DAYPARTING_TIMING_DEEP', label: 'Dayparting & Hours' },
              { id: 'FAILURES_METHODS_DEEP', label: 'Declines & Payment Rails' },
              { id: 'SIMULATOR_DEEP', label: 'What-If Strategy' },
            ] as { id: AnalyticsDeepDiveTopic; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onSwitchTopic(t.id)}
              className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold transition-all ${
                topic === t.id
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'bg-[#f8fafc] text-[#334155] border border-slate-200/70 hover:text-[#1e1b4b]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TOPIC 1: CAMPAIGNS & ADSETS DEEP DIVE */}
      {topic === 'CAMPAIGNS_DEEP' && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-8 bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2">
                    <Target className="w-4 h-4 text-[#7c3aed]" />
                    <span>Spend vs Attributed Revenue ({campLevel === 'campaigns' ? 'Top 10 Campaigns' : 'Top 10 Ad Sets'})</span>
                  </h3>
                  <p className="text-xs font-medium text-[#475569]">Purple bar taller than Blue bar = Net Positive ROAS</p>
                </div>
                <div className="flex items-center gap-1 bg-[#f8fafc] p-0.5 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setCampLevel('campaigns')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${campLevel === 'campaigns' ? 'bg-[#7c3aed] text-white' : 'text-[#334155]'}`}
                  >
                    Campaigns ({campaigns.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCampLevel('adsets')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold ${campLevel === 'adsets' ? 'bg-[#7c3aed] text-white' : 'text-[#334155]'}`}
                  >
                    Ad Sets ({adsets.length})
                  </button>
                </div>
              </div>
              <EChartBox option={campComparisonOption} height={330} />
            </div>

            <div className="xl:col-span-4 bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card flex flex-col justify-between">
              <div>
                <h3 className="text-[16px] font-bold text-[#1e1b4b] mb-0.5">Budget Efficiency Split</h3>
                <p className="text-xs font-medium text-[#475569] mb-2">Where your ₹{Math.round(kpis.metaSpendInr || 0).toLocaleString('en-IN')} spend went</p>
              </div>
              <EChartBox option={campTierDonutOption} height={240} />
              <div className="p-3 rounded-xl bg-[#f5f3ff] border border-violet-200/70 text-xs text-[#1e1b4b]">
                <strong className="text-[#6d28d9]">Strategy Action:</strong> Pause or trim ad sets below 0.70x and push +25% daily caps on campaigns ≥1.15x (`21/10`, `20/11`, `16/11`, `29/10`).
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(['ALL', 'SCALE', 'WATCH', 'CUT'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setCampTier(tier)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                      campTier === tier ? 'bg-[#1e1b4b] text-white' : 'bg-[#f8fafc] text-[#334155] border border-slate-200'
                    }`}
                  >
                    {tier === 'ALL' ? 'All Tiers' : tier === 'SCALE' ? '≥1.0x Scale' : tier === 'WATCH' ? '0.7–0.99x Watch' : '<0.7x Cut'}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter campaign or adset..."
                  className="pl-8 pr-3 py-1.5 w-60 rounded-xl bg-[#f8fafc] border border-slate-300 text-xs"
                />
              </div>
            </div>
            <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">{campLevel === 'campaigns' ? 'Campaign' : 'Ad Set & Campaign'}</th>
                    <th className="py-3 px-4 text-right">Spend</th>
                    <th className="py-3 px-4 text-right">Impressions</th>
                    <th className="py-3 px-4 text-right">Clicks (CTR)</th>
                    <th className="py-3 px-4 text-right">CPC</th>
                    <th className="py-3 px-4 text-right">Paid / Failed</th>
                    <th className="py-3 px-4 text-right">Revenue</th>
                    <th className="py-3 px-4 text-right">ROAS</th>
                    <th className="py-3 px-4 text-right">CPA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCampRows.map((c) => (
                    <tr
                      key={c.adset_id || c.campaign_id}
                      onClick={() =>
                        c.campaign_id &&
                        setSelectedCampaign({ campaign_id: c.campaign_id, campaign_name: c.campaign_name })
                      }
                      className="hover:bg-[#f5f3ff]/60 cursor-pointer transition-colors"
                      title="Click to inspect campaign overview"
                    >
                      <td className="py-2.5 px-4 max-w-[300px]">
                        <div className="font-semibold text-[#1e1b4b] truncate">
                          {campLevel === 'campaigns' ? c.campaign_name : c.adset_name}
                        </div>
                        <div className="text-[10.5px] text-[#475569] truncate">
                          {campLevel === 'adsets' ? c.campaign_name : c.campaign_id}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-bold">₹{Math.round(c.spend).toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#334155]">{Number(c.impressions || 0).toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#334155]">{c.clicks} ({c.ctr}%)</td>
                      <td className="py-2.5 px-4 text-right tabular-nums text-[#334155]">₹{c.cpc}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-semibold">
                        <span className="text-emerald-700">{c.captured}</span> / <span className="text-rose-600">{c.failed_only}</span>
                      </td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-bold text-emerald-700">₹{Math.round(c.revenue).toLocaleString('en-IN')}</td>
                      <td className="py-2.5 px-4 text-right tabular-nums font-bold text-[#6d28d9]">{Number(c.roas || 0).toFixed(2)}x</td>
                      <td className="py-2.5 px-4 text-right tabular-nums">{c.cpa > 0 ? `₹${Math.round(c.cpa).toLocaleString('en-IN')}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TOPIC 2: VIDEO CREATIVES & THUMBNAILS DEEP DIVE */}
      {topic === 'VIDEO_CREATIVES_DEEP' && (
        <>
          {/* Video KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-[#eef0f6] p-4 shadow-theme-card">
              <div className="text-[11px] font-semibold uppercase text-[#475569]">Total Video Plays</div>
              <div className="text-2xl font-bold text-[#1e1b4b] tabular-nums mt-1">
                {Number(kpis.metaVideoPlays || 0).toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-[#6d28d9] font-semibold mt-1">
                {Number(kpis.metaVideoThruplays || 0).toLocaleString('en-IN')} ThruPlays (15s/Full)
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[#eef0f6] p-4 shadow-theme-card">
              <div className="text-[11px] font-semibold uppercase text-[#475569]">25% → 50% Watch Hold</div>
              <div className="text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                {kpis.metaVideoP25 > 0 ? ((kpis.metaVideoP50 / kpis.metaVideoP25) * 100).toFixed(1) : '0.0'}%
              </div>
              <div className="text-xs text-[#334155] font-medium mt-1">
                {Number(kpis.metaVideoP25 || 0).toLocaleString('en-IN')} P25 → {Number(kpis.metaVideoP50 || 0).toLocaleString('en-IN')} P50
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[#eef0f6] p-4 shadow-theme-card">
              <div className="text-[11px] font-semibold uppercase text-[#475569]">Tracked Video Creatives</div>
              <div className="text-2xl font-bold text-[#1e1b4b] tabular-nums mt-1">{topAds.length} Ads</div>
              <div className="text-xs text-[#334155] font-medium mt-1">
                {topAds.filter((a) => Number(a.roas || 0) >= 1.0).length} Profitable (≥1.0x ROAS)
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-[#eef0f6] p-4 shadow-theme-card">
              <div className="text-[11px] font-semibold uppercase text-[#475569]">Best ROAS Creative</div>
              <div className="text-sm font-bold text-[#1e1b4b] truncate mt-1.5">
                {[...topAds].sort((a, b) => Number(b.roas || 0) - Number(a.roas || 0))[0]?.ad_name || '—'}
              </div>
              <div className="text-xs font-bold text-emerald-700 mt-1 tabular-nums">
                {[...topAds].sort((a, b) => Number(b.roas || 0) - Number(a.roas || 0))[0]?.roas || 0}x ROAS
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card">
              <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2 mb-0.5">
                <Film className="w-4 h-4 text-[#7c3aed]" />
                <span>Top 10 Creatives — Revenue vs Spend &amp; ThruPlays</span>
              </h3>
              <p className="text-xs font-medium text-[#475569] mb-3">Compare creative monetization against watch depth</p>
              <EChartBox option={videoEfficiencyOption} height={320} />
            </div>

            <div className="xl:col-span-5 bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card">
              <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2 mb-0.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                <span>Creative Hook (CTR%) vs ROAS Quadrant</span>
              </h3>
              <p className="text-xs font-medium text-[#475569] mb-3">Top-right = strong thumb-stop hook + high buyer ROAS</p>
              <EChartBox option={videoBubbleOption} height={320} />
            </div>
          </div>

          {/* Visual Creative Cards Gallery */}
          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-[#475569] mr-1">Sort By:</span>
                {(['revenue', 'roas', 'spend', 'thruplays'] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setVideoSort(k)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize ${
                      videoSort === k ? 'bg-[#7c3aed] text-white' : 'bg-[#f8fafc] text-[#334155] border border-slate-200'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search video ad or campaign..."
                  className="pl-8 pr-3 py-1.5 w-60 rounded-xl bg-[#f8fafc] border border-slate-300 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {sortedVideos.map((ad) => {
                const roas = Number(ad.roas || 0);
                const verdict =
                  roas >= 1.25
                    ? { label: 'Scale Creative', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                    : roas >= 0.9
                      ? { label: 'Hold & Test Hook', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
                      : { label: 'Replace / Audit', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
                const hookPct = ad.video_plays > 0 ? ((Number(ad.thruplays || 0) / ad.video_plays) * 100).toFixed(1) : '0.0';
                return (
                  <button
                    key={ad.ad_id}
                    type="button"
                    onClick={() => setSelectedAd(ad)}
                    className="w-full text-left p-4 rounded-xl bg-[#f8fafc] border border-slate-200/80 space-y-3 hover:border-violet-400 hover:bg-white hover:shadow-md transition-all group cursor-pointer"
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-900 flex items-center justify-center">
                        {ad.thumbnail_url ? (
                          <img
                            src={ad.thumbnail_url}
                            alt={ad.ad_name}
                            className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <Video className="w-6 h-6 text-violet-300" />
                        )}
                        <span className="absolute inset-0 bg-black/35 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                          <span className="w-7 h-7 rounded-full bg-white/95 text-[#6d28d9] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                          </span>
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1.5">
                          <span className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${verdict.cls}`}>
                            {verdict.label} · {roas.toFixed(2)}x
                          </span>
                          <span className="text-[10px] font-bold text-[#6d28d9] opacity-80 group-hover:opacity-100">
                            ▶ Play
                          </span>
                        </div>
                        <div className="text-xs font-bold text-[#1e1b4b] truncate mt-1" title={ad.ad_name}>
                          {ad.ad_name}
                        </div>
                        <div className="text-[11px] text-[#475569] truncate" title={ad.campaign_name}>
                          {ad.campaign_name}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 text-[11px] tabular-nums">
                      <div>
                        <div className="text-[#475569]">Attributed Rev</div>
                        <div className="font-bold text-emerald-700">₹{Math.round(ad.revenue).toLocaleString('en-IN')}</div>
                      </div>
                      <div>
                        <div className="text-[#475569]">Ad Spend</div>
                        <div className="font-bold text-[#0f172a]">₹{Math.round(ad.spend).toLocaleString('en-IN')}</div>
                      </div>
                      <div>
                        <div className="text-[#475569]">Paid Buyers</div>
                        <div className="font-bold text-[#6d28d9]">{ad.captured} ({ad.failed_only} fail)</div>
                      </div>
                      <div>
                        <div className="text-[#475569]">Video Plays</div>
                        <div className="font-semibold text-[#1e1b4b]">{Number(ad.video_plays || 0).toLocaleString('en-IN')}</div>
                      </div>
                      <div>
                        <div className="text-[#475569]">ThruPlay / %</div>
                        <div className="font-semibold text-[#1e1b4b]">{ad.thruplays || 0} ({hookPct}%)</div>
                      </div>
                      <div>
                        <div className="text-[#475569]">CTR / CPC</div>
                        <div className="font-semibold text-[#1e1b4b]">{ad.ctr}% · ₹{ad.cpc || 0}</div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* TOPIC 3: DAILY REVENUE, SPEND & P&L LEDGER */}
      {topic === 'REVENUE_SPEND_DEEP' && (
        <>
          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card">
            <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2 mb-0.5">
              <TrendingUp className="w-4 h-4 text-[#7c3aed]" />
              <span>Daily Cashflow, Meta Spend, Net P&amp;L &amp; Daily ROAS Trajectory</span>
            </h3>
            <p className="text-xs font-medium text-[#475569] mb-3">Every November trading day with profit/deficit bars + dual ROAS axis</p>
            <EChartBox option={dailyRoasOption} height={350} />
          </div>

          <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card overflow-hidden">
            <div className="p-4 border-b border-slate-100 font-bold text-sm text-[#1e1b4b]">
              Daily Reconciliation Ledger ({dailySeries.length} Days)
            </div>
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4 text-right">Meta Spend</th>
                    <th className="py-2.5 px-4 text-right">Gross Revenue</th>
                    <th className="py-2.5 px-4 text-right">Meta Attr Rev</th>
                    <th className="py-2.5 px-4 text-right">Fee + GST</th>
                    <th className="py-2.5 px-4 text-right">Net P&amp;L</th>
                    <th className="py-2.5 px-4 text-right">Paid / Failed</th>
                    <th className="py-2.5 px-4 text-right">Blended ROAS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...dailySeries].reverse().map((d) => {
                    const pnl = Number(d.net_profit || 0);
                    return (
                      <tr key={d.date} className="hover:bg-[#f5f3ff]/40">
                        <td className="py-2.5 px-4 font-semibold text-[#1e1b4b] tabular-nums">{String(d.date).slice(0, 10)}</td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-[#2563eb] font-semibold">₹{Math.round(d.spend).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right tabular-nums font-bold">₹{Math.round(d.revenue).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-[#6d28d9] font-semibold">₹{Math.round(d.attributed_revenue || 0).toLocaleString('en-IN')}</td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-[#475569]">₹{Math.round(d.gateway_cost || 0).toLocaleString('en-IN')}</td>
                        <td className={`py-2.5 px-4 text-right tabular-nums font-bold ${pnl >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {pnl >= 0 ? '+' : '-'}₹{Math.abs(Math.round(pnl)).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums">
                          <span className="text-emerald-700 font-bold">{d.captured_txns}</span> / <span className="text-rose-600">{d.failed_txns}</span>
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums font-bold text-[#1e1b4b]">{Number(d.roas || 0).toFixed(2)}x</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* TOPIC 4: FUNNELS & AUDIENCE PERSONAS DEEP DIVE */}
      {topic === 'FUNNEL_PERSONAS_DEEP' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card space-y-3">
              <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#7c3aed]" />
                <span>Landing Funnel Performance Breakdown</span>
              </h3>
              {funnels.map((f) => {
                const conv = f.journeys > 0 ? ((f.captured / f.journeys) * 100).toFixed(1) : '0.0';
                const upg = f.captured > 0 ? ((f.upgraded / f.captured) * 100).toFixed(1) : '0.0';
                return (
                  <div key={f.funnel} className="p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200/70">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-[#6d28d9]">/{f.funnel} · {f.captured}/{f.journeys} Paid ({conv}%)</span>
                      <span className="text-emerald-700 tabular-nums">₹{Math.round(f.revenue).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-[#475569] tabular-nums">
                      Upgrade Rate: {upg}% ({f.upgraded} buyers) · AOV ₹{f.captured > 0 ? Math.round(f.revenue / f.captured).toLocaleString('en-IN') : 0}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card space-y-3">
              <h3 className="text-[16px] font-bold text-[#1e1b4b]">Entrance Directions &amp; Persona Matrix</h3>
              <div className="max-h-[340px] overflow-y-auto divide-y divide-slate-100 text-xs">
                {directions.map((d) => (
                  <div key={d.direction} className="py-2 flex items-center justify-between tabular-nums">
                    <span className="font-semibold text-[#1e1b4b]">{d.direction}</span>
                    <span>
                      {d.captured}/{d.journeys} paid ·{' '}
                      <strong className="text-emerald-700">₹{Math.round(d.revenue).toLocaleString('en-IN')}</strong>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card overflow-x-auto">
            <h3 className="text-[16px] font-bold text-[#1e1b4b] mb-3">All Language × Property Cohorts</h3>
            <table className="w-full text-left text-xs">
              <thead className="bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-y border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Language</th>
                  <th className="py-2.5 px-3">Property Type</th>
                  <th className="py-2.5 px-3 text-right">Paid / Leads</th>
                  <th className="py-2.5 px-3 text-right">Conv %</th>
                  <th className="py-2.5 px-3 text-right">Upgrades</th>
                  <th className="py-2.5 px-3 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cohorts.map((c, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 px-3 font-semibold text-[#1e1b4b]">{c.language}</td>
                    <td className="py-2.5 px-3 text-[#334155]">{c.property_type}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{c.captured} / {c.journeys}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#6d28d9]">
                      {c.journeys > 0 ? ((c.captured / c.journeys) * 100).toFixed(1) : '0.0'}%
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{c.upgraded}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-emerald-700">
                      ₹{Math.round(c.revenue).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TOPIC 5: DAYPARTING & TIMING */}
      {topic === 'DAYPARTING_TIMING_DEEP' && (
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card">
            <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2 mb-0.5">
              <Clock className="w-4 h-4 text-[#7c3aed]" />
              <span>Monday – Sunday Revenue vs Captured &amp; Failed Attempts</span>
            </h3>
            <p className="text-xs font-medium text-[#475569] mb-3">Scale Meta daily caps ahead of Monday &amp; Thursday spikes</p>
            <EChartBox option={dowChartOption} height={320} />
          </div>

          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card overflow-x-auto">
            <h3 className="text-[16px] font-bold text-[#1e1b4b] mb-3">Hourly IST Telemetry Table (00:00 – 23:00)</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {hourlyTrend.map((h) => (
                <div key={h.hour} className="p-3 rounded-xl bg-[#f8fafc] border border-slate-200/70 tabular-nums">
                  <div className="text-xs font-bold text-[#1e1b4b]">{String(h.hour).padStart(2, '0')}:00 IST</div>
                  <div className="text-sm font-bold text-emerald-700 mt-1">₹{Math.round(h.revenue).toLocaleString('en-IN')}</div>
                  <div className="text-[11px] text-[#475569] mt-0.5">{h.captured} paid · {h.failed} fail</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TOPIC 6: FAILURES & PAYMENT RAILS */}
      {topic === 'FAILURES_METHODS_DEEP' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card space-y-3">
            <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Payment Method Authorization Audit</span>
            </h3>
            {methods.map((m) => {
              const rate = m.attempts > 0 ? ((m.captured / m.attempts) * 100).toFixed(1) : '0.0';
              return (
                <div key={m.method} className="p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200/80 flex items-center justify-between tabular-nums">
                  <div>
                    <div className="font-bold uppercase text-[#1e1b4b]">{m.method}</div>
                    <div className="text-xs text-[#475569]">{m.captured} captured / {m.attempts} total ({m.failed} failed)</div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-emerald-700">₹{Math.round(m.revenue).toLocaleString('en-IN')}</div>
                    <div className="text-xs font-bold text-[#6d28d9]">{rate}% Auth Rate</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card space-y-3">
            <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>Razorpay Decline Root Causes</span>
            </h3>
            {failureReasons.map((f, i) => (
              <div key={i} className="p-3 rounded-xl bg-rose-50/40 border border-rose-200/60 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#1e1b4b]">{f.reason}</span>
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold tabular-nums shrink-0">{f.count} declines</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TOPIC 7: STRATEGY SIMULATOR & UTM AUDIT */}
      {topic === 'SIMULATOR_DEEP' && (
        <div className="space-y-5">
          <StrategySimulatorCard kpis={kpis} campaigns={campaigns} attributionMix={attributionMix} />
          <div className="bg-white rounded-2xl border border-[#eef0f6] p-5 shadow-theme-card">
            <h3 className="text-[16px] font-bold text-[#1e1b4b] flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Complete UTM Attribution Coverage Breakdown</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {attributionMix.map((a) => (
                <div key={a.status} className="p-3.5 rounded-xl bg-[#f8fafc] border border-slate-200/80 tabular-nums">
                  <div className="text-[11px] font-bold text-[#6d28d9] truncate">{a.status}</div>
                  <div className="text-lg font-bold text-[#1e1b4b] mt-1">₹{Math.round(a.revenue).toLocaleString('en-IN')}</div>
                  <div className="text-xs text-[#475569]">{a.captured} paid / {a.journeys} leads</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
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
