'use client';

import React, { useEffect, useState } from 'react';
import { themeLabApi } from '../../lib/api';
import {
  X,
  Play,
  Video,
  ExternalLink,
  Copy,
  Check,
  Loader2,
  TrendingUp,
  Film,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';

export interface PlayableAdSummary {
  ad_id: string;
  ad_name: string;
  campaign_name?: string;
  adset_name?: string;
  thumbnail_url?: string;
  effective_status?: string;
  quality_ranking?: string;
  conversion_rate_ranking?: string;
  spend?: number;
  impressions?: number;
  clicks?: number;
  ctr?: number;
  cpc?: number;
  video_plays?: number;
  video_p25?: number;
  video_p50?: number;
  video_p75?: number;
  video_p100?: number;
  thruplays?: number;
  captured?: number;
  failed_only?: number;
  revenue?: number;
  roas?: number;
}

interface MetaVideoPlayerModalProps {
  ad: PlayableAdSummary | null;
  onClose: () => void;
}

export const MetaVideoPlayerModal: React.FC<MetaVideoPlayerModalProps> = ({ ad, onClose }) => {
  const [media, setMedia] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'native' | 'preview'>('native');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!ad?.ad_id) {
      setMedia(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setViewMode('native');
    setMedia(null);

    themeLabApi
      .getMetaAdMedia(ad.ad_id)
      .then((res) => {
        if (cancelled) return;
        setMedia(res);
        if (!res?.videoUrl && res?.embedVideoSrc) {
          setViewMode('native');
        } else if (!res?.videoUrl && !res?.imageUrl && res?.previewIframeSrc) {
          setViewMode('preview');
        }
      })
      .catch((err: any) => {
        if (!cancelled) setError(err?.message || 'Unable to fetch Meta creative media');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [ad?.ad_id]);

  useEffect(() => {
    if (!ad) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ad, onClose]);

  if (!ad) return null;

  const roas = Number(ad.roas || 0);
  const spend = Number(ad.spend || 0);
  const revenue = Number(ad.revenue || 0);
  const plays = Number(ad.video_plays || 0);
  const p25 = Number(ad.video_p25 || 0);
  const p50 = Number(ad.video_p50 || 0);
  const p75 = Number(ad.video_p75 || 0);
  const p100 = Number(ad.video_p100 || 0);
  const thruplays = Number(ad.thruplays || 0);
  const hookPct = plays > 0 ? ((thruplays / plays) * 100).toFixed(1) : '0.0';
  const holdPct = p25 > 0 ? ((p50 / p25) * 100).toFixed(1) : '0.0';

  const retentionSteps = [
    { label: '3s Video Plays', val: plays, pct: 100, color: 'from-[#6d28d9] to-[#8b5cf6]' },
    { label: '25% Watched', val: p25, pct: plays > 0 ? Math.min(100, (p25 / plays) * 100) : 0, color: 'from-[#2563eb] to-[#38bdf8]' },
    { label: '50% Watched (Hold)', val: p50, pct: plays > 0 ? Math.min(100, (p50 / plays) * 100) : 0, color: 'from-[#0891b2] to-[#22d3ee]' },
    { label: '75% Watched', val: p75, pct: plays > 0 ? Math.min(100, (p75 / plays) * 100) : 0, color: 'from-[#059669] to-[#34d399]' },
    { label: '100% Complete', val: p100, pct: plays > 0 ? Math.min(100, (p100 / plays) * 100) : 0, color: 'from-[#d97706] to-[#fbbf24]' },
    { label: 'ThruPlay (15s+)', val: thruplays, pct: plays > 0 ? Math.min(100, (thruplays / plays) * 100) : 0, color: 'from-[#db2777] to-[#f472b6]' },
  ];

  const handleCopyBrief = async () => {
    const lines = [
      `CREATIVE BRIEF — ${ad.ad_name}`,
      `Campaign: ${ad.campaign_name || '—'}`,
      `Performance: ${roas.toFixed(2)}x ROAS | ₹${Math.round(revenue).toLocaleString('en-IN')} Rev / ₹${Math.round(spend).toLocaleString('en-IN')} Spend | ${ad.captured || 0} Paid Buyers`,
      `Hook Stats: ${plays.toLocaleString('en-IN')} Plays · ${thruplays.toLocaleString('en-IN')} ThruPlays (${hookPct}% Hook Rate) · ${holdPct}% Hold (25→50%)`,
      media?.headline ? `Headline: ${media.headline}` : '',
      media?.adCopy ? `Ad Copy: ${media.adCopy}` : '',
      media?.videoUrl ? `MP4 Source: ${media.videoUrl}` : '',
      media?.previewShareableLink ? `Meta Share Link: ${media.previewShareableLink}` : '',
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const poster = media?.posterUrl || ad.thumbnail_url || undefined;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-5xl max-h-[92vh] rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-[#f8f7ff] via-white to-[#f0fdf4] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-[#ede9fe] text-[#6d28d9]">
                <Film className="w-3 h-3" /> Meta Creative Studio
              </span>
              {media?.durationSec ? (
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-100 text-slate-700 tabular-nums">
                  {Math.floor(media.durationSec / 60)}:{String(media.durationSec % 60).padStart(2, '0')}
                </span>
              ) : null}
              <span
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold border ${
                  roas >= 1.25
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : roas >= 0.9
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {roas.toFixed(2)}x ROAS
              </span>
            </div>
            <h3 className="text-[16px] font-bold text-[#1e1b4b] truncate mt-1" title={ad.ad_name}>
              {ad.ad_name}
            </h3>
            <p className="text-xs text-[#475569] truncate">
              {ad.campaign_name || 'Meta Campaign'} {ad.adset_name ? `· ${ad.adset_name}` : ''} · Ad ID {ad.ad_id}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyBrief}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-xs font-semibold transition-all shadow-xs"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied Brief' : 'Copy Team Brief'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close video player"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Live Video Player / Creative Stage */}
          <div className="lg:col-span-6 bg-[#0b1020] p-5 flex flex-col items-center justify-center relative min-h-[380px]">
            {loading ? (
              <div className="flex flex-col items-center gap-3 text-slate-300">
                <Loader2 className="w-8 h-8 animate-spin text-[#a78bfa]" />
                <div className="text-xs font-medium">Fetching live video stream via Meta Token...</div>
              </div>
            ) : viewMode === 'preview' && media?.previewIframeSrc ? (
              <iframe
                src={media.previewIframeSrc}
                title={ad.ad_name}
                className="w-full h-[500px] rounded-xl bg-white border border-slate-700"
                allowFullScreen
              />
            ) : media?.videoUrl ? (
              <video
                key={media.videoUrl}
                src={media.videoUrl}
                poster={poster}
                controls
                autoPlay
                playsInline
                preload="metadata"
                className="w-full max-h-[500px] rounded-xl bg-black shadow-2xl object-contain"
              />
            ) : media?.embedVideoSrc ? (
              <iframe
                key={media.embedVideoSrc}
                src={media.embedVideoSrc}
                title={ad.ad_name}
                className="w-full max-w-[340px] h-[520px] rounded-xl bg-black border border-slate-700 shadow-2xl"
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                allowFullScreen
              />
            ) : media?.imageUrl || poster ? (
              <div className="relative flex flex-col items-center gap-3">
                <img
                  src={media?.imageUrl || poster}
                  alt={ad.ad_name}
                  className="max-h-[440px] rounded-xl object-contain border border-slate-700/60 shadow-xl"
                />
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800/90 text-slate-200 text-[11px] font-medium">
                  <ImageIcon className="w-3.5 h-3.5 text-violet-300" />
                  <span>{media?.mediaType === 'IMAGE' ? 'Static Image Creative' : 'Video source unavailable — showing creative preview'}</span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 text-slate-400 text-center px-6">
                <Video className="w-10 h-10 text-violet-400" />
                <p className="text-xs font-medium text-slate-200">
                  {error || 'Meta preview unavailable for this ad ID'}
                </p>
              </div>
            )}

            {/* Player Action Strip */}
            <div className="mt-4 w-full flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-1.5">
                {media?.videoUrl && (
                  <button
                    type="button"
                    onClick={() => setViewMode('native')}
                    className={`px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1 ${
                      viewMode === 'native' ? 'bg-[#7c3aed] text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    <Play className="w-3 h-3" /> HD MP4 Player
                  </button>
                )}
                {media?.previewIframeSrc && (
                  <button
                    type="button"
                    onClick={() => setViewMode('preview')}
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      viewMode === 'preview' ? 'bg-[#7c3aed] text-white' : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Meta Ad Frame
                  </button>
                )}
              </div>

              {media?.previewShareableLink && (
                <a
                  href={media.previewShareableLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-violet-200 font-semibold transition-colors"
                >
                  <span>Open Meta Share Link</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          {/* Right: Hook Telemetry, Revenue & Ad Copy */}
          <div className="lg:col-span-6 p-5 space-y-5 bg-white">
            {/* Revenue & ROAS Grid */}
            <div className="grid grid-cols-3 gap-2.5 tabular-nums">
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/70">
                <div className="text-[11px] font-medium text-emerald-800">Attributed Rev</div>
                <div className="text-base font-bold text-emerald-700 mt-0.5">
                  ₹{Math.round(revenue).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] font-medium text-[#475569]">Ad Spend</div>
                <div className="text-base font-bold text-[#0f172a] mt-0.5">
                  ₹{Math.round(spend).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-violet-50/70 border border-violet-200/70">
                <div className="text-[11px] font-medium text-[#5b21b6]">Paid / Failed</div>
                <div className="text-base font-bold text-[#6d28d9] mt-0.5">
                  {ad.captured || 0} <span className="text-xs font-semibold text-rose-600">({ad.failed_only || 0} fail)</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] font-medium text-[#475569]">CTR / CPC</div>
                <div className="text-sm font-bold text-[#1e1b4b] mt-0.5">
                  {ad.ctr || 0}% · ₹{ad.cpc || 0}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] font-medium text-[#475569]">Hook Rate (Thru)</div>
                <div className="text-sm font-bold text-[#1e1b4b] mt-0.5">{hookPct}%</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-[11px] font-medium text-[#475569]">Hold (25→50%)</div>
                <div className="text-sm font-bold text-[#1e1b4b] mt-0.5">{holdPct}%</div>
              </div>
            </div>

            {/* Retention Funnel */}
            <div className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1e1b4b] flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#7c3aed]" />
                  Video Hook &amp; Retention Funnel
                </span>
                <span className="text-[11px] font-semibold text-[#475569] tabular-nums">
                  {Number(ad.impressions || 0).toLocaleString('en-IN')} Impr · {ad.clicks || 0} Clicks
                </span>
              </div>
              {retentionSteps.map((st) => (
                <div key={st.label} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="font-semibold text-[#334155]">{st.label}</span>
                    <span className="font-bold text-[#1e1b4b]">
                      {st.val.toLocaleString('en-IN')} ({st.pct.toFixed(1)}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200/70 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${st.color}`}
                      style={{ width: `${Math.max(st.val > 0 ? 4 : 0, st.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Live Meta Ad Copy & Replication Note */}
            {(media?.headline || media?.adCopy) && (
              <div className="p-4 rounded-xl bg-violet-50/40 border border-violet-200/70 space-y-1.5">
                <div className="text-xs font-bold text-[#5b21b6] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" /> Live Meta Creative Copy &amp; Hook Context
                </div>
                {media.headline && (
                  <div className="text-xs font-semibold text-[#1e1b4b]">Headline: {media.headline}</div>
                )}
                {media.adCopy && (
                  <p className="text-xs text-[#334155] whitespace-pre-line leading-relaxed max-h-28 overflow-y-auto">
                    {media.adCopy}
                  </p>
                )}
                {media.cta && (
                  <span className="inline-block mt-1 px-2 py-0.5 rounded bg-white border border-violet-200 text-[10.5px] font-bold text-[#6d28d9]">
                    CTA: {media.cta}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
