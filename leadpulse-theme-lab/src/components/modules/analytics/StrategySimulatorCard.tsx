'use client';

import React, { useState, useMemo } from 'react';
import { Sparkles, TrendingUp, Bot, Target, Layers } from 'lucide-react';

interface StrategySimulatorCardProps {
  kpis: any;
  campaigns: any[];
  attributionMix: any[];
}

export const StrategySimulatorCard: React.FC<StrategySimulatorCardProps> = ({
  kpis,
  campaigns,
  attributionMix,
}) => {
  const [bleederCutPct, setBleederCutPct] = useState<number>(60);
  const [aiRecoveryPct, setAiRecoveryPct] = useState<number>(25);
  const [targetAttachRate, setTargetAttachRate] = useState<number>(12);

  const baseline = useMemo(() => {
    const gross = Number(kpis?.grossRevenueInr || 0);
    const net = Number(kpis?.netRevenueInr || 0);
    const spend = Number(kpis?.metaSpendInr || 0);
    const netProfit = Number(kpis?.netProfitAfterAdSpendInr || 0);
    const blendedRoas = Number(kpis?.blendedRoas || 0);
    const aov = Number(kpis?.aovInr || 1759);
    const captured = Number(kpis?.capturedJourneys || 0);
    const failedOnly = Number(kpis?.failedOnlyJourneys || 0);
    const currentAttach = Number(kpis?.upgradeAttachRate || 7);

    const bleeders = (campaigns || []).filter((c) => Number(c.spend || 0) > 0 && Number(c.roas || 0) < 0.7);
    const winners = (campaigns || []).filter((c) => Number(c.roas || 0) >= 1.15);

    const bleederSpend = bleeders.reduce((s, c) => s + Number(c.spend || 0), 0);
    const bleederRev = bleeders.reduce((s, c) => s + Number(c.revenue || 0), 0);
    const winnerSpend = winners.reduce((s, c) => s + Number(c.spend || 0), 0);
    const winnerRev = winners.reduce((s, c) => s + Number(c.revenue || 0), 0);
    const winnerAvgRoas = winnerSpend > 0 ? Math.min(2.2, winnerRev / winnerSpend) : 1.35;

    return {
      gross,
      net,
      spend,
      netProfit,
      blendedRoas,
      aov,
      captured,
      failedOnly,
      currentAttach,
      bleederSpend,
      bleederRev,
      winnerAvgRoas,
      bleederCount: bleeders.length,
      winnerCount: winners.length,
    };
  }, [kpis, campaigns]);

  const projection = useMemo(() => {
    // 1. Spend reallocation delta: cut X% of <0.7x bleeder spend, redeploy into >=1.15x winner campaigns
    const shiftedSpend = baseline.bleederSpend * (bleederCutPct / 100);
    const lostBleederRev = baseline.bleederRev * (bleederCutPct / 100);
    const gainedWinnerRev = shiftedSpend * baseline.winnerAvgRoas;
    const roasLiftRev = Math.max(0, gainedWinnerRev - lostBleederRev);

    // 2. AI Voice recovery of unrecovered failed leads
    const rescuedOrders = Math.round(baseline.failedOnly * (aiRecoveryPct / 100));
    const aiRecoveryRev = rescuedOrders * 1499;

    // 3. Upgrade attach expansion (extra ₹1,460 average bump/upgrade delta)
    const extraAttachPct = Math.max(0, targetAttachRate - baseline.currentAttach);
    const extraUpgrades = Math.round(((baseline.captured + rescuedOrders) * extraAttachPct) / 100);
    const upgradeLiftRev = extraUpgrades * 1460;

    const totalAddedGross = roasLiftRev + aiRecoveryRev + upgradeLiftRev;
    // Deduct ~2.68% Razorpay TDR + tax on added gross
    const addedNetAfterFee = totalAddedGross * 0.973;

    const projGross = baseline.gross + totalAddedGross;
    const projNetProfit = baseline.netProfit + addedNetAfterFee;
    const projRoas = baseline.spend > 0 ? projGross / baseline.spend : 0;

    return {
      shiftedSpend,
      roasLiftRev,
      rescuedOrders,
      aiRecoveryRev,
      extraUpgrades,
      upgradeLiftRev,
      totalAddedGross,
      addedNetAfterFee,
      projGross,
      projNetProfit,
      projRoas,
    };
  }, [baseline, bleederCutPct, aiRecoveryPct, targetAttachRate]);

  const untrackedMix = useMemo(() => {
    const noUtm = (attributionMix || []).find((a) => a.status === 'NO_UTM');
    const macro = (attributionMix || []).find((a) => a.status === 'MACRO_UNEXPANDED');
    return {
      noUtmRev: Number(noUtm?.revenue || 0),
      noUtmPaid: Number(noUtm?.captured || 0),
      macroRev: Number(macro?.revenue || 0),
      macroPaid: Number(macro?.captured || 0),
    };
  }, [attributionMix]);

  const applyPreset = (preset: 'conservative' | 'balanced' | 'aggressive') => {
    if (preset === 'conservative') {
      setBleederCutPct(40);
      setAiRecoveryPct(18);
      setTargetAttachRate(10);
    } else if (preset === 'balanced') {
      setBleederCutPct(65);
      setAiRecoveryPct(25);
      setTargetAttachRate(13);
    } else {
      setBleederCutPct(90);
      setAiRecoveryPct(35);
      setTargetAttachRate(16);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-[17px] font-bold text-[#1e1b4b] tracking-tight flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#7c3aed]" />
            <span>Growth Strategy &amp; Profit Simulator (Live What-If Engine)</span>
          </h3>
          <p className="text-[12.5px] font-medium text-[#334155] mt-0.5">
            Model real monthly profit impact from Meta budget shifts, AI Telemate recovery &amp; upsell optimization
          </p>
        </div>

        <div className="flex items-center gap-1 bg-[#f8fafc] border border-[#e2e8f0] p-1 rounded-xl">
          {(
            [
              { id: 'conservative', label: 'Safe Plan' },
              { id: 'balanced', label: 'Balanced Growth' },
              { id: 'aggressive', label: 'Max Scale' },
            ] as const
          ).map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#334155] hover:bg-white hover:text-[#7c3aed] transition-all"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: 3 Interactive Strategy Levers */}
        <div className="lg:col-span-7 space-y-4">
          {/* Lever 1: Bleeder Spend Reallocation */}
          <div className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1e1b4b] flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-[#7c3aed]" />
                1. Shift &lt;0.7x Bleeder Budget ({baseline.bleederCount} Campaigns · ₹{Math.round(baseline.bleederSpend).toLocaleString('en-IN')}) → Winners ({baseline.winnerAvgRoas.toFixed(2)}x)
              </span>
              <span className="px-2 py-0.5 rounded-md bg-violet-100 text-[#6d28d9] text-xs font-bold tabular-nums">
                {bleederCutPct}% Shift
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={bleederCutPct}
              onChange={(e) => setBleederCutPct(Number(e.target.value))}
              className="w-full accent-[#7c3aed] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] font-medium text-[#475569] tabular-nums">
              <span>Budget Reallocated: ₹{Math.round(projection.shiftedSpend).toLocaleString('en-IN')}</span>
              <span className="font-bold text-emerald-700">
                +₹{Math.round(projection.roasLiftRev).toLocaleString('en-IN')} Revenue Lift
              </span>
            </div>
          </div>

          {/* Lever 2: AI Telemate Voice Recovery */}
          <div className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1e1b4b] flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-emerald-600" />
                2. AI Telemate Voice Conversion on {baseline.failedOnly} Uncalled Failed Checkouts
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-bold tabular-nums">
                {aiRecoveryPct}% Close Rate
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={45}
              step={5}
              value={aiRecoveryPct}
              onChange={(e) => setAiRecoveryPct(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] font-medium text-[#475569] tabular-nums">
              <span>Projected Rescued Orders: +{projection.rescuedOrders} buyers</span>
              <span className="font-bold text-emerald-700">
                +₹{Math.round(projection.aiRecoveryRev).toLocaleString('en-IN')} Zero-CAC Revenue
              </span>
            </div>
          </div>

          {/* Lever 3: Upgrade Attach Lift */}
          <div className="p-4 rounded-xl bg-[#f8fafc] border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1e1b4b] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-600" />
                3. Post-Purchase Upgrade Attach Rate (Current {baseline.currentAttach}% → /sales benchmark ~14.8%)
              </span>
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-xs font-bold tabular-nums">
                {targetAttachRate}% Target
              </span>
            </div>
            <input
              type="range"
              min={Math.max(5, Math.floor(baseline.currentAttach))}
              max={22}
              step={1}
              value={targetAttachRate}
              onChange={(e) => setTargetAttachRate(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] font-medium text-[#475569] tabular-nums">
              <span>Incremental Upgrades: +{projection.extraUpgrades} orders</span>
              <span className="font-bold text-emerald-700">
                +₹{Math.round(projection.upgradeLiftRev).toLocaleString('en-IN')} Margin Expansion
              </span>
            </div>
          </div>
        </div>

        {/* Right: Projected Outcome Summary Card */}
        <div className="lg:col-span-5 flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br from-[#1e1b4b] via-[#2e1065] to-[#4c1d95] text-white shadow-lg">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-violet-200">
                Projected Monthly Impact
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 text-[10.5px] font-bold tabular-nums">
                +{((projection.addedNetAfterFee / Math.max(1, baseline.netProfit)) * 100).toFixed(0)}% Profit Lift
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-1">
              <div>
                <div className="text-[11px] text-violet-200 font-medium">Current Net Profit</div>
                <div className="text-xl font-bold tabular-nums text-white/90 mt-0.5">
                  ₹{Math.round(baseline.netProfit).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-violet-300 tabular-nums mt-0.5">
                  {baseline.blendedRoas.toFixed(2)}x Blended ROAS
                </div>
              </div>
              <div>
                <div className="text-[11px] text-emerald-300 font-semibold">Projected Net Profit</div>
                <div className="text-2xl font-bold tabular-nums text-emerald-300 mt-0.5">
                  ₹{Math.round(projection.projNetProfit).toLocaleString('en-IN')}
                </div>
                <div className="text-[11px] text-emerald-200 font-semibold tabular-nums mt-0.5">
                  {projection.projRoas.toFixed(2)}x Projected ROAS
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/15 space-y-2 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-violet-200">Same Meta Ad Spend Cap</span>
                <span className="font-bold">₹{Math.round(baseline.spend).toLocaleString('en-IN')}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-violet-200">Projected Gross Revenue</span>
                <span className="font-bold text-white">
                  ₹{Math.round(projection.projGross).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-emerald-300 font-semibold">Net Incremental Profit</span>
                <span className="font-bold text-emerald-300 flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  +₹{Math.round(projection.addedNetAfterFee).toLocaleString('en-IN')}/mo
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/15 text-[11px] text-violet-200 leading-relaxed">
            <strong className="text-white">Tracking Audit Note:</strong> ₹{Math.round(untrackedMix.macroRev).toLocaleString('en-IN')} ({untrackedMix.macroPaid} orders) have unexpanded <code className="text-amber-300">{'{{macro}}'}</code> UTMs and ₹{Math.round(untrackedMix.noUtmRev).toLocaleString('en-IN')} ({untrackedMix.noUtmPaid} orders) have blank UTMs — fixing Meta URL params boosts direct campaign ROAS visibility immediately.
          </div>
        </div>
      </div>
    </div>
  );
};
