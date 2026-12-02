'use client';

import React, { useMemo } from 'react';
import { Calendar, Clock } from 'lucide-react';

interface TimingStrategyGridProps {
  dowSummary: any[];
  hourlyTrend: any[];
}

const DOW_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const TimingStrategyGrid: React.FC<TimingStrategyGridProps> = ({
  dowSummary,
  hourlyTrend,
}) => {
  const days = useMemo(() => {
    const map = new Map<number, any>();
    for (const r of dowSummary || []) map.set(Number(r.dow), r);
    // Display Mon..Sun order for business strategy clarity
    const order = [1, 2, 3, 4, 5, 6, 0];
    return order.map((dow) => {
      const hit = map.get(dow);
      const captured = Number(hit?.captured || 0);
      const failed = Number(hit?.failed || 0);
      const revenue = Number(hit?.revenue || 0);
      const total = captured + failed;
      return {
        dow,
        label: DOW_LABELS[dow],
        captured,
        failed,
        revenue,
        authPct: total > 0 ? (captured / total) * 100 : 0,
      };
    });
  }, [dowSummary]);

  const maxDayRev = Math.max(1, ...days.map((d) => d.revenue));
  const bestDay = [...days].sort((a, b) => b.revenue - a.revenue)[0];

  const hours = useMemo(() => {
    const map = new Map<number, any>();
    for (const h of hourlyTrend || []) map.set(Number(h.hour), h);
    return Array.from({ length: 24 }, (_, hr) => {
      const hit = map.get(hr);
      return {
        hour: hr,
        captured: Number(hit?.captured || 0),
        failed: Number(hit?.failed || 0),
        revenue: Number(hit?.revenue || 0),
      };
    });
  }, [hourlyTrend]);

  const maxHourRev = Math.max(1, ...hours.map((h) => h.revenue));
  const topHours = [...hours].sort((a, b) => b.revenue - a.revenue).slice(0, 3);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
      {/* Left: Day-of-Week Ad Dayparting & Revenue Concentration */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 pb-2">
          <div>
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#7c3aed]" />
              <span>Day-of-Week Budget Dayparting (IST)</span>
            </h3>
            <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
              Weekday captured revenue &amp; auth rate — boost ad caps on top-converting days
            </p>
          </div>
          {bestDay && (
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
              Peak: {bestDay.label} (₹{Math.round(bestDay.revenue / 1000)}k)
            </span>
          )}
        </div>

        <div className="h-[195px] flex items-end justify-between gap-3 px-2 pt-6 pb-2">
          {days.map((d) => {
            const hPct = Math.max(12, Math.round((d.revenue / maxDayRev) * 100));
            const isPeak = d.dow === bestDay?.dow;
            return (
              <div
                key={d.dow}
                title={`${d.label}: ₹${Math.round(d.revenue).toLocaleString('en-IN')} · ${d.captured} Paid / ${d.failed} Failed (${d.authPct.toFixed(0)}% Auth)`}
                className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
              >
                <span
                  className={`mb-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                    isPeak ? 'bg-violet-100 text-[#6d28d9]' : 'bg-slate-100 text-[#334155]'
                  }`}
                >
                  ₹{(d.revenue / 1000).toFixed(0)}k
                </span>
                <div className="w-full max-w-[40px] h-[126px] flex items-end justify-center">
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      isPeak
                        ? 'bg-gradient-to-b from-[#6d28d9] via-[#7c3aed] to-[#a78bfa]'
                        : d.revenue >= maxDayRev * 0.7
                          ? 'bg-gradient-to-b from-[#059669] to-[#6ee7b7]'
                          : 'bg-gradient-to-b from-[#2563eb] to-[#93c5fd]'
                    } group-hover:brightness-110`}
                    style={{ height: `${hPct}%` }}
                  />
                </div>
                <span className="mt-2 text-[11.5px] font-bold text-[#1e1b4b]">{d.label}</span>
              </div>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#334155] tabular-nums">
          <span>
            Mon + Thu Combined: ₹{Math.round(((days.find((d) => d.dow === 1)?.revenue || 0) + (days.find((d) => d.dow === 4)?.revenue || 0))).toLocaleString('en-IN')}
          </span>
          <span>Hover bar for Paid/Failed Auth %</span>
        </div>
      </div>

      {/* Right: 24-Hour IST Conversion Curve */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 pb-2">
          <div>
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#059669]" />
              <span>24-Hour IST Checkout &amp; Bid Window</span>
            </h3>
            <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
              Peak buyer hours in IST for automated Meta bid rules &amp; AI callback scheduling
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-2">
          {topHours.map((h, i) => (
            <span
              key={h.hour}
              className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[11px] font-bold tabular-nums"
            >
              #{i + 1} Peak: {String(h.hour).padStart(2, '0')}:00 IST (₹{Math.round(h.revenue).toLocaleString('en-IN')})
            </span>
          ))}
        </div>

        <div className="h-[168px] flex items-end justify-between gap-1 px-1 pt-4">
          {hours.map((h) => {
            const hPct = h.revenue > 0 ? Math.max(8, Math.round((h.revenue / maxHourRev) * 100)) : 2;
            const isTop = topHours.some((t) => t.hour === h.hour);
            return (
              <div
                key={h.hour}
                title={`${String(h.hour).padStart(2, '0')}:00 IST · ₹${Math.round(h.revenue).toLocaleString('en-IN')} · ${h.captured} Paid, ${h.failed} Failed`}
                className="flex-1 h-full flex flex-col items-center justify-end group cursor-pointer"
              >
                <div className="w-full h-[132px] flex items-end justify-center">
                  <div
                    className={`w-full rounded-t-sm transition-all ${
                      h.revenue === 0
                        ? 'bg-slate-100'
                        : isTop
                          ? 'bg-gradient-to-b from-[#6d28d9] to-[#8b5cf6]'
                          : 'bg-gradient-to-b from-[#059669] to-[#6ee7b7]'
                    } group-hover:brightness-110`}
                    style={{ height: `${hPct}%` }}
                  />
                </div>
                <span className="mt-1.5 text-[9.5px] font-semibold text-[#475569] tabular-nums">
                  {h.hour % 3 === 0 ? `${String(h.hour).padStart(2, '0')}` : ''}
                </span>
              </div>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#334155]">
          <span>Top 3 Hours Highlighted in Violet</span>
          <span>Optimal AI Voice Window: 10:00 – 20:00 IST</span>
        </div>
      </div>
    </div>
  );
};
