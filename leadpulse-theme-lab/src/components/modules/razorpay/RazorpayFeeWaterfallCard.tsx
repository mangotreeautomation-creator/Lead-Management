'use client';

import React, { useState } from 'react';
import { Receipt } from 'lucide-react';

interface RazorpayFeeWaterfallCardProps {
  grossInr: number;
  feeInr: number;
  taxInr: number;
  refundedInr: number;
  capturedCount: number;
}

export const RazorpayFeeWaterfallCard: React.FC<RazorpayFeeWaterfallCardProps> = ({
  grossInr,
  feeInr,
  taxInr,
  refundedInr,
  capturedCount,
}) => {
  const [unit, setUnit] = useState<'inr' | 'pct'>('inr');

  const safeGross = Math.max(1, grossInr);
  const netSettlement = Math.max(0, grossInr - feeInr - taxInr - refundedInr);
  const totalFeeCost = feeInr + taxInr;
  const effectiveTdr = grossInr > 0 ? (totalFeeCost / grossInr) * 100 : 0;
  const avgTicket = capturedCount > 0 ? Math.round(grossInr / capturedCount) : 0;

  const stages = [
    {
      id: 'gross',
      label: 'Gross Gateway Captured',
      value: grossInr,
      pct: 100,
      barPct: 100,
      gradient: 'from-[#6d28d9] to-[#8b5cf6]',
      pillClass: 'bg-violet-50 text-[#6d28d9]',
      sign: '',
    },
    {
      id: 'fee',
      label: 'Razorpay MDR / Fee',
      value: feeInr,
      pct: (feeInr / safeGross) * 100,
      barPct: Math.max(8, Math.min(45, (feeInr / safeGross) * 900)),
      gradient: 'from-[#d97706] to-[#f59e0b]',
      pillClass: 'bg-amber-50 text-amber-800',
      sign: '-',
    },
    {
      id: 'gst',
      label: 'GST (18% on Fee)',
      value: taxInr,
      pct: (taxInr / safeGross) * 100,
      barPct: Math.max(5, Math.min(30, (taxInr / safeGross) * 1100)),
      gradient: 'from-[#ea580c] to-[#fb923c]',
      pillClass: 'bg-orange-50 text-orange-800',
      sign: '-',
    },
    {
      id: 'refund',
      label: 'Refunds & Disputes',
      value: refundedInr,
      pct: (refundedInr / safeGross) * 100,
      barPct: refundedInr > 0 ? Math.max(6, Math.min(40, (refundedInr / safeGross) * 500)) : 3,
      gradient: 'from-[#e11d48] to-[#fb7185]',
      pillClass: 'bg-rose-50 text-rose-700',
      sign: refundedInr > 0 ? '-' : '',
    },
    {
      id: 'net',
      label: 'Net Bank Settlement',
      value: netSettlement,
      pct: (netSettlement / safeGross) * 100,
      barPct: Math.max(20, (netSettlement / safeGross) * 100),
      gradient: 'from-[#059669] to-[#10b981]',
      pillClass: 'bg-emerald-50 text-emerald-700',
      sign: '',
    },
  ];

  return (
    <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card hover:shadow-theme-card-hover transition-all duration-200 p-6 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2 pb-2">
        <div className="min-w-0">
          <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2 whitespace-nowrap">
            <Receipt className="w-4 h-4 text-[#059669] shrink-0" />
            <span>Settlement Waterfall</span>
          </h3>
          <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
            Gross → Gateway Fee → GST → Final Bank Credit
          </p>
        </div>

        <div className="flex items-center gap-0.5 bg-[#f8fafc] border border-[#e2e8f0] p-0.5 rounded-lg shrink-0">
          <button
            type="button"
            onClick={() => setUnit('inr')}
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
              unit === 'inr'
                ? 'bg-[#059669] text-white shadow-xs'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            Amount ₹
          </button>
          <button
            type="button"
            onClick={() => setUnit('pct')}
            className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold transition-all ${
              unit === 'pct'
                ? 'bg-[#059669] text-white shadow-xs'
                : 'text-[#334155] hover:text-[#1e1b4b]'
            }`}
          >
            % Split
          </button>
        </div>
      </div>

      <div className="space-y-3.5 py-2 flex-1 flex flex-col justify-center">
        {stages.map((s) => (
          <div key={s.id} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1e1b4b] truncate">{s.label}</span>
              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                <span className="font-bold text-[#0f172a]">
                  {unit === 'inr'
                    ? `${s.sign}₹${Math.round(s.value).toLocaleString('en-IN')}`
                    : `${s.pct.toFixed(2)}%`}
                </span>
                <span className={`px-1.5 py-0.5 rounded-md text-[10.5px] font-bold ${s.pillClass}`}>
                  {s.pct.toFixed(1)}%
                </span>
              </div>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${s.gradient} transition-all duration-300`}
                style={{ width: `${s.barPct}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11.5px] font-semibold text-[#334155] tabular-nums">
        <span>Effective TDR: {effectiveTdr.toFixed(2)}%</span>
        <span className="text-[#1e1b4b] font-bold">
          Avg Ticket: ₹{avgTicket.toLocaleString('en-IN')}
        </span>
      </div>
    </div>
  );
};
