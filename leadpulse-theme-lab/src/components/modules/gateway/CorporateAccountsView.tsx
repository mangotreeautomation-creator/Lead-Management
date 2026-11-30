'use client';

import React from 'react';
import { useApp } from '../../../context/AppContext';
import { formatCurrency } from '../../../utils/formatters';
import {
  Building2,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Globe,
  ArrowUpRight,
  TrendingUp,
  Landmark,
  Key
} from 'lucide-react';

export const CorporateAccountsView: React.FC = () => {
  const { db } = useApp();

  const accounts = [
    {
      id: 'acc_gi_01',
      company: 'GlobalInch',
      corporateEntity: 'GlobalInch Technologies Pvt Ltd',
      razorpayAccount: 'RZP_GLOBALINCH',
      merchantId: 'mid_RZP_GLOBALINCH_2026',
      bankName: 'HDFC Bank Ltd (Current A/c)',
      accountNumber: '••••••••8492',
      ifsc: 'HDFC0001824',
      status: 'ACTIVE_LIVE',
      settlementSchedule: 'T+1 Daily at 06:00 AM IST',
      feeStructure: '2.0% + GST (Standard Gateway)',
      activeFunnels: ['/fb4 (Vastu Wheel Report)', '/sales (Palmistry Reports)'],
      totalCaptured: 971352.0,
      todayCaptured: 18420.0,
      webhookStatus: 'CONNECTED (HTTP 200 OK)',
    },
    {
      id: 'acc_vs_02',
      company: 'Vastu Shikhar',
      corporateEntity: 'Vastu Shikhar Architecture & Consultancy',
      razorpayAccount: 'RZP_VASTU_SHIKHAR',
      merchantId: 'mid_RZP_VASTUSHIKHAR_PROD',
      bankName: 'ICICI Bank Ltd (Current A/c)',
      accountNumber: '••••••••4129',
      ifsc: 'ICIC0000492',
      status: 'ACTIVE_LIVE',
      settlementSchedule: 'T+1 Daily at 06:00 AM IST',
      feeStructure: '1.9% + GST (Enterprise Volume)',
      activeFunnels: ['/vastu-webinar', '/bespoke-consultancy'],
      totalCaptured: 485200.0,
      todayCaptured: 8200.0,
      webhookStatus: 'CONNECTED (HTTP 200 OK)',
    },
    {
      id: 'acc_mt_03',
      company: 'Mango Tree Technology',
      corporateEntity: 'Mango Tree Technologies LLP',
      razorpayAccount: 'RZP_MANGO_TREE',
      merchantId: 'mid_RZP_MANGOTREE_PROD',
      bankName: 'Axis Bank Ltd (Virtual Escrow)',
      accountNumber: '••••••••9014',
      ifsc: 'UTIB0001021',
      status: 'ACTIVE_LIVE',
      settlementSchedule: 'T+1 Daily at 06:00 AM IST',
      feeStructure: '2.0% + GST (Standard Gateway)',
      activeFunnels: ['/astroshi-remedies', '/webinar-tier2'],
      totalCaptured: 341800.0,
      todayCaptured: 4500.0,
      webhookStatus: 'CONNECTED (HTTP 200 OK)',
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* 3 Corporate Entities Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {accounts.map((acc) => (
          <div
            key={acc.id}
            className="bg-white rounded-2xl border border-[#e2e8f0] p-5 shadow-theme-card relative overflow-hidden group hover:border-purple-300 transition-all"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#6366f1] to-[#7c3aed] text-white flex items-center justify-center font-black text-sm shadow-xs">
                  {acc.company.charAt(0)}
                </div>
                <div>
                  <h3 className="font-black text-[#0f172a] text-sm">{acc.company}</h3>
                  <span className="text-[10px] font-mono font-bold text-[#64748b]">{acc.razorpayAccount}</span>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                Live
              </span>
            </div>

            <div className="mt-4 space-y-2 text-xs text-[#0f172a]">
              <div className="flex items-center justify-between">
                <span className="text-[#64748b] font-bold">Total Gross Captured:</span>
                <span className="font-mono font-black text-emerald-700 text-sm">{formatCurrency(acc.totalCaptured)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748b] font-bold">Settled Bank:</span>
                <span className="font-semibold text-[#0f172a]">{acc.bankName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#64748b] font-bold">Settlement Cycle:</span>
                <span className="font-mono text-[11px] text-[#475569]">{acc.settlementSchedule}</span>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#f1f5f9] flex items-center justify-between text-[11px] font-bold text-[#7c3aed]">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-[#0f172a]">Webhook Verified</span>
              </span>
              <span className="font-mono text-[#475569]">{acc.feeStructure}</span>
            </div>
          </div>
        ))}
      </div>

      {/* High-Density Gateway Account Ledger (Single Line Compact) */}
      <div className="bg-white rounded-2xl border border-[#e2e8f0] shadow-theme-card overflow-hidden">
        <div className="p-5 border-b border-[#e2e8f0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#f8fafc]">
          <div>
            <h3 className="text-base font-black text-[#0f172a]">Corporate Banking &amp; Razorpay Gateway Registry</h3>
            <p className="text-xs text-[#475569] font-medium mt-0.5">
              Live multi-tenant merchant IDs, bank virtual escrows, settlement schedules, and fees.
            </p>
          </div>
          <span className="text-xs font-black bg-[#ede9fe] text-[#7c3aed] px-3 py-1 rounded-full border border-purple-200">
            3 Active Merchant Accounts
          </span>
        </div>

        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-left text-xs border-collapse min-w-[1300px]">
            <thead className="bg-[#f8fafc] text-[#0f172a] uppercase text-[11px] font-black tracking-wider border-b border-[#e2e8f0] whitespace-nowrap">
              <tr>
                <th className="py-2.5 px-3.5">Company Name</th>
                <th className="py-2.5 px-3.5">Merchant Account ID</th>
                <th className="py-2.5 px-3.5">Settlement Bank</th>
                <th className="py-2.5 px-3.5">Account Number</th>
                <th className="py-2.5 px-3.5">Gateway Status</th>
                <th className="py-2.5 px-3.5">Fee Rate</th>
                <th className="py-2.5 px-3.5">Gross Settlements</th>
                <th className="py-2.5 px-3.5">Webhook Health</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e2e8f0] text-[#0f172a] bg-white font-sans whitespace-nowrap">
              {accounts.map((acc) => (
                <tr key={acc.id} className="hover:bg-[#f8faff] h-10 border-b border-[#f1f5f9]">
                  <td className="py-2 px-3.5 font-extrabold text-[#0f172a] text-[13px]">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[#6366f1] to-[#7c3aed] text-white font-black text-[11px] flex items-center justify-center">
                        {acc.company.charAt(0)}
                      </div>
                      <span>{acc.corporateEntity}</span>
                    </div>
                  </td>
                  <td className="py-2 px-3.5 font-mono font-bold text-[#2563eb] text-[12px]">
                    {acc.merchantId}
                  </td>
                  <td className="py-2 px-3.5 font-semibold text-[#0f172a] text-[12px]">
                    {acc.bankName}
                  </td>
                  <td className="py-2 px-3.5 font-mono text-[#475569] text-[12px]">
                    {acc.accountNumber} ({acc.ifsc})
                  </td>
                  <td className="py-2 px-3.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-black uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-300">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      Active Gateway
                    </span>
                  </td>
                  <td className="py-2 px-3.5 font-mono font-bold text-[#0f172a] text-[11.5px]">
                    {acc.feeStructure}
                  </td>
                  <td className="py-2 px-3.5 font-black font-mono text-[13px] text-emerald-700">
                    {formatCurrency(acc.totalCaptured)}
                  </td>
                  <td className="py-2 px-3.5 font-mono font-bold text-emerald-700 text-[11px]">
                    {acc.webhookStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
