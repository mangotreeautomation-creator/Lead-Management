'use client';

import React, { useState, useMemo } from 'react';
import { CreditCard, ShieldAlert } from 'lucide-react';

interface MethodRow {
  method: string;
  attempts: number;
  captured: number;
  failed: number;
  revenue: number;
}

interface FailureRow {
  reason: string;
  count: number;
}

interface HourlyRow {
  hour: number;
  captured: number;
  failed: number;
  revenue: number;
}

interface RazorpayMethodFailureGridProps {
  methods: MethodRow[];
  failureReasons: FailureRow[];
  hourlyTrend: HourlyRow[];
  selectedMethod?: string;
  onSelectMethod?: (method: string) => void;
}

export const RazorpayMethodFailureGrid: React.FC<RazorpayMethodFailureGridProps> = ({
  methods,
  failureReasons,
  hourlyTrend,
  selectedMethod = 'ALL',
  onSelectMethod,
}) => {
  const [methodMetric, setMethodMetric] = useState<'revenue' | 'rate'>('revenue');
  const [rightTab, setRightTab] = useState<'failures' | 'hourly'>('failures');

  const topMethods = useMemo(() => (methods || []).slice(0, 5), [methods]);
  const maxMethodVal = Math.max(
    1,
    ...topMethods.map((m) =>
      methodMetric === 'revenue'
        ? Number(m.revenue || 0)
        : m.attempts > 0
          ? (m.captured / m.attempts) * 100
          : 0,
    ),
  );

  const maxFailCount = Math.max(1, ...(failureReasons || []).map((f) => Number(f.count || 0)));
  const totalFailSum = (failureReasons || []).reduce((s, f) => s + Number(f.count || 0), 0);

  const hourBuckets = useMemo(() => {
    const map = new Map<number, HourlyRow>();
    for (const h of hourlyTrend || []) {
      map.set(Number(h.hour), h);
    }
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

  const maxHourVol = Math.max(1, ...hourBuckets.map((h) => h.captured + h.failed));
  const peakHour = [...hourBuckets].sort((a, b) => b.revenue - a.revenue)[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* LEFT CARD: Payment Method Mix & Auth Success Rate */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 pb-2">
          <div>
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#7c3aed]" />
              <span>Payment Rail &amp; Auth Mix</span>
            </h3>
            <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
              Click any payment method column to filter ledger transactions below
            </p>
          </div>

          <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setMethodMetric('revenue')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                methodMetric === 'revenue'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Revenue
            </button>
            <button
              type="button"
              onClick={() => setMethodMetric('rate')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                methodMetric === 'rate'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Auth %
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mb-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {topMethods.slice(0, 4).map((m) => {
            const auth = m.attempts > 0 ? ((m.captured / m.attempts) * 100).toFixed(0) : '0';
            const isSelected = selectedMethod.toLowerCase() === m.method.toLowerCase();
            return (
              <button
                key={`pill-${m.method}`}
                type="button"
                onClick={() => onSelectMethod?.(isSelected ? 'ALL' : m.method)}
                className={`text-left px-2.5 py-1.5 rounded-xl border transition-all tabular-nums ${
                  isSelected
                    ? 'bg-violet-50 border-[#7c3aed] ring-1 ring-[#7c3aed]/30'
                    : 'bg-[#f8fafc] border-slate-200/70 hover:border-violet-200'
                }`}
              >
                <div className="text-[10.5px] font-bold uppercase text-[#1e1b4b]">{m.method}</div>
                <div className="text-xs font-bold text-emerald-700 mt-0.5">
                  {auth}% <span className="text-[#475569] font-medium">({m.captured}/{m.attempts})</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Gradient Columns */}
        <div className="h-[190px] flex items-end justify-around gap-4 px-2 pt-5 pb-2">
          {topMethods.map((m, idx) => {
            const rate = m.attempts > 0 ? (m.captured / m.attempts) * 100 : 0;
            const rawVal = methodMetric === 'revenue' ? Number(m.revenue || 0) : rate;
            const heightPct = Math.max(14, Math.round((rawVal / maxMethodVal) * 100));
            const isSelected = selectedMethod.toLowerCase() === m.method.toLowerCase();
            const isTop = idx === 0;

            return (
              <button
                key={m.method}
                type="button"
                onClick={() => onSelectMethod?.(isSelected ? 'ALL' : m.method)}
                className="flex-1 flex flex-col items-center justify-end h-full group cursor-pointer"
              >
                <span
                  className={`mb-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums ${
                    rate >= 75
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-800'
                  }`}
                >
                  {methodMetric === 'revenue'
                    ? `₹${Number(m.revenue || 0) >= 1000 ? `${(Number(m.revenue || 0) / 1000).toFixed(1)}k` : Math.round(m.revenue || 0)}`
                    : `${rate.toFixed(1)}%`}
                </span>
                <div className="w-full max-w-[54px] h-[120px] flex items-end justify-center">
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      isTop
                        ? 'bg-gradient-to-b from-[#6d28d9] via-[#7c3aed] to-[#a78bfa]'
                        : rate >= 75
                          ? 'bg-gradient-to-b from-[#059669] to-[#6ee7b7]'
                          : 'bg-gradient-to-b from-[#2563eb] to-[#93c5fd]'
                    } ${isSelected ? 'ring-2 ring-[#1e1b4b] brightness-105' : 'group-hover:brightness-110'}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="mt-2 text-[11px] font-bold uppercase text-[#1e1b4b]">
                  {m.method}
                </span>
              </button>
            );
          })}
        </div>

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#334155]">
          <span>Dominant Rail: {topMethods[0]?.method?.toUpperCase() || '—'}</span>
          {selectedMethod !== 'ALL' ? (
            <button
              type="button"
              onClick={() => onSelectMethod?.('ALL')}
              className="text-[#7c3aed] font-bold hover:underline"
            >
              Clear {selectedMethod.toUpperCase()} filter
            </button>
          ) : (
            <span>Click bar to isolate rail</span>
          )}
        </div>
      </div>

      {/* RIGHT CARD: Gateway Failure Diagnostics & Peak IST Checkout Hours */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 p-6 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2 pb-2">
          <div>
            <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600" />
              <span>
                {rightTab === 'failures' ? 'Gateway Decline Diagnostics' : 'Hourly Peak Checkout (IST)'}
              </span>
            </h3>
            <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
              {rightTab === 'failures'
                ? 'Top Razorpay bank/UPI error reasons across failed attempts'
                : '24-hour IST payment capture vs decline velocity'}
            </p>
          </div>

          <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
            <button
              type="button"
              onClick={() => setRightTab('failures')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                rightTab === 'failures'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              Decline Reasons
            </button>
            <button
              type="button"
              onClick={() => setRightTab('hourly')}
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
                rightTab === 'hourly'
                  ? 'bg-[#7c3aed] text-white shadow-xs'
                  : 'text-[#334155] hover:text-[#1e1b4b]'
              }`}
            >
              IST Hours
            </button>
          </div>
        </div>

        {rightTab === 'failures' ? (
          <div className="space-y-3 py-2 flex-1 flex flex-col justify-center">
            {(failureReasons || []).slice(0, 5).map((f) => {
              const cnt = Number(f.count || 0);
              const wPct = Math.max(10, Math.round((cnt / maxFailCount) * 100));
              const share = totalFailSum > 0 ? ((cnt / totalFailSum) * 100).toFixed(1) : '0.0';
              return (
                <div key={f.reason} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#1e1b4b] truncate" title={f.reason}>
                      {f.reason}
                    </span>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="font-bold text-rose-700">{cnt}</span>
                      <span className="px-1.5 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10.5px] font-bold">
                        {share}%
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-600 to-rose-400 transition-all duration-300"
                      style={{ width: `${wPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex-1 flex flex-col justify-end pt-4 pb-2">
            <div className="h-[180px] flex items-end justify-between gap-1 px-1">
              {hourBuckets.map((h) => {
                const total = h.captured + h.failed;
                const okH = Math.round((h.captured / maxHourVol) * 100);
                const failH = Math.round((h.failed / maxHourVol) * 100);
                return (
                  <div
                    key={h.hour}
                    title={`${String(h.hour).padStart(2, '0')}:00 IST · ${h.captured} Paid, ${h.failed} Failed · ₹${Math.round(h.revenue).toLocaleString('en-IN')}`}
                    className="flex-1 h-full flex flex-col items-center justify-end group cursor-pointer"
                  >
                    <div className="w-full h-[145px] flex flex-col justify-end gap-[1px]">
                      {h.failed > 0 && (
                        <div
                          className="w-full rounded-t-sm bg-rose-400/90 group-hover:bg-rose-500 transition-all"
                          style={{ height: `${Math.max(4, failH)}%` }}
                        />
                      )}
                      {h.captured > 0 && (
                        <div
                          className="w-full rounded-t-sm bg-emerald-500 group-hover:bg-emerald-600 transition-all"
                          style={{ height: `${Math.max(6, okH)}%` }}
                        />
                      )}
                      {total === 0 && <div className="w-full h-[2px] bg-slate-100 rounded-full" />}
                    </div>
                    <span className="mt-1.5 text-[9.5px] font-semibold text-[#475569] tabular-nums">
                      {h.hour % 4 === 0 ? `${String(h.hour).padStart(2, '0')}` : ''}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-center gap-4 text-[11px] font-semibold text-[#334155]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                Captured
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" />
                Failed
              </span>
            </div>
          </div>
        )}

        <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-[#334155] tabular-nums">
          <span>Logged Declines: {totalFailSum}</span>
          <span>
            Peak IST Hour: {peakHour ? `${String(peakHour.hour).padStart(2, '0')}:00 (₹${Math.round(peakHour.revenue).toLocaleString('en-IN')})` : '—'}
          </span>
        </div>
      </div>
    </div>
  );
};
