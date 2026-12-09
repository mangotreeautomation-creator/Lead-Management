'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { themeLabApi } from '../../lib/api';
import { PlayableAdSummary } from './MetaVideoPlayerModal';
import {
  X,
  Play,
  Loader2,
  Target,
  Layers,
  Film,
  Users,
  TrendingUp,
  IndianRupee,
  MousePointerClick,
  CheckCircle2,
  XCircle,
} from 'lucide-react';

interface CampaignOverviewModalProps {
  campaignId: string | null;
  campaignName?: string;
  startDate?: string;
  endDate?: string;
  onClose: () => void;
  onPlayAd: (ad: PlayableAdSummary) => void;
}

export const CampaignOverviewModal: React.FC<CampaignOverviewModalProps> = ({
  campaignId,
  campaignName,
  startDate,
  endDate,
  onClose,
  onPlayAd,
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'adsets' | 'ads' | 'journeys'>('overview');

  useEffect(() => {
    if (!campaignId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setActiveTab('overview');

    themeLabApi
      .getCampaignOverview(campaignId, { excludeTests: true, startDate, endDate })
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Failed to load campaign overview');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [campaignId, startDate, endDate]);

  useEffect(() => {
    if (!campaignId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [campaignId, onClose]);

  const c = data?.campaign || {};
  const dailySeries: any[] = data?.dailySeries || [];
  const adsets: any[] = data?.adsets || [];
  const ads: any[] = data?.ads || [];
  const placements: any[] = data?.placements || [];
  const funnels: any[] = data?.funnels || [];
  const recentJourneys: any[] = data?.recentJourneys || [];

  const maxDailyVal = useMemo(
    () => Math.max(1, ...dailySeries.map((d) => Math.max(Number(d.spend || 0), Number(d.revenue || 0)))),
    [dailySeries],
  );

  if (!campaignId) return null;

  const roas = Number(c.roas || 0);
  const netProfit = Number(c.net_profit || 0);
  const verdict =
    roas >= 1.15
      ? { label: 'Profitable Scale', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
      : roas >= 0.85
        ? { label: 'Near Break-Even', cls: 'bg-amber-50 text-amber-800 border-amber-200' }
        : { label: 'Optimization Needed', cls: 'bg-rose-50 text-rose-700 border-rose-200' };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-6xl max-h-[92vh] rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-[#f8f7ff] via-white to-[#ecfdf5] flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#ede9fe] text-[#6d28d9]">
                <Target className="w-3 h-3" /> Campaign Deep Overview
              </span>
              {c.objective && (
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-slate-100 text-slate-700">
                  {c.objective}
                </span>
              )}
              <span className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${verdict.cls}`}>
                {verdict.label} · {roas.toFixed(2)}x ROAS
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums ${
                  netProfit >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                Net {netProfit >= 0 ? '+' : '-'}₹{Math.abs(Math.round(netProfit)).toLocaleString('en-IN')}
              </span>
            </div>
            <h2 className="text-lg font-bold text-[#1e1b4b] truncate mt-1">
              {c.campaign_name || campaignName || campaignId}
            </h2>
            <p className="text-xs text-[#475569] tabular-nums">
              Campaign ID: <span className="font-mono">{campaignId}</span> · {c.adset_count || 0} Ad Sets · {c.ad_count || 0} Creatives
              {c.first_date ? ` · ${c.first_date} to ${c.last_date}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close campaign overview"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#f8fafc]/60">
          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-slate-500">
              <Loader2 className="w-8 h-8 animate-spin text-[#7c3aed]" />
              <span className="text-xs font-medium">Loading full campaign performance, ad sets, creatives &amp; buyers...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">{error}</div>
          ) : (
            <>
              {/* Top 5 KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 tabular-nums">
                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-[11px] font-medium text-[#475569] flex items-center gap-1">
                    <IndianRupee className="w-3.5 h-3.5 text-[#7c3aed]" /> Meta Spend
                  </div>
                  <div className="text-xl font-bold text-[#1e1b4b] mt-1">
                    ₹{Math.round(Number(c.spend || 0)).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10.5px] text-[#475569] mt-0.5">
                    {Number(c.impressions || 0).toLocaleString('en-IN')} Impr · ₹{c.cpm || 0} CPM
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-[11px] font-medium text-[#475569] flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-600" /> Attributed Rev
                  </div>
                  <div className="text-xl font-bold text-emerald-700 mt-1">
                    ₹{Math.round(Number(c.revenue || 0)).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10.5px] text-[#475569] mt-0.5">
                    {roas.toFixed(2)}x ROAS · ₹{Math.round(Number(c.aov || 0)).toLocaleString('en-IN')} AOV
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-[11px] font-medium text-[#475569] flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-blue-600" /> Paid Buyers &amp; CPA
                  </div>
                  <div className="text-xl font-bold text-[#1e1b4b] mt-1">
                    {c.captured || 0}{' '}
                    <span className="text-xs font-semibold text-rose-600">({c.failed_only || 0} fail)</span>
                  </div>
                  <div className="text-[10.5px] text-[#475569] mt-0.5">
                    ₹{Math.round(Number(c.cpa || 0)).toLocaleString('en-IN')} CPA · {c.upgraded || 0} Upgrades
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-[11px] font-medium text-[#475569] flex items-center gap-1">
                    <MousePointerClick className="w-3.5 h-3.5 text-amber-600" /> Clicks &amp; CTR
                  </div>
                  <div className="text-xl font-bold text-[#1e1b4b] mt-1">
                    {Number(c.clicks || 0).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10.5px] text-[#475569] mt-0.5">
                    {c.ctr || 0}% CTR · ₹{c.cpc || 0} CPC
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="text-[11px] font-medium text-[#475569] flex items-center gap-1">
                    <Film className="w-3.5 h-3.5 text-rose-600" /> Video Plays &amp; ThruPlay
                  </div>
                  <div className="text-xl font-bold text-[#1e1b4b] mt-1">
                    {Number(c.video_plays || 0).toLocaleString('en-IN')}
                  </div>
                  <div className="text-[10.5px] text-[#475569] mt-0.5">
                    {Number(c.thruplays || 0).toLocaleString('en-IN')} ThruPlays (
                    {c.video_plays > 0 ? ((c.thruplays / c.video_plays) * 100).toFixed(1) : '0.0'}%)
                  </div>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
                {[
                  { id: 'overview', label: 'Daily Trend & Placements', icon: TrendingUp },
                  { id: 'ads', label: `Playable Creatives (${ads.length})`, icon: Film },
                  { id: 'adsets', label: `Ad Sets (${adsets.length})`, icon: Layers },
                  { id: 'journeys', label: `Customer Journeys (${recentJourneys.length})`, icon: Users },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                        active
                          ? 'bg-[#7c3aed] text-white shadow-xs'
                          : 'bg-white text-[#334155] border border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: Overview */}
              {activeTab === 'overview' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 bg-white p-4 rounded-xl border border-slate-200/80 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-xs font-bold text-[#1e1b4b]">Daily Spend vs Attributed Revenue</h4>
                      <div className="flex items-center gap-3 text-[11px] font-semibold">
                        <span className="flex items-center gap-1 text-[#7c3aed]">
                          <span className="w-2.5 h-2.5 rounded-xs bg-[#7c3aed]" /> Spend
                        </span>
                        <span className="flex items-center gap-1 text-emerald-700">
                          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Revenue
                        </span>
                      </div>
                    </div>

                    {dailySeries.length === 0 ? (
                      <div className="py-12 text-center text-xs text-slate-500">No daily data for selected dates.</div>
                    ) : (
                      <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 tabular-nums">
                        {dailySeries.map((d) => (
                          <div key={d.date} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                            <span className="col-span-2 font-mono text-[#475569]">{d.date.slice(5)}</span>
                            <div className="col-span-6 space-y-1">
                              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-[#7c3aed] rounded-full"
                                  style={{ width: `${Math.max(2, (d.spend / maxDailyVal) * 100)}%` }}
                                />
                              </div>
                              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 rounded-full"
                                  style={{ width: `${Math.max(d.revenue > 0 ? 2 : 0, (d.revenue / maxDailyVal) * 100)}%` }}
                                />
                              </div>
                            </div>
                            <div className="col-span-4 text-right font-semibold">
                              <span className="text-emerald-700">₹{Math.round(d.revenue).toLocaleString('en-IN')}</span>
                              <span className="text-slate-400"> / </span>
                              <span className="text-[#475569]">₹{Math.round(d.spend).toLocaleString('en-IN')}</span>
                              <span className="ml-1.5 text-[10px] font-bold text-[#6d28d9]">({d.roas}x)</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-5 space-y-4">
                    <div className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5">
                      <h4 className="text-xs font-bold text-[#1e1b4b]">Top Placements</h4>
                      {placements.length === 0 ? (
                        <div className="text-xs text-slate-500">No placement attribution records.</div>
                      ) : (
                        <div className="space-y-1.5 max-h-[150px] overflow-y-auto text-xs tabular-nums">
                          {placements.slice(0, 6).map((p) => (
                            <div key={p.placement} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-none">
                              <span className="font-medium text-[#1e1b4b] truncate pr-2">{p.placement.replace(/_/g, ' ')}</span>
                              <span className="font-semibold shrink-0">
                                {p.captured}/{p.journeys} Paid ·{' '}
                                <span className="text-emerald-700">₹{Math.round(p.revenue).toLocaleString('en-IN')}</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-white p-4 rounded-xl border border-slate-200/80 space-y-2.5">
                      <h4 className="text-xs font-bold text-[#1e1b4b]">Landing Funnels</h4>
                      {funnels.length === 0 ? (
                        <div className="text-xs text-slate-500">No funnel records.</div>
                      ) : (
                        <div className="space-y-1.5 text-xs tabular-nums">
                          {funnels.map((f) => (
                            <div key={f.funnel} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-none">
                              <span className="font-mono font-semibold text-[#6d28d9]">/{f.funnel}</span>
                              <span className="font-semibold">
                                {f.captured}/{f.journeys} Paid ·{' '}
                                <span className="text-emerald-700">₹{Math.round(f.revenue).toLocaleString('en-IN')}</span>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Playable Creatives */}
              {activeTab === 'ads' && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {ads.map((ad) => {
                    const adRoas = Number(ad.roas || 0);
                    return (
                      <button
                        key={ad.ad_id}
                        type="button"
                        onClick={() => onPlayAd(ad)}
                        className="text-left p-4 rounded-xl bg-white border border-slate-200/80 hover:border-violet-400 hover:shadow-md transition-all group space-y-3"
                      >
                        <div className="flex items-start gap-3">
                          <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-900 flex items-center justify-center">
                            {ad.thumbnail_url ? (
                              <img src={ad.thumbnail_url} alt={ad.ad_name} className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform" />
                            ) : (
                              <Film className="w-6 h-6 text-violet-300" />
                            )}
                            <span className="absolute inset-0 bg-black/35 group-hover:bg-black/20 flex items-center justify-center transition-colors">
                              <span className="w-7 h-7 rounded-full bg-white/95 text-[#6d28d9] flex items-center justify-center shadow-md">
                                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                              </span>
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                                adRoas >= 1.25
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : adRoas >= 0.85
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {adRoas.toFixed(2)}x ROAS · Watch Video
                            </span>
                            <div className="text-xs font-bold text-[#1e1b4b] truncate mt-1">{ad.ad_name}</div>
                            <div className="text-[11px] text-[#475569] truncate">{ad.adset_name}</div>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px] tabular-nums">
                          <div>
                            <div className="text-[#475569]">Rev</div>
                            <div className="font-bold text-emerald-700">₹{Math.round(ad.revenue || 0).toLocaleString('en-IN')}</div>
                          </div>
                          <div>
                            <div className="text-[#475569]">Spend</div>
                            <div className="font-bold text-[#0f172a]">₹{Math.round(ad.spend || 0).toLocaleString('en-IN')}</div>
                          </div>
                          <div>
                            <div className="text-[#475569]">ThruPlays</div>
                            <div className="font-bold text-[#6d28d9]">{Number(ad.thruplays || 0).toLocaleString('en-IN')}</div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: Ad Sets */}
              {activeTab === 'adsets' && (
                <div className="bg-white rounded-xl border border-slate-200/80 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Ad Set</th>
                        <th className="py-3 px-4 text-right">Spend</th>
                        <th className="py-3 px-4 text-right">Impressions</th>
                        <th className="py-3 px-4 text-right">Clicks (CTR)</th>
                        <th className="py-3 px-4 text-right">Paid / Failed</th>
                        <th className="py-3 px-4 text-right">Revenue</th>
                        <th className="py-3 px-4 text-right">ROAS</th>
                        <th className="py-3 px-4 text-right">CPA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {adsets.map((a) => (
                        <tr key={a.adset_id} className="hover:bg-[#f5f3ff]/40">
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-[#1e1b4b]">{a.adset_name}</div>
                            <div className="text-[10.5px] font-mono text-[#475569]">{a.adset_id}</div>
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold">₹{Math.round(a.spend).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-4 text-right text-[#334155]">{Number(a.impressions || 0).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-4 text-right text-[#334155]">{a.clicks} ({a.ctr}%)</td>
                          <td className="py-2.5 px-4 text-right font-semibold">
                            <span className="text-emerald-700">{a.captured}</span> / <span className="text-rose-600">{a.failed_only}</span>
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-emerald-700">₹{Math.round(a.revenue).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 px-4 text-right font-bold text-[#6d28d9]">{Number(a.roas || 0).toFixed(2)}x</td>
                          <td className="py-2.5 px-4 text-right">{a.cpa > 0 ? `₹${Math.round(a.cpa).toLocaleString('en-IN')}` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* TAB 4: Customer Journeys */}
              {activeTab === 'journeys' && (
                <div className="bg-white rounded-xl border border-slate-200/80 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Ad Creative</th>
                        <th className="py-3 px-4">Funnel / Placement</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {recentJourneys.map((j) => (
                        <tr key={j.id || j.journey_key} className="hover:bg-[#f5f3ff]/40">
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-[#1e1b4b]">{j.customer_name}</div>
                            <div className="text-[10.5px] text-[#475569]">{j.phone_number || j.email_id || '—'}</div>
                          </td>
                          <td className="py-2.5 px-4 max-w-[240px] truncate text-[#334155]">
                            {j.meta_ad_name || j.meta_adset_name || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-[#475569]">
                            /{j.landing_funnel || 'direct'} · {j.placement || 'Unknown'}
                          </td>
                          <td className="py-2.5 px-4">
                            {j.final_status === 'CAPTURED' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10.5px] font-bold">
                                <CheckCircle2 className="w-3 h-3" /> Captured
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10.5px] font-bold">
                                <XCircle className="w-3 h-3" /> Failed
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-emerald-700">
                            ₹{Math.round(Number(j.revenue_inr || 0)).toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
