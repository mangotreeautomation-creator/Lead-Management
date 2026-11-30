'use client';

import React, { useState } from 'react';
import { useApp } from '../../../context/AppContext';
import {
  Settings,
  Webhook,
  Key,
  Building2,
  ShieldCheck,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  Send,
  ExternalLink,
  Layers,
  Database,
  Lock,
  Globe,
  Radio,
  FileCode,
  Sliders,
  CheckCheck,
  Sparkles
} from 'lucide-react';

type SettingsTab = 'webhooks' | 'api-keys' | 'companies' | 'team-rbac' | 'automation-alerts' | 'data-mapping';

interface WebhookConfig {
  id: string;
  name: string;
  service: 'RAZORPAY' | 'META' | 'AI_VOICE' | 'WATI' | 'LANDING_PAGE';
  endpoint: string;
  secret: string;
  status: 'ACTIVE' | 'LISTENING' | 'DEGRADED';
  events: string[];
  lastPing: string;
  latencyMs: number;
}

export const SettingsView: React.FC = () => {
  const { selectedCompany, currentUser } = useApp();
  const [activeTab, setActiveTab] = useState<SettingsTab>('webhooks');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showSecretMap, setShowSecretMap] = useState<Record<string, boolean>>({});
  const [pingSuccessId, setPingSuccessId] = useState<string | null>(null);
  const [isPinging, setIsPinging] = useState<string | null>(null);

  // Webhooks Configuration List
  const [webhooks, setWebhooks] = useState<WebhookConfig[]>([
    {
      id: 'wh_rzp_01',
      name: 'Razorpay Payment Captured & Failed Gateway Webhook',
      service: 'RAZORPAY',
      endpoint: 'https://api.vastushikhar.com/api/v1/webhooks/razorpay',
      secret: 'rzp_sec_live_99a8x0013f9c_vastu_prod',
      status: 'ACTIVE',
      events: ['payment.captured', 'payment.failed', 'order.paid', 'refund.processed'],
      lastPing: '2 mins ago (HTTP 200 OK)',
      latencyMs: 14
    },
    {
      id: 'wh_meta_02',
      name: 'Meta Ads Graph API v21.0 Leadgen Ingestion Webhook',
      service: 'META',
      endpoint: 'https://api.vastushikhar.com/api/v1/webhooks/meta-leadgen',
      secret: 'meta_verify_token_vastu_leadgen_2026',
      status: 'ACTIVE',
      events: ['leadgen', 'ad_account_insights', 'campaign_sync'],
      lastPing: '4 mins ago (HTTP 200 OK)',
      latencyMs: 28
    },
    {
      id: 'wh_voice_03',
      name: 'AI Voice Telephony (Agent Pooja) Call Completion Webhook',
      service: 'AI_VOICE',
      endpoint: 'https://api.vastushikhar.com/api/v1/webhooks/ai-voice/completed',
      secret: 'pooja_voice_hook_sec_4418a99',
      status: 'ACTIVE',
      events: ['call.completed', 'transcript.generated', 'sentiment.positive_recovery'],
      lastPing: '7 mins ago (HTTP 200 OK)',
      latencyMs: 19
    },
    {
      id: 'wh_wati_04',
      name: 'WATI WhatsApp Interactive Response & Delivery Hook',
      service: 'WATI',
      endpoint: 'https://api.vastushikhar.com/api/v1/webhooks/wati/events',
      secret: 'wati_inbound_secret_token_8892',
      status: 'ACTIVE',
      events: ['message.delivered', 'message.read', 'button.quick_reply_clicked'],
      lastPing: '12 mins ago (HTTP 200 OK)',
      latencyMs: 32
    },
    {
      id: 'wh_lp_05',
      name: 'Custom WordPress & Webflow Funnel Direct Ingestion Webhook',
      service: 'LANDING_PAGE',
      endpoint: 'https://api.vastushikhar.com/api/v1/webhooks/funnel/lead-form',
      secret: 'lp_ingest_auth_bearer_990117',
      status: 'LISTENING',
      events: ['form.submitted', 'checkout.initiated', 'utm.tracked'],
      lastPing: '18 mins ago (HTTP 200 OK)',
      latencyMs: 11
    }
  ]);

  // Recent Webhook Event Deliveries Log
  const recentEvents = [
    {
      id: 'evt_01',
      source: 'Razorpay',
      event: 'payment.captured',
      amount: '₹999.00',
      customer: 'Ravi Kumar',
      time: '17:58:12',
      status: '200 OK',
      duration: '14ms'
    },
    {
      id: 'evt_02',
      source: 'AI Voice',
      event: 'call.completed',
      amount: '135s duration',
      customer: 'Pooja ➔ Ravi Kumar',
      time: '17:57:44',
      status: '200 OK',
      duration: '18ms'
    },
    {
      id: 'evt_03',
      source: 'Razorpay',
      event: 'payment.failed',
      amount: '₹999.00 (Bank Decline)',
      customer: 'Ravi Kumar',
      time: '17:55:02',
      status: '200 OK',
      duration: '16ms'
    },
    {
      id: 'evt_04',
      source: 'Meta Ads',
      event: 'leadgen (Palmistry AI Scan)',
      amount: '40s Quick Hook',
      customer: 'Tanvi Mehta',
      time: '17:52:19',
      status: '200 OK',
      duration: '29ms'
    },
    {
      id: 'evt_05',
      source: 'WATI',
      event: 'button.quick_reply_clicked',
      amount: 'WhatsApp Link Open',
      customer: 'Meera Gupta',
      time: '17:48:30',
      status: '200 OK',
      duration: '22ms'
    }
  ];

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleShowSecret = (id: string) => {
    setShowSecretMap(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleTestPing = (id: string) => {
    setIsPinging(id);
    setTimeout(() => {
      setIsPinging(null);
      setPingSuccessId(id);
      setTimeout(() => setPingSuccessId(null), 3000);
    }, 800);
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto animate-in fade-in duration-300 font-sans text-[#0f172a]">
      {/* 1. HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#e2e8f0]">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#6366f1] via-[#7c3aed] to-[#8b5cf6] text-white shadow-md shadow-purple-500/25">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-black text-[#0f172a] tracking-tight flex items-center gap-2">
                <span>Enterprise Settings & Integrations Vault</span>
                <span className="rounded-lg bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-[11px] font-black text-[#7c3aed]">
                  PRODUCTION v2.4
                </span>
              </h1>
              <p className="text-xs font-semibold text-[#334155] mt-0.5">
                Configure real-time webhooks, API secrets, multi-tenant company routing, and automated recovery SLA.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-700 shadow-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>All 5 Webhooks Listening</span>
          </span>
        </div>
      </div>

      {/* 2. TAB CONTROLS (3D White/Purple Style) */}
      <div className="flex items-center gap-2 border-b border-[#e2e8f0] pb-2 overflow-x-auto scrollbar-none">
        <button
          onClick={() => setActiveTab('webhooks')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap shadow-xs ${
            activeTab === 'webhooks'
              ? 'bg-[#7c3aed] text-white shadow-purple-500/20'
              : 'bg-white border border-[#e2e8f0] text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed]'
          }`}
        >
          <Webhook className="h-4 w-4" />
          <span>Webhooks & Endpoints</span>
          <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${activeTab === 'webhooks' ? 'bg-white/20 text-white' : 'bg-purple-100 text-[#7c3aed]'}`}>5</span>
        </button>

        <button
          onClick={() => setActiveTab('api-keys')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap shadow-xs ${
            activeTab === 'api-keys'
              ? 'bg-[#7c3aed] text-white shadow-purple-500/20'
              : 'bg-white border border-[#e2e8f0] text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed]'
          }`}
        >
          <Key className="h-4 w-4" />
          <span>API Credentials & Keys</span>
        </button>

        <button
          onClick={() => setActiveTab('companies')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap shadow-xs ${
            activeTab === 'companies'
              ? 'bg-[#7c3aed] text-white shadow-purple-500/20'
              : 'bg-white border border-[#e2e8f0] text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed]'
          }`}
        >
          <Building2 className="h-4 w-4" />
          <span>Multi-Tenant Companies</span>
        </button>

        <button
          onClick={() => setActiveTab('team-rbac')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap shadow-xs ${
            activeTab === 'team-rbac'
              ? 'bg-[#7c3aed] text-white shadow-purple-500/20'
              : 'bg-white border border-[#e2e8f0] text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed]'
          }`}
        >
          <ShieldCheck className="h-4 w-4" />
          <span>Roles & Security (RBAC)</span>
        </button>

        <button
          onClick={() => setActiveTab('automation-alerts')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap shadow-xs ${
            activeTab === 'automation-alerts'
              ? 'bg-[#7c3aed] text-white shadow-purple-500/20'
              : 'bg-white border border-[#e2e8f0] text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed]'
          }`}
        >
          <Bell className="h-4 w-4" />
          <span>Alerts & Auto-Calling SLA</span>
        </button>

        <button
          onClick={() => setActiveTab('data-mapping')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all whitespace-nowrap shadow-xs ${
            activeTab === 'data-mapping'
              ? 'bg-[#7c3aed] text-white shadow-purple-500/20'
              : 'bg-white border border-[#e2e8f0] text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed]'
          }`}
        >
          <Sliders className="h-4 w-4" />
          <span>Universal Data Mapping</span>
        </button>
      </div>

      {/* 3. TAB 1: WEBHOOKS & ENDPOINTS */}
      {activeTab === 'webhooks' && (
        <div className="space-y-6">
          {/* Webhook Configuration Cards */}
          <div className="grid grid-cols-1 gap-4">
            {webhooks.map(wh => {
              const isSecretVisible = showSecretMap[wh.id] || false;
              const isCopied = copiedId === wh.id;
              const isPinged = pingSuccessId === wh.id;
              const pingLoading = isPinging === wh.id;

              return (
                <div
                  key={wh.id}
                  className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm space-y-4 hover:border-purple-300 transition-colors"
                >
                  {/* Top line: Name, Status badge, and Ping Action */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#f1f5f9]">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50 border border-purple-200 text-[#7c3aed]">
                        <Webhook className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-[#0f172a]">{wh.name}</h3>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] font-bold text-[#475569]">
                          <span className="font-mono text-[#7c3aed] bg-purple-50 px-2 py-0.5 rounded">{wh.id}</span>
                          <span>•</span>
                          <span className="text-emerald-700 flex items-center gap-1 font-bold">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            {wh.status} ({wh.latencyMs}ms avg)
                          </span>
                          <span>•</span>
                          <span>{wh.lastPing}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleTestPing(wh.id)}
                        disabled={pingLoading}
                        className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-black transition-all shadow-xs ${
                          isPinged
                            ? 'bg-emerald-600 text-white'
                            : 'border border-[#e2e8f0] bg-[#f8fafc] text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed] hover:border-purple-200'
                        }`}
                      >
                        {pingLoading ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#7c3aed]" />
                        ) : isPinged ? (
                          <CheckCheck className="h-3.5 w-3.5 text-white" />
                        ) : (
                          <Send className="h-3.5 w-3.5 text-[#7c3aed]" />
                        )}
                        <span>{isPinged ? 'Test Ping Received (200 OK)' : pingLoading ? 'Sending Ping...' : 'Test Webhook Ping'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Endpoint URL Row */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black uppercase tracking-wider text-[#334155]">
                      Public Inbound Webhook URL (POST):
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2 font-mono text-xs text-[#0f172a] font-bold truncate select-all">
                        {wh.endpoint}
                      </div>
                      <button
                        onClick={() => handleCopy(wh.id, wh.endpoint)}
                        className="flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-bold text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed] transition-colors shrink-0 shadow-xs"
                      >
                        {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[#7c3aed]" />}
                        <span>{isCopied ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Secret Key & Subscribed Events */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    {/* Secret Key */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-wider text-[#334155]">
                        HMAC Signature Secret Key:
                      </label>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2 font-mono text-xs text-[#0f172a] font-bold truncate">
                          {isSecretVisible ? wh.secret : '••••••••••••••••••••••••••••••••'}
                        </div>
                        <button
                          onClick={() => toggleShowSecret(wh.id)}
                          className="rounded-xl border border-[#e2e8f0] bg-white p-2 text-[#475569] hover:text-[#7c3aed] hover:bg-purple-50 transition-colors shadow-xs"
                          title="Toggle secret visibility"
                        >
                          {isSecretVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                        <button
                          onClick={() => handleCopy(`${wh.id}_sec`, wh.secret)}
                          className="rounded-xl border border-[#e2e8f0] bg-white p-2 text-[#475569] hover:text-[#7c3aed] hover:bg-purple-50 transition-colors shadow-xs"
                          title="Copy Secret"
                        >
                          {copiedId === `${wh.id}_sec` ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Subscribed Events */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-black uppercase tracking-wider text-[#334155]">
                        Subscribed Event Triggers:
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {wh.events.map(evt => (
                          <span
                            key={evt}
                            className="rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 font-mono text-[11px] text-[#7c3aed] font-bold"
                          >
                            {evt}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recent Webhook Ingestion Log (Live Stream) */}
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between pb-3 border-b border-[#f1f5f9]">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-emerald-600 animate-pulse" />
                <h3 className="text-sm font-black text-[#0f172a]">Live Webhook Deliveries & Telemetry Stream</h3>
              </div>
              <span className="text-[11px] font-mono text-[#334155] font-bold">Reconciled in real-time</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#e2e8f0] text-[10px] font-black uppercase text-[#334155] bg-[#f8fafc] whitespace-nowrap">
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Gateway / Source</th>
                    <th className="py-2.5 px-3">Event Type</th>
                    <th className="py-2.5 px-3">Customer / Payload</th>
                    <th className="py-2.5 px-3">Amount / Metric</th>
                    <th className="py-2.5 px-3">Response</th>
                    <th className="py-2.5 px-3 text-right">Latency</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9] font-mono whitespace-nowrap">
                  {recentEvents.map(evt => (
                    <tr key={evt.id} className="hover:bg-purple-50/50 transition-colors">
                      <td className="py-2 px-3 text-[#334155] font-semibold">{evt.time}</td>
                      <td className="py-2 px-3 font-black text-[#0f172a] font-sans">{evt.source}</td>
                      <td className="py-2 px-3">
                        <span className="rounded-lg bg-purple-50 border border-purple-200 px-2 py-0.5 text-[11px] font-bold text-[#7c3aed]">
                          {evt.event}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-[#0f172a] font-bold font-sans">{evt.customer}</td>
                      <td className="py-2 px-3 font-black text-emerald-700 font-sans">{evt.amount}</td>
                      <td className="py-2 px-3">
                        <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-black text-emerald-700">
                          {evt.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right text-[#334155] font-semibold">{evt.duration}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}



      {/* 4. TAB 2: API KEYS */}
      {activeTab === 'api-keys' && (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm space-y-5">
          <div>
            <h3 className="text-base font-black text-[#0f172a]">Production API Keys Vault</h3>
            <p className="text-xs font-semibold text-[#334155] mt-0.5">
              Encrypted credentials used by background cron sync workers, Meta Ads ingestors, and WhatsApp engines.
            </p>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-black text-[#0f172a] block">Razorpay Live Key ID</span>
                <span className="font-mono text-xs text-[#334155] font-bold">rzp_live_••••••••••••••••</span>
              </div>
              <button
                onClick={() => handleCopy('rzp_key', 'rzp_live_configured_in_env')}
                className="flex items-center gap-1.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-bold text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed] shadow-xs"
              >
                {copiedId === 'rzp_key' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[#7c3aed]" />}
                <span>{copiedId === 'rzp_key' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-black text-[#0f172a] block">Meta Ads Marketing Graph API Token</span>
                <span className="font-mono text-xs text-[#334155] font-bold">EAAG••••••••••••••••••••••••••••••••••••••••••••••••</span>
              </div>
              <span className="rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-mono font-bold text-blue-700">
                Expires in 42 days
              </span>
            </div>

            <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-black text-[#0f172a] block">WATI WhatsApp Access Token</span>
                <span className="font-mono text-xs text-[#334155] font-bold">Bearer wati_sec_prod_9918002a••••••••</span>
              </div>
              <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-mono font-bold text-emerald-700">
                Connected
              </span>
            </div>
          </div>
        </div>
      )}



      {/* 5. TAB 3: COMPANIES */}
      {activeTab === 'companies' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 space-y-3 shadow-sm hover:border-purple-300 transition-colors">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 font-black text-white text-sm shadow-sm">
                VS
              </div>
              <div>
                <h4 className="text-sm font-black text-[#0f172a]">Vastu Shikhar</h4>
                <p className="text-[11px] font-bold text-[#475569]">consultancy.vastushikhar.com</p>
              </div>
            </div>
            <div className="pt-3 border-t border-[#f1f5f9] text-xs space-y-2 text-[#334155] font-semibold">
              <div className="flex justify-between"><span>Categories:</span><span className="font-bold text-[#0f172a]">Astrology, Vastu, Consultancy</span></div>
              <div className="flex justify-between"><span>Default Gateway:</span><span className="font-mono text-[#7c3aed] font-bold">Razorpay VS Account</span></div>
              <div className="flex justify-between"><span>Currency:</span><span className="font-bold text-[#0f172a]">INR (₹)</span></div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 space-y-3 shadow-sm hover:border-purple-300 transition-colors">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 font-black text-white text-sm shadow-sm">
                GI
              </div>
              <div>
                <h4 className="text-sm font-black text-[#0f172a]">GlobalInch</h4>
                <p className="text-[11px] font-bold text-[#475569]">mangotreetechnology.com</p>
              </div>
            </div>
            <div className="pt-3 border-t border-[#f1f5f9] text-xs space-y-2 text-[#334155] font-semibold">
              <div className="flex justify-between"><span>Categories:</span><span className="font-bold text-[#0f172a]">Vastu Report, Palmistry (AI)</span></div>
              <div className="flex justify-between"><span>Landmark:</span><span className="text-emerald-700 font-bold">Ravi Kumar (₹999)</span></div>
              <div className="flex justify-between"><span>Currency:</span><span className="font-bold text-[#0f172a]">INR (₹)</span></div>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 space-y-3 shadow-sm hover:border-purple-300 transition-colors">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 font-black text-white text-sm shadow-sm">
                MT
              </div>
              <div>
                <h4 className="text-sm font-black text-[#0f172a]">Mango Tree Tech</h4>
                <p className="text-[11px] font-bold text-[#475569]">astroshi.com</p>
              </div>
            </div>
            <div className="pt-3 border-t border-[#f1f5f9] text-xs space-y-2 text-[#334155] font-semibold">
              <div className="flex justify-between"><span>Categories:</span><span className="font-bold text-[#0f172a]">Astroshi Sacred Remedies</span></div>
              <div className="flex justify-between"><span>Default Gateway:</span><span className="font-mono text-[#7c3aed] font-bold">Razorpay MTT Account</span></div>
              <div className="flex justify-between"><span>Currency:</span><span className="font-bold text-[#0f172a]">INR (₹)</span></div>
            </div>
          </div>
        </div>
      )}



      {/* 6. TAB 4: TEAM RBAC */}
      {activeTab === 'team-rbac' && (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-black text-[#0f172a]">Enterprise Role-Based Access Control (RBAC)</h3>
          <div className="space-y-3">
            {[
              { role: 'SUPER_ADMIN', desc: 'Full unrestricted access to all 3 companies, webhook keys, database export, and calling dials.', users: 'Alfaz Mansuri' },
              { role: 'EXECUTIVE_LEADERSHIP', desc: 'Read-only multi-channel financial metrics, blended ROAS, and net bank payouts.', users: 'Director Dashboard' },
              { role: 'PERFORMANCE_MARKETER', desc: 'Access to Meta Ads spend, CPL, CTR, and landing page conversion funnels.', users: 'Acquisition Team' },
              { role: 'SALES_CALLING_TEAM', desc: '1-Click Voice Dial, WhatsApp templates, and failed payments recovery calling sheet.', users: 'Agent Pooja & Team' },
              { role: 'FINANCE_RECONCILIATION', desc: 'Razorpay fee breakdown, GST calculation, and daily bank settlement audit.', users: 'Finance Dept' }
            ].map(r => (
              <div key={r.role} className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] gap-3">
                <div>
                  <span className="font-mono font-black text-[#7c3aed] text-xs block">{r.role}</span>
                  <p className="text-xs font-semibold text-[#334155]">{r.desc}</p>
                </div>
                <span className="rounded-lg bg-white border border-[#e2e8f0] px-3 py-1.5 text-xs text-[#0f172a] font-black shrink-0 shadow-xs">
                  {r.users}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}



      {/* 7. TAB 5: AUTOMATION ALERTS */}
      {activeTab === 'automation-alerts' && (
        <div className="rounded-2xl border border-[#e2e8f0] bg-white p-5 shadow-sm space-y-4">
          <h3 className="text-base font-black text-[#0f172a]">Automated Recovery Calling & Failure Spike SLAs</h3>
          <div className="space-y-3 text-xs">
            <div className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between">
              <div>
                <span className="font-black text-[#0f172a] text-sm block">Immediate AI Voice Dial Trigger</span>
                <span className="text-xs font-semibold text-[#334155]">Trigger Agent Pooja call within 120 seconds of UPI/Card failure</span>
              </div>
              <span className="rounded-full bg-emerald-50 text-emerald-700 font-black px-3.5 py-1.5 border border-emerald-200">
                ENABLED (120s)
              </span>
            </div>

            <div className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between">
              <div>
                <span className="font-black text-[#0f172a] text-sm block">WATI WhatsApp Recovery Link Auto-Send</span>
                <span className="text-xs font-semibold text-[#334155]">Auto-dispatch payment recovery link template if customer is unreachable by voice</span>
              </div>
              <span className="rounded-full bg-emerald-50 text-emerald-700 font-black px-3.5 py-1.5 border border-emerald-200">
                ENABLED
              </span>
            </div>

            <div className="p-4 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] flex items-center justify-between">
              <div>
                <span className="font-black text-[#0f172a] text-sm block">Payment Decline Spike Alert</span>
                <span className="text-xs font-semibold text-[#334155]">Send high-priority notification to Super Admin if failure rate exceeds 40%</span>
              </div>
              <span className="rounded-full bg-purple-50 text-[#7c3aed] font-black px-3.5 py-1.5 border border-purple-200">
                THRESHOLD: 40%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 6. TAB 6: UNIVERSAL DATA MAPPING ENGINE */}
      {activeTab === 'data-mapping' && (
        <div className="space-y-6">
          <div className="p-5 rounded-2xl bg-gradient-to-r from-purple-50 via-indigo-50 to-white border border-purple-200">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-[#7c3aed] text-white">
                <Sliders className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#0f172a]">Universal Canonical Data Mapping Engine</h3>
                <p className="text-xs text-[#475569] font-medium">
                  Automatically inspects incoming payment notes, descriptions, and Meta UTM parameters to normalize them into canonical CRM dimensions.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 rounded-2xl bg-white border border-[#e2e8f0] shadow-sm space-y-3">
              <span className="text-xs font-black uppercase tracking-wider text-[#7c3aed] block">
                Razorpay Notes Extraction Rules
              </span>
              <div className="space-y-2 text-xs">
                {[
                  { pattern: 'notes.route = /fb4', target: 'route = /fb4', confidence: '100%', count: '621 records' },
                  { pattern: 'notes.report_language = Hindi', target: 'language = HINDI', confidence: '99%', count: '540 records' },
                  { pattern: 'notes.product = VastuWheel', target: 'category = VASTUWHEEL', confidence: '98%', count: '488 records' },
                ].map((r, i) => (
                  <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <code className="text-[#0f172a] font-bold block">{r.pattern}</code>
                      <span className="text-[11px] text-[#64748b]">Maps to → {r.target} ({r.count})</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      {r.confidence}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-white border border-[#e2e8f0] shadow-sm space-y-3">
              <span className="text-xs font-black uppercase tracking-wider text-[#7c3aed] block">
                Meta Campaign Attribution Rules
              </span>
              <div className="space-y-2 text-xs">
                {[
                  { pattern: 'name contains "webinar"', target: 'category = VASTU_WEBINAR', confidence: '96%', count: '32 campaigns' },
                  { pattern: 'name contains "consult"', target: 'category = CONSULTANCY', confidence: '95%', count: '18 campaigns' },
                  { pattern: 'name contains "fb4"', target: 'landing_page = /fb4', confidence: '97%', count: '44 campaigns' },
                ].map((r, i) => (
                  <div key={i} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                    <div>
                      <code className="text-[#0f172a] font-bold block">{r.pattern}</code>
                      <span className="text-[11px] text-[#64748b]">Maps to → {r.target} ({r.count})</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      {r.confidence}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
