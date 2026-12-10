'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Power,
  ShieldAlert,
  PhoneCall,
  RefreshCw,
  CheckCircle2,
  XCircle,
  KeyRound,
  Volume2,
  FileText,
  RotateCcw,
  Sparkles,
  Bot,
  DatabaseZap,
  Lock,
  Play,
  ArrowDownToLine,
  X,
  AlertTriangle,
  MessageSquare,
  Send,
  Copy,
  Edit3,
  Webhook,
} from 'lucide-react';
import { themeLabApi } from '../../../lib/api';

const STORAGE_KEY = 'leadpulse_testing_ai_rows_v4';

export interface SandboxMergedRow {
  rowId: string;
  label: string;
  scenarioType: 'PAYMENT_FAILED' | 'BUMP_OFFER_1799' | 'THANK_YOU_PAID';
  allowCall: boolean;
  isDialing?: boolean;
  isSendingWa?: boolean;

  // Custom AI Prompt & Mid-Call WhatsApp Config (Directly Visible & Editable!)
  aiPrompt: string;
  waLinkUrl: string;
  waLinkStatus: 'PENDING' | 'PAYMENT LINK SENT' | 'THANK YOU SENT' | 'FAILED' | 'NOT REQUIRED';
  waSentAt: string;
  waMessageId: string;

  // All 29 Lead Management Columns
  customer: string;
  phone: string;
  email: string;
  funnel: string;
  language: string;
  plan: string;
  upgrade: string;
  failedCount: string;
  finalStatus: string;
  revenue: string;
  netRevenue: string;
  feeTax: string;
  method: string;
  orderId: string;
  paymentId: string;
  failureReason: string;
  aiTelemateStatus: string;
  aiCallAttempts: string;
  aiCallDuration: string;
  aiCallOutcome: string;
  aiRecoveryLink: string;
  metaCampaign: string;
  metaAdset: string;
  metaAd: string;
  placement: string;
  attribution: string;
  adSpend: string;
  property: string;
  timestamp: string;

  // Merged AiTeleMate API Live Output Columns
  aiCallId: string;
  aiAgentName: string;
  aiCallDirection: string;
  aiCallStatus: string;
  aiDurationSec: string;
  aiCallDisposition: string;
  aiSentiments: string;
  aiClassification: string;
  aiSummary: string;
  aiTranscript: string;
  aiRecordingUrl: string;
  aiRequestedEmail: string;
  aiFromNumber: string;
  aiToNumber: string;
  aiCampaignName: string;
  aiErrorMessage: string;
  aiStartedAt: string;
  aiEndAt: string;
}

const DEFAULT_ROWS: SandboxMergedRow[] = [
  {
    rowId: 'test-row-1',
    label: 'Row 1 · Payment Failed',
    scenarioType: 'PAYMENT_FAILED',
    allowCall: false,
    aiPrompt:
      "Namaste Alfaz ji, main GlobalInch Vastu Wheel se bol rahi hu. Aapki ₹1,499 Vastu Wheel Report ki payment fail ho gayi hai. Kya main aapka Razorpay payment link aapke WhatsApp par bheju ya Email par? Customer jab WhatsApp confirm kare tabhi send_live_payment_link_whatsapp tool call karein aur tool se delivered=true milne ke baad hi bolein ki Ji sir, WhatsApp check kijiye link bhej diya hai.",
    waLinkUrl: 'https://report.globalinch.com/fb4/checkout',
    waLinkStatus: 'PENDING',
    waSentAt: '',
    waMessageId: '',

    customer: 'Alfaz (Failed Checkout Test)',
    phone: '+917217697876',
    email: 'test.failed@example.com',
    funnel: '/fb4/checkout',
    language: 'Hindi',
    plan: 'Vastu Report (₹1,499)',
    upgrade: 'NO',
    failedCount: '1',
    finalStatus: 'FAILED',
    revenue: '₹0',
    netRevenue: '₹0',
    feeTax: '₹0',
    method: 'UPI',
    orderId: 'order_SANDBOX_FAIL_01',
    paymentId: 'pay_SANDBOX_FAIL_01',
    failureReason: 'UPI PIN timeout at Razorpay checkout',
    aiTelemateStatus: 'READY (ISOLATED)',
    aiCallAttempts: '0',
    aiCallDuration: '0s',
    aiCallOutcome: 'PENDING_CALL',
    aiRecoveryLink: 'https://report.globalinch.com/fb4/checkout',
    metaCampaign: 'VW_Report - Sales - CBO - Hindi',
    metaAdset: 'Broad - 25-54 - Pan India',
    metaAd: 'VW_55 Jab se Naye Ghar',
    placement: 'Instagram Reels',
    attribution: 'META_MATCHED',
    adSpend: '₹184',
    property: 'GlobalInch / Vastu Wheel',
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),

    aiCallId: '',
    aiAgentName: '',
    aiCallDirection: 'outbound',
    aiCallStatus: 'IDLE',
    aiDurationSec: '0',
    aiCallDisposition: '',
    aiSentiments: '',
    aiClassification: '',
    aiSummary: '',
    aiTranscript: '',
    aiRecordingUrl: '',
    aiRequestedEmail: '',
    aiFromNumber: '',
    aiToNumber: '',
    aiCampaignName: '',
    aiErrorMessage: '',
    aiStartedAt: '',
    aiEndAt: '',
  },
  {
    rowId: 'test-row-2',
    label: 'Row 2 · ₹1,499 Paid (Bump Offer)',
    scenarioType: 'BUMP_OFFER_1799',
    allowCall: false,
    aiPrompt:
      "Hello Sir/Ma'am, GlobalInch Vastu Wheel se congratulations! Aap hamare lucky customer hain — aapko One-on-One Vastu Consultancy ka special Topup offer mila hai jiska real price ₹5,999 hai, lekin aaj sirf ₹1,799 mein mil raha hai. Kya main iska offer payment link aapke WhatsApp par bheju ya Email par? Customer jab WhatsApp confirm kare tabhi send_live_payment_link_whatsapp tool call karein aur delivered=true aane ke baad bolein ki WhatsApp check kijiye link chala gaya hai.",
    waLinkUrl: 'https://report.globalinch.com/fb4/thankyou',
    waLinkStatus: 'PENDING',
    waSentAt: '',
    waMessageId: '',

    customer: 'Amit Verma (Bump ₹1,799 Test)',
    phone: '+918888888888',
    email: 'test.bump@example.com',
    funnel: '/fb4/thankyou',
    language: 'Hindi',
    plan: 'Vastu Report (₹1,499)',
    upgrade: 'OFFER BUMP ₹1,799',
    failedCount: '0',
    finalStatus: 'PAID_1499_ONLY',
    revenue: '₹1,499',
    netRevenue: '₹1,469',
    feeTax: '₹30',
    method: 'UPI',
    orderId: 'order_SANDBOX_1499_02',
    paymentId: 'pay_SANDBOX_1499_02',
    failureReason: '— (Only Base ₹1,499 Paid)',
    aiTelemateStatus: 'READY (ISOLATED)',
    aiCallAttempts: '0',
    aiCallDuration: '0s',
    aiCallOutcome: 'OFFER_BUMP_UPSELL',
    aiRecoveryLink: 'https://report.globalinch.com/fb4/thankyou',
    metaCampaign: 'VW_Report - Sales - ABO - Hindi',
    metaAdset: 'Homeowners - 30-55',
    metaAd: 'VW_47 16 Sal ke Vastu mein',
    placement: 'Facebook Feed',
    attribution: 'META_MATCHED',
    adSpend: '₹240',
    property: 'GlobalInch / Vastu Wheel',
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),

    aiCallId: '',
    aiAgentName: '',
    aiCallDirection: 'outbound',
    aiCallStatus: 'IDLE',
    aiDurationSec: '0',
    aiCallDisposition: '',
    aiSentiments: '',
    aiClassification: '',
    aiSummary: '',
    aiTranscript: '',
    aiRecordingUrl: '',
    aiRequestedEmail: '',
    aiFromNumber: '',
    aiToNumber: '',
    aiCampaignName: '',
    aiErrorMessage: '',
    aiStartedAt: '',
    aiEndAt: '',
  },
  {
    rowId: 'test-row-3',
    label: 'Row 3 · Full Combo Paid (Thank You)',
    scenarioType: 'THANK_YOU_PAID',
    allowCall: false,
    aiPrompt:
      "Namaste Sir/Ma'am! Main GlobalInch Vastu Wheel se thank you call kar rahi hu. Aapke dono payments (Vastu Report ₹1,499 aur One-on-One Consultancy Topup ₹1,799) successfully receive ho gaye hain. Aapko kisi bhi tarah ki help chahiye ya koi question ho to batayein, hum aapki poori sahayata karenge.",
    waLinkUrl: '',
    waLinkStatus: 'NOT REQUIRED',
    waSentAt: '',
    waMessageId: '',

    customer: 'Neha Gupta (Full Combo Paid)',
    phone: '+917777777777',
    email: 'test.combo@example.com',
    funnel: '/fb4/thankyou',
    language: 'Hindi',
    plan: 'Vastu Report + 1-on-1 Consultancy',
    upgrade: 'YES (BOTH PAID)',
    failedCount: '0',
    finalStatus: 'CAPTURED',
    revenue: '₹3,298',
    netRevenue: '₹3,232',
    feeTax: '₹66',
    method: 'UPI',
    orderId: 'order_SANDBOX_BOTH_03',
    paymentId: 'pay_SANDBOX_BOTH_03',
    failureReason: '— (Both Paid)',
    aiTelemateStatus: 'READY (ISOLATED)',
    aiCallAttempts: '0',
    aiCallDuration: '0s',
    aiCallOutcome: 'THANK_YOU_CALL',
    aiRecoveryLink: '',
    metaCampaign: 'VW_Report - Sales - CBO - Open',
    metaAdset: 'Broad - 25-54',
    metaAd: 'VW_55 Jab se Naye Ghar',
    placement: 'Instagram Feed',
    attribution: 'META_MATCHED',
    adSpend: '₹195',
    property: 'GlobalInch / Vastu Wheel',
    timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),

    aiCallId: '',
    aiAgentName: '',
    aiCallDirection: 'outbound',
    aiCallStatus: 'IDLE',
    aiDurationSec: '0',
    aiCallDisposition: '',
    aiSentiments: '',
    aiClassification: '',
    aiSummary: '',
    aiTranscript: '',
    aiRecordingUrl: '',
    aiRequestedEmail: '',
    aiFromNumber: '',
    aiToNumber: '',
    aiCampaignName: '',
    aiErrorMessage: '',
    aiStartedAt: '',
    aiEndAt: '',
  },
];

const LEAD_EDIT_COLUMNS: Array<{
  key: keyof SandboxMergedRow;
  label: string;
  width: string;
}> = [
  { key: 'customer', label: 'Customer Profile', width: 'w-48' },
  { key: 'phone', label: 'Phone Number', width: 'w-36' },
  { key: 'email', label: 'Email ID', width: 'w-44' },
  { key: 'funnel', label: 'Landing Funnel', width: 'w-32' },
  { key: 'language', label: 'Report Language', width: 'w-28' },
  { key: 'plan', label: 'Product Plan', width: 'w-44' },
  { key: 'upgrade', label: 'Upgrade / Bump', width: 'w-36' },
  { key: 'failedCount', label: 'Failed Count', width: 'w-24' },
  { key: 'finalStatus', label: 'Final Outcome', width: 'w-32' },
  { key: 'revenue', label: 'Gross Revenue', width: 'w-24' },
  { key: 'netRevenue', label: 'Net Revenue', width: 'w-24' },
  { key: 'feeTax', label: 'Gateway Fee/Tax', width: 'w-28' },
  { key: 'method', label: 'Payment Method', width: 'w-28' },
  { key: 'orderId', label: 'Razorpay Order ID', width: 'w-44' },
  { key: 'paymentId', label: 'Payment ID', width: 'w-44' },
  { key: 'failureReason', label: 'Failure Reason', width: 'w-52' },
  { key: 'aiTelemateStatus', label: 'CRM AI Status', width: 'w-36' },
  { key: 'aiCallAttempts', label: 'CRM Attempts', width: 'w-24' },
  { key: 'aiCallDuration', label: 'CRM Duration', width: 'w-24' },
  { key: 'aiCallOutcome', label: 'CRM Call Outcome', width: 'w-36' },
  { key: 'aiRecoveryLink', label: 'AI Recovery Link', width: 'w-56' },
  { key: 'metaCampaign', label: 'Meta Campaign', width: 'w-48' },
  { key: 'metaAdset', label: 'Meta Ad Set', width: 'w-40' },
  { key: 'metaAd', label: 'Meta Ad / Video', width: 'w-40' },
  { key: 'placement', label: 'Placement / Medium', width: 'w-36' },
  { key: 'attribution', label: 'Attribution Source', width: 'w-32' },
  { key: 'adSpend', label: 'Ad Spend', width: 'w-24' },
  { key: 'property', label: 'Property', width: 'w-40' },
  { key: 'timestamp', label: 'Latest Timestamp', width: 'w-36' },
];

export const TestingAiView: React.FC = () => {
  const [rows, setRows] = useState<SandboxMergedRow[]>(DEFAULT_ROWS);
  const [powerEnabled, setPowerEnabled] = useState<boolean>(true);
  const [maskedKey, setMaskedKey] = useState<string>('agl_sk_BTq...Sa7i-cs');
  const [customApiKey, setCustomApiKey] = useState<string>('');
  const [showKeyEditor, setShowKeyEditor] = useState<boolean>(false);

  const [profile, setProfile] = useState<any>(null);
  const [agents, setAgents] = useState<any[]>([]);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('');
  const [phoneNumbers, setPhoneNumbers] = useState<any[]>([]);
  const [configuredCaller, setConfiguredCaller] = useState<string>('+919429391615');
  const [liveWebhookToolUrl, setLiveWebhookToolUrl] = useState<string>(
    'https://knife-friendship-ken-pure.trycloudflare.com/api/v1/ai-telemate-sandbox/mid-call-whatsapp-tool'
  );
  const [recentCalls, setRecentCalls] = useState<any[]>([]);
  const [waQrStatus, setWaQrStatus] = useState<{ connected: boolean; status: string; phoneNumber: string | null }>({
    connected: false,
    status: 'CHECKING',
    phoneNumber: null,
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [banner, setBanner] = useState<{ type: 'info' | 'error' | 'success' | 'warn'; text: string } | null>(null);
  const [transcriptModal, setTranscriptModal] = useState<{ title: string; transcript: string; summary?: string } | null>(
    null
  );
  const [promptModalIndex, setPromptModalIndex] = useState<number | null>(null);
  const pollingRef = useRef<Record<string, NodeJS.Timeout>>({});

  // Restore saved 3 test rows from browser storage (zero CRM DB)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 3) {
          setRows(
            parsed.map((r, i) => ({
              ...DEFAULT_ROWS[i],
              ...r,
              isDialing: false,
              isSendingWa: false,
            }))
          );
        }
      }
    } catch {
      // Ignore corrupt storage
    }
    return () => {
      Object.values(pollingRef.current).forEach(clearInterval);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
    } catch {
      // Ignore quota errors
    }
  }, [rows]);

  const applyWaDispatchMap = useCallback((waMap: Record<string, any> | undefined) => {
    if (!waMap) return;
    setRows((prev) =>
      prev.map((row) => {
        const d = waMap[row.rowId];
        if (!d) return row;
        return {
          ...row,
          waLinkStatus: d.status || row.waLinkStatus,
          waSentAt: d.sentAt ? String(d.sentAt).slice(11, 19) : row.waSentAt,
          waMessageId: d.messageId || row.waMessageId,
        };
      })
    );
  }, []);

  const loadSandboxStatus = useCallback(async () => {
    setLoading(true);
    try {
      const data = await themeLabApi.getAiTelemateSandboxStatus();
      setPowerEnabled(Boolean(data.powerEnabled));
      if (data.maskedApiKey) setMaskedKey(data.maskedApiKey);
      setProfile(data.profile || null);
      if (data.whatsappQr) setWaQrStatus(data.whatsappQr);
      applyWaDispatchMap(data.waDispatches);

      const agentList = Array.isArray(data.agents) ? data.agents : [];
      setAgents(agentList);
      setPhoneNumbers(Array.isArray(data.phoneNumbers) ? data.phoneNumbers : []);
      if (data.configuredCallerNumber) setConfiguredCaller(data.configuredCallerNumber);
      if (data.publicWebhookToolUrl) setLiveWebhookToolUrl(data.publicWebhookToolUrl);
      setRecentCalls(Array.isArray(data.recentCalls) ? data.recentCalls : []);

      setSelectedAgentId((prev) => {
        if (prev && agentList.some((a: any) => a.id === prev)) return prev;
        const sandboxAg = agentList.find((a: any) => a.id === data.sandboxAgentId);
        const preferredOutbound = sandboxAg || agentList.find((a: any) => a.callType === 'outbound') || agentList[0];
        return preferredOutbound?.id || '';
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to load AI Telemate sandbox status.' });
    } finally {
      setLoading(false);
    }
  }, [applyWaDispatchMap]);

  useEffect(() => {
    loadSandboxStatus();
  }, [loadSandboxStatus]);

  const handleTogglePower = async () => {
    const nextState = !powerEnabled;
    try {
      const res = await themeLabApi.toggleAiTelematePower(nextState);
      setPowerEnabled(Boolean(res.powerEnabled));
      setBanner({
        type: nextState ? 'success' : 'warn',
        text: res.message || (nextState ? 'AI Calling Power ON' : 'EMERGENCY POWER OFF ACTIVE'),
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not toggle power switch.' });
    }
  };

  const handleSaveApiKeyOverride = async () => {
    try {
      const res = await themeLabApi.updateAiTelemateSandboxKey(customApiKey);
      setMaskedKey(res.maskedApiKey || maskedKey);
      setShowKeyEditor(false);
      setBanner({ type: 'success', text: 'Sandbox API key updated! Re-checking profile & write scope...' });
      await loadSandboxStatus();
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to update key.' });
    }
  };

  const updateRowField = (index: number, field: keyof SandboxMergedRow, value: any) => {
    setRows((prev) => prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)));
  };

  const mapCallOutputIntoRow = useCallback((rowIndex: number, call: any, waDispatch?: any) => {
    const sentimentStr =
      call.sentiments && typeof call.sentiments === 'object'
        ? `${call.sentiments.category || ''} (${call.sentiments.score ?? ''})`.trim()
        : String(call.sentiments || '');

    setRows((prev) =>
      prev.map((row, idx) =>
        idx === rowIndex
          ? {
              ...row,
              aiCallId: call.id || row.aiCallId,
              aiAgentName: call.agentName || row.aiAgentName,
              aiCallDirection: call.callDirection || row.aiCallDirection,
              aiCallStatus: String(call.status || 'UNKNOWN').toUpperCase(),
              aiDurationSec: String(call.callDuration ?? '0'),
              aiCallDisposition: call.callDisposition || '',
              aiSentiments: sentimentStr,
              aiClassification: call.classification || '',
              aiSummary: call.aiSummary || '',
              aiTranscript: call.transcript || '',
              aiRecordingUrl: call.recordingUrl || '',
              aiRequestedEmail: call.requestedEmail || '',
              aiFromNumber: call.fromNumber || '',
              aiToNumber: call.toNumber || '',
              aiCampaignName: call.campaignName || '',
              aiErrorMessage: call.errorMessage || '',
              aiStartedAt: call.startedAt ? String(call.startedAt).slice(0, 19).replace('T', ' ') : '',
              aiEndAt: call.endAt ? String(call.endAt).slice(0, 19).replace('T', ' ') : '',
              aiTelemateStatus: String(call.status || row.aiTelemateStatus).toUpperCase(),
              aiCallDuration: `${call.callDuration ?? 0}s`,
              aiCallOutcome: call.callDisposition || call.classification || row.aiCallOutcome,
              waLinkStatus: waDispatch?.status || row.waLinkStatus,
              waSentAt: waDispatch?.sentAt ? String(waDispatch.sentAt).slice(11, 19) : row.waSentAt,
              waMessageId: waDispatch?.messageId || row.waMessageId,
            }
          : row
      )
    );
  }, []);

  const handleLoadCallDetailToRow = async (callId: string, rowIndex: number) => {
    try {
      const res = await themeLabApi.getAiTelemateCallDetail(callId);
      if (res?.call) {
        mapCallOutputIntoRow(rowIndex, res.call, res.waDispatch);
        setBanner({
          type: 'success',
          text: `Synced live AiTeleMate call (${callId.slice(0, 8)}...) into Row ${rowIndex + 1} (Zero CRM DB writes).`,
        });
      }
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Could not fetch call detail.' });
    }
  };

  const handleSendWhatsAppLinkNow = async (rowIndex: number) => {
    const row = rows[rowIndex];
    if (!powerEnabled) {
      setBanner({ type: 'warn', text: 'POWER OFF is active! Turn AI Power ON before sending WhatsApp.' });
      return;
    }
    updateRowField(rowIndex, 'isSendingWa', true);
    try {
      const res = await themeLabApi.sendAiTelemateSandboxWhatsApp({
        rowId: row.rowId,
        phoneNumber: row.phone,
        customerName: row.customer,
        scenarioType: row.scenarioType,
        linkUrl: row.waLinkUrl,
        callId: row.aiCallId || undefined,
      });
      if (res?.dispatch) {
        setRows((prev) =>
          prev.map((r, i) =>
            i === rowIndex
              ? {
                  ...r,
                  waLinkStatus: res.dispatch.status,
                  waSentAt: res.dispatch.sentAt ? String(res.dispatch.sentAt).slice(11, 19) : 'JUST NOW',
                  waMessageId: res.dispatch.messageId || '',
                }
              : r
          )
        );
        setBanner({
          type: 'success',
          text: `WhatsApp sent from connected QR (${waQrStatus.phoneNumber || 'QR Active'}) -> ${res.dispatch.phoneNumber} (${res.dispatch.status})!`,
        });
      }
    } catch (err: any) {
      updateRowField(rowIndex, 'waLinkStatus', 'FAILED');
      setBanner({ type: 'error', text: err?.message || 'WhatsApp dispatch failed.' });
    } finally {
      updateRowField(rowIndex, 'isSendingWa', false);
    }
  };

  const handleTriggerRowCall = async (rowIndex: number, recordOnly: boolean = false) => {
    const row = rows[rowIndex];
    if (!powerEnabled) {
      setBanner({ type: 'warn', text: 'POWER OFF is active! Turn AI Call Power ON to allow test calls.' });
      return;
    }
    if (!row.allowCall) {
      setBanner({ type: 'warn', text: `${row.label} has "Allow Call" OFF. Enable row Allow toggle first.` });
      return;
    }
    if (!selectedAgentId) {
      setBanner({ type: 'error', text: 'Please select an AiTeleMate outbound agent first.' });
      return;
    }

    updateRowField(rowIndex, 'isDialing', true);
    updateRowField(rowIndex, 'aiErrorMessage', '');

    const midCallWebhookUrl = liveWebhookToolUrl;

    const activeCaller =
      phoneNumbers.find((p: any) => String(p?.number || '').includes('9429391615')) || phoneNumbers[0];

    try {
      const res = await themeLabApi.triggerAiTelemateTestCall({
        rowId: row.rowId,
        allowCall: row.allowCall,
        agentId: selectedAgentId,
        phoneNumber: row.phone,
        customerName: row.customer,
        email: row.email,
        prompt: row.aiPrompt,
        scenarioType: row.scenarioType,
        whatsappLink: row.waLinkUrl,
        midCallWebhookUrl,
        fromPhoneNumberId: activeCaller?.id,
        telephonyConfigId: activeCaller?.phoneConfigId,
        recordOnly,
        customFields: {
          plan: row.plan,
          funnel: row.funnel,
          language: row.language,
          failureReason: row.failureReason,
          metaCampaign: row.metaCampaign,
          orderId: row.orderId,
          finalStatus: row.finalStatus,
        },
      });

      if (res?.call) {
        mapCallOutputIntoRow(rowIndex, res.call);
        const callId = res.call.id;
        setBanner({
          type: 'success',
          text: recordOnly
            ? `Dry-Run Test Call created via +919429391615 (Call ID: ${callId || 'synced'}) — API + Prompt Publish verified without ringing!`
            : `Live AI Call dialing ${row.phone} from ${res.callerNumber || '+919429391615'} (ID: ${callId || 'live'})! Auto-syncing transcript, audio & WhatsApp...`,
        });

        if (callId && !recordOnly) {
          if (pollingRef.current[row.rowId]) clearInterval(pollingRef.current[row.rowId]);
          pollingRef.current[row.rowId] = setInterval(async () => {
            try {
              const detail = await themeLabApi.getAiTelemateCallDetail(callId);
              if (detail?.call) {
                mapCallOutputIntoRow(rowIndex, detail.call, detail.waDispatch);
                const st = String(detail.call.status || '').toLowerCase();
                if (st === 'completed' || st === 'failed' || st === 'cancelled' || st === 'no_answer' || st === 'success') {
                  clearInterval(pollingRef.current[row.rowId]);
                }
              }
            } catch {
              // continue polling quietly
            }
          }, 3000);
        }
      }
    } catch (err: any) {
      const msg = err?.message || 'Test call failed';
      updateRowField(rowIndex, 'aiCallStatus', 'BLOCKED / ERROR');
      updateRowField(rowIndex, 'aiErrorMessage', msg);
      setBanner({ type: msg.includes('FORBIDDEN_SCOPE') || msg.includes('calls:create') ? 'warn' : 'error', text: msg });
    } finally {
      updateRowField(rowIndex, 'isDialing', false);
    }
  };

  const handlePublishPromptOnly = async (rowIndex: number) => {
    const row = rows[rowIndex];
    if (!selectedAgentId) {
      setBanner({ type: 'error', text: 'Select an agent first before publishing prompt.' });
      return;
    }
    try {
      const res = await themeLabApi.publishAiTelematePrompt({
        agentId: selectedAgentId,
        prompt: row.aiPrompt,
        whatsappLink: row.waLinkUrl,
      });
      setBanner({
        type: 'success',
        text: `${row.label} prompt published live to AiTeleMate Voice Engine (${res?.message || 'Published'})!`,
      });
    } catch (err: any) {
      setBanner({ type: 'error', text: err?.message || 'Failed to publish prompt.' });
    }
  };

  const handleResetRows = () => {
    setRows(DEFAULT_ROWS);
    localStorage.removeItem(STORAGE_KEY);
    setBanner({ type: 'info', text: 'All 3 scenario test rows reset cleanly (Allow Call = OFF).' });
  };

  const webhookToolUrl = liveWebhookToolUrl;

  return (
    <div className="space-y-5">
      {/* Safety Control & Scope Guide Header Card */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <DatabaseZap className="w-3.5 h-3.5" />
                ZERO PRODUCTION DB TOUCHED
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                <Lock className="w-3.5 h-3.5" />
                3 SCENARIO TEST ROWS
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                  waQrStatus.connected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                {waQrStatus.connected
                  ? `WhatsApp QR Connected (${waQrStatus.phoneNumber || 'Active'})`
                  : 'WhatsApp QR Disconnected'}
              </span>
              {profile && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  {profile.name} · {Number(profile.credits || 0).toLocaleString('en-IN')} Credits
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-[#1e1b4b]">
              AI Telemate 3-Scenario Testing Sandbox + Real-Time WhatsApp QR Link Automation
            </h2>
            <p className="text-xs text-slate-500">
              Row 1 = <strong>Payment Failed</strong> (Checkout Link) · Row 2 = <strong>₹1,499 Paid Bump ₹1,799 Offer</strong> (Thankyou Offer Link) · Row 3 = <strong>Full Paid Thank You</strong>. Har row mein custom <strong>AI Prompt</strong> editable hai.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleTogglePower}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs shadow-sm transition-all cursor-pointer border ${
                powerEnabled
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700'
                  : 'bg-rose-600 hover:bg-rose-700 text-white border-rose-800 animate-pulse'
              }`}
            >
              <Power className="w-4 h-4" />
              {powerEnabled ? 'AI POWER ON (Click to Power OFF)' : 'POWER OFF — ALL STOPPED'}
            </button>

            <button
              onClick={loadSandboxStatus}
              disabled={loading}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Sync Live API
            </button>

            <button
              onClick={handleResetRows}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset 3 Rows
            </button>
          </div>
        </div>

        {/* Agent Selector + Key + Mid-Call WhatsApp Webhook URL */}
        <div className="pt-3 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-2 gap-3 items-center">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-bold text-slate-600 flex items-center gap-1.5">
              <Bot className="w-4 h-4 text-indigo-600" />
              Agent:
            </label>
            <select
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
              className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 text-slate-800 focus:outline-none"
            >
              {agents.length === 0 ? (
                <option value="">Loading agents...</option>
              ) : (
                agents.map((ag: any) => (
                  <option key={ag.id} value={ag.id}>
                    {ag.name} ({ag.callType?.toUpperCase()} · {ag.status})
                  </option>
                ))
              )}
            </select>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg border border-slate-200">
              <KeyRound className="w-3 h-3 text-slate-500" />
              {maskedKey}
            </span>
            <button
              onClick={() => setShowKeyEditor((v) => !v)}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 px-2 py-1 rounded hover:bg-indigo-50 cursor-pointer"
            >
              {showKeyEditor ? 'Cancel' : 'Update Key'}
            </button>
          </div>

          {/* Mid-Call Real-Time WhatsApp Trigger Webhook */}
          <div className="flex items-center justify-between gap-2 bg-purple-50/70 border border-purple-200 rounded-xl px-3 py-2">
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase text-purple-800 flex items-center gap-1">
                <Webhook className="w-3 h-3" />
                Mid-Call Real-Time WhatsApp Tool URL (AiTeleMate HTTP Tool)
              </div>
              <div className="text-[11px] font-mono text-purple-950 truncate">{webhookToolUrl}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(webhookToolUrl);
                setBanner({ type: 'info', text: 'Copied Mid-Call WhatsApp Tool URL to clipboard!' });
              }}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-700 text-white text-[11px] font-bold hover:bg-purple-800 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              Copy URL
            </button>
          </div>
        </div>

        {/* API Status & Caller Number Sync Banner */}
        <div
          className={`rounded-xl px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 border ${
            phoneNumbers.length > 0
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : 'bg-amber-50/80 border-amber-200 text-amber-950'
          }`}
        >
          <div>
            {phoneNumbers.length > 0 ? (
              <>
                <strong>Caller Number Active ({configuredCaller}):</strong> Synced in AiTeleMate Voice Engine (`{phoneNumbers.length}` number active) + Auto Prompt Sync via `PUT /agents` ready!
              </>
            ) : (
              <>
                <strong>Outbound Agent Ready (`LeadPulse Sandbox Outbound AI` · Caller `{configuredCaller}`):</strong> Custom Agent created &amp; Auto Prompt Sync wired! Lekin AiTeleMate REST API mein `POST /phone-numbers` endpoint nahi hai (`404`) aur `GET /phone-numbers` abhi `0` dikha raha hai — kripya ek baar <strong>AiTeleMate Web Dashboard → Phone Configuration / Phone Numbers</strong> mein <strong>`9429391615`</strong> add karke Sync button dabayein, fir <strong>Call AI</strong> turant `+917217697876` par ring karega!
              </>
            )}
          </div>
        </div>

        {showKeyEditor && (
          <div className="flex flex-wrap items-center gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <input
              type="text"
              value={customApiKey}
              onChange={(e) => setCustomApiKey(e.target.value)}
              placeholder="Paste write-enabled AiTeleMate API Key (agl_sk_... with calls:create)"
              className="flex-1 min-w-[260px] text-xs px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono"
            />
            <button
              onClick={handleSaveApiKeyOverride}
              className="px-3.5 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
            >
              Apply Key
            </button>
          </div>
        )}

        {!powerEnabled && (
          <div className="flex items-center gap-2.5 bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-2.5 rounded-xl text-xs font-semibold">
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-600" />
            Master Kill Switch is OFF — both outbound AI calls and sandbox WhatsApp dispatches are hard-blocked.
          </div>
        )}

        {banner && (
          <div
            className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border ${
              banner.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : banner.type === 'warn'
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : banner.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {banner.type === 'error' ? (
                <XCircle className="w-4 h-4 shrink-0" />
              ) : banner.type === 'warn' ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
            <button onClick={() => setBanner(null)} className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {/* Quick 3-Scenario Command Cards (Zero Horizontal Scroll Control Deck) */}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {rows.map((row, idx) => {
          const canDial = powerEnabled && row.allowCall && !row.isDialing;
          const accent =
            row.scenarioType === 'PAYMENT_FAILED'
              ? 'border-rose-200 bg-rose-50/30'
              : row.scenarioType === 'BUMP_OFFER_1799'
                ? 'border-amber-200 bg-amber-50/30'
                : 'border-emerald-200 bg-emerald-50/30';
          return (
            <div key={row.rowId} className={`bg-white rounded-2xl border shadow-theme-card p-4 flex flex-col justify-between gap-3 ${accent}`}>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#1e1b4b]">{row.label}</div>
                    <div className="text-[10px] font-semibold text-slate-500">
                      Caller: {phoneNumbers[0]?.number || configuredCaller} → Target: {row.phone}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateRowField(idx, 'allowCall', !row.allowCall)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold border cursor-pointer ${
                      row.allowCall
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {row.allowCall ? 'CALL ALLOWED' : 'CALL BLOCKED'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Customer Name</label>
                    <input
                      type="text"
                      value={row.customer}
                      onChange={(e) => updateRowField(idx, 'customer', e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">Target Phone</label>
                    <input
                      type="text"
                      value={row.phone}
                      onChange={(e) => updateRowField(idx, 'phone', e.target.value)}
                      className="w-full text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-mono font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold text-slate-600 uppercase">AI Spoken Prompt (Hindi / Hinglish)</label>
                    <button
                      type="button"
                      onClick={() => handlePublishPromptOnly(idx)}
                      className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      Publish Prompt ↑
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={row.aiPrompt}
                    onChange={(e) => updateRowField(idx, 'aiPrompt', e.target.value)}
                    className="w-full text-[11px] leading-relaxed px-2.5 py-2 rounded-xl border border-slate-200 bg-white focus:border-indigo-500 focus:outline-none text-slate-800"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold text-slate-600 uppercase">WhatsApp Payment / Offer Link</label>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold ${
                        row.waLinkStatus === 'PAYMENT LINK SENT' || row.waLinkStatus === 'THANK YOU SENT'
                          ? 'bg-emerald-600 text-white'
                          : row.waLinkStatus === 'NOT REQUIRED'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {row.waLinkStatus}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={row.waLinkUrl}
                    onChange={(e) => updateRowField(idx, 'waLinkUrl', e.target.value)}
                    placeholder="No payment link required"
                    className="w-full text-[11px] font-mono px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                  />
                </div>

                {/* Live Telemetry Preview inside Card */}
                {(row.aiCallId || row.aiErrorMessage || row.aiRecordingUrl) && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-700">Status: {row.aiCallStatus}</span>
                      <span className="text-slate-500 tabular-nums">{row.aiDurationSec}s · {row.aiSentiments || 'N/A'}</span>
                    </div>
                    {row.aiRecordingUrl && <audio controls preload="none" src={row.aiRecordingUrl} className="h-7 w-full" />}
                    {row.aiSummary && <div className="text-slate-600 line-clamp-2">{row.aiSummary}</div>}
                    {row.aiErrorMessage && <div className="text-rose-700 font-semibold">{row.aiErrorMessage}</div>}
                    {row.aiTranscript && (
                      <button
                        type="button"
                        onClick={() => setTranscriptModal({ title: `${row.label} · ${row.customer}`, transcript: row.aiTranscript, summary: row.aiSummary })}
                        className="text-[10px] font-bold text-purple-700 hover:underline cursor-pointer"
                      >
                        Read Full Transcript →
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!canDial}
                  onClick={() => handleTriggerRowCall(idx, false)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                    canDial ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-sm' : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  {row.isDialing ? 'Dialing...' : 'Call AI (Live Ring)'}
                </button>
                <button
                  type="button"
                  disabled={!powerEnabled || row.isSendingWa}
                  onClick={() => handleSendWhatsAppLinkNow(idx)}
                  className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold border transition-all ${
                    powerEnabled ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 cursor-pointer' : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  {row.isSendingWa ? 'Sending...' : 'Send WA Link'}
                </button>
                <button
                  type="button"
                  disabled={!canDial}
                  onClick={() => handleTriggerRowCall(idx, true)}
                  className="py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Dry Run (No Ring)
                </button>
                <button
                  type="button"
                  onClick={() => row.aiCallId ? handleLoadCallDetailToRow(row.aiCallId, idx) : loadSandboxStatus()}
                  className="py-1.5 px-2.5 rounded-lg text-[11px] font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                >
                  Sync Output
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Unified 3-Row Merged Table */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <div>
            <h3 className="text-sm font-bold text-[#1e1b4b]">
              Merged 3-Row Scenario Sandbox Table (Prompts + Mid-Call WhatsApp QR + 29 Lead Cols + 16 AI API Cols)
            </h3>
            <p className="text-[11px] text-slate-500">
              Left sticky controls → Custom AI Prompt &amp; WhatsApp Payment Link + Live WA Sent Status → Lead Management inputs → AiTeleMate live recording/transcript.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-max min-w-full border-collapse text-left">
            <thead>
              <tr className="text-[10px] font-extrabold uppercase tracking-wider">
                <th colSpan={3} className="px-3 py-1.5 bg-slate-900 text-white border-r border-slate-700 sticky left-0 z-20">
                  Safety Gate &amp; Actions
                </th>
                <th colSpan={3} className="px-3 py-1.5 bg-emerald-950 text-emerald-100 border-r border-emerald-800">
                  AI Script Prompt &amp; Real-Time WhatsApp QR Link
                </th>
                <th colSpan={LEAD_EDIT_COLUMNS.length} className="px-3 py-1.5 bg-indigo-950 text-indigo-100 border-r border-indigo-800">
                  Lead Management Schema (29 Editable Fields)
                </th>
                <th colSpan={16} className="px-3 py-1.5 bg-purple-950 text-purple-100">
                  AiTeleMate v1 REST API Live Output Columns
                </th>
              </tr>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase">
                <th className="px-3 py-2.5 bg-slate-50 sticky left-0 z-20 border-r border-slate-200 w-36">Scenario Row</th>
                <th className="px-3 py-2.5 bg-slate-50 sticky left-[144px] z-20 border-r border-slate-200 w-28">Allow Call</th>
                <th className="px-3 py-2.5 bg-slate-50 sticky left-[256px] z-20 border-r border-slate-200 w-40 shadow-sm">
                  Call AI / Test WA
                </th>

                <th className="px-3 py-2.5 border-r border-slate-100 bg-emerald-50/50 text-emerald-950 w-80">
                  AI Voice Prompt (Jo AI Bolega)
                </th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-emerald-50/50 text-emerald-950 w-64">
                  WhatsApp Payment / Offer Link
                </th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-emerald-50/50 text-emerald-950 w-44">
                  WhatsApp Delivery Status
                </th>

                {LEAD_EDIT_COLUMNS.map((col) => (
                  <th key={col.key} className={`px-3 py-2.5 border-r border-slate-100 bg-indigo-50/40 text-indigo-900 ${col.width}`}>
                    {col.label}
                  </th>
                ))}

                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-44">AI Call ID</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-36">AI Agent Name</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-24">Direction</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-32">Live Call Status</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-24">Duration (s)</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-36">Disposition</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-32">Sentiment</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-40">Classification</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-64">AI Summary</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-44">Transcript</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-60">Recording Audio</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-40">Requested Email</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-36">From Number</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-36">To Number</th>
                <th className="px-3 py-2.5 border-r border-slate-100 bg-purple-50/50 text-purple-900 w-40">Started / End At</th>
                <th className="px-3 py-2.5 bg-purple-50/50 text-purple-900 w-56">API Error / Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {rows.map((row, idx) => {
                const canDial = powerEnabled && row.allowCall && !row.isDialing;
                return (
                  <tr key={row.rowId} className="hover:bg-slate-50/60 align-top">
                    {/* Sticky Safety Columns */}
                    <td className="px-3 py-3 bg-white sticky left-0 z-10 border-r border-slate-200 font-bold text-[#1e1b4b] w-36">
                      <div>{row.label}</div>
                      <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-100 text-slate-600">
                        {row.scenarioType}
                      </span>
                    </td>
                    <td className="px-3 py-3 bg-white sticky left-[144px] z-10 border-r border-slate-200 w-28">
                      <button
                        type="button"
                        onClick={() => updateRowField(idx, 'allowCall', !row.allowCall)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                          row.allowCall
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                            : 'bg-slate-100 text-slate-500 border-slate-200'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${row.allowCall ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {row.allowCall ? 'ALLOWED' : 'BLOCKED'}
                      </button>
                    </td>
                    <td className="px-3 py-3 bg-white sticky left-[256px] z-10 border-r border-slate-200 shadow-sm w-40">
                      <div className="flex flex-col gap-1.5">
                        <button
                          type="button"
                          disabled={!canDial}
                          onClick={() => handleTriggerRowCall(idx)}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
                            canDial
                              ? 'bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer shadow-sm'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          {row.isDialing ? 'Dialing...' : 'Call AI'}
                        </button>
                        <button
                          type="button"
                          disabled={!powerEnabled || row.isSendingWa}
                          onClick={() => handleSendWhatsAppLinkNow(idx)}
                          className={`inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all ${
                            powerEnabled
                              ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200 cursor-pointer'
                              : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                          }`}
                        >
                          <Send className="w-3 h-3" />
                          {row.isSendingWa ? 'Sending WA...' : 'Send WA Link Now'}
                        </button>
                        {row.aiCallId && (
                          <button
                            type="button"
                            onClick={() => handleLoadCallDetailToRow(row.aiCallId, idx)}
                            className="inline-flex items-center justify-center gap-1 px-2 py-1 rounded text-[10px] font-semibold bg-purple-50 text-purple-700 hover:bg-purple-100 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Sync Call Output
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Custom AI Prompt + WhatsApp Link + Status Columns */}
                    <td className="px-2 py-2 border-r border-slate-100 bg-emerald-50/10">
                      <div className="space-y-1 w-80">
                        <textarea
                          rows={3}
                          value={row.aiPrompt}
                          onChange={(e) => updateRowField(idx, 'aiPrompt', e.target.value)}
                          placeholder="Yahan AI ka Prompt likhein (jo customer se bolna hai)..."
                          className="w-full text-[11px] leading-relaxed px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white focus:border-emerald-500 focus:outline-none text-slate-800"
                        />
                        <button
                          type="button"
                          onClick={() => setPromptModalIndex(idx)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          Expand Full Prompt Editor
                        </button>
                      </div>
                    </td>

                    <td className="px-2 py-2 border-r border-slate-100 bg-emerald-50/10">
                      <input
                        type="text"
                        value={row.waLinkUrl}
                        onChange={(e) => updateRowField(idx, 'waLinkUrl', e.target.value)}
                        placeholder="https://report.globalinch.com/..."
                        className="w-64 text-[11px] font-mono px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white focus:border-emerald-500 focus:outline-none text-slate-800"
                      />
                    </td>

                    <td className="px-3 py-2.5 border-r border-slate-100 bg-emerald-50/10 w-44">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                          row.waLinkStatus === 'PAYMENT LINK SENT' || row.waLinkStatus === 'THANK YOU SENT'
                            ? 'bg-emerald-600 text-white'
                            : row.waLinkStatus === 'FAILED'
                              ? 'bg-rose-600 text-white'
                              : row.waLinkStatus === 'NOT REQUIRED'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {row.waLinkStatus}
                      </span>
                      {row.waSentAt && (
                        <div className="text-[10px] text-emerald-700 font-semibold mt-1">
                          Sent @ {row.waSentAt}
                        </div>
                      )}
                    </td>

                    {/* 29 Lead Management Editable Columns */}
                    {LEAD_EDIT_COLUMNS.map((col) => (
                      <td key={col.key} className="px-2 py-2 border-r border-slate-100">
                        <input
                          type="text"
                          value={String(row[col.key] ?? '')}
                          onChange={(e) => updateRowField(idx, col.key, e.target.value)}
                          className={`${col.width} text-xs px-2 py-1.5 rounded-md border border-slate-200 bg-white focus:border-indigo-400 focus:outline-none text-slate-800`}
                        />
                      </td>
                    ))}

                    {/* 16 AiTeleMate Live Output Columns */}
                    <td className="px-3 py-2 border-r border-slate-100 font-mono text-[11px] text-slate-700">
                      {row.aiCallId || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 font-semibold text-slate-800">
                      {row.aiAgentName || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 uppercase text-[11px] font-semibold text-slate-600">
                      {row.aiCallDirection || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          row.aiCallStatus === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-700'
                            : row.aiCallStatus.includes('ERROR') || row.aiCallStatus.includes('BLOCKED')
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {row.aiCallStatus || 'IDLE'}
                      </span>
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 tabular-nums font-semibold">
                      {row.aiDurationSec ? `${row.aiDurationSec}s` : '0s'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 text-slate-700">
                      {row.aiCallDisposition || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 text-slate-700">
                      {row.aiSentiments || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 text-slate-700">
                      {row.aiClassification || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 text-[11px] text-slate-700 max-w-[260px]">
                      <div className="line-clamp-3">{row.aiSummary || '—'}</div>
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100">
                      {row.aiTranscript ? (
                        <button
                          type="button"
                          onClick={() =>
                            setTranscriptModal({
                              title: `${row.label} · ${row.customer}`,
                              transcript: row.aiTranscript,
                              summary: row.aiSummary,
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 text-[11px] font-bold cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Read Transcript
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100">
                      {row.aiRecordingUrl ? (
                        <audio controls preload="none" src={row.aiRecordingUrl} className="h-8 w-52" />
                      ) : (
                        <span className="text-slate-400">No audio yet</span>
                      )}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 text-slate-700">
                      {row.aiRequestedEmail || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 font-mono text-[11px]">
                      {row.aiFromNumber || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 font-mono text-[11px]">
                      {row.aiToNumber || '—'}
                    </td>
                    <td className="px-3 py-2 border-r border-slate-100 text-[11px] text-slate-600">
                      <div>{row.aiStartedAt || '—'}</div>
                      <div className="text-slate-400">{row.aiEndAt || ''}</div>
                    </td>
                    <td className="px-3 py-2 text-[11px] text-rose-700 font-medium max-w-[240px]">
                      {row.aiErrorMessage || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Read-Only AiTeleMate Calls Reference Feed */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#1e1b4b] flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-purple-600" />
              Live AiTeleMate API Feed (`GET /calls`) — Inspect Real Recording &amp; Map Into Row 1 / 2 / 3
            </h3>
            <p className="text-xs text-slate-500">
              Click Row 1 / 2 / 3 to preview how real call recordings, transcripts &amp; dispositions look inside the merged sandbox table.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
            {recentCalls.length} Live API Records
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {recentCalls.slice(0, 6).map((call: any) => (
            <div
              key={call.id}
              className="border border-slate-200 rounded-xl p-4 bg-slate-50/40 hover:bg-white transition-colors space-y-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-[#1e1b4b]">
                    {call.contactName || 'Unknown Contact'} · <span className="font-mono">{call.toNumber || call.contactPhone}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Agent: <strong>{call.agentName || 'N/A'}</strong> · Status:{' '}
                    <span className="font-semibold text-emerald-700">{call.status}</span> · {call.callDuration || 0}s
                  </div>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {call.callDisposition || call.classification || 'CALL'}
                </span>
              </div>

              {call.aiSummary && (
                <p className="text-[11px] text-slate-600 bg-white p-2.5 rounded-lg border border-slate-100 line-clamp-3">
                  {call.aiSummary}
                </p>
              )}

              {call.recordingUrl && (
                <audio controls preload="none" src={call.recordingUrl} className="h-8 w-full" />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2].map((rIdx) => (
                    <button
                      key={rIdx}
                      type="button"
                      onClick={() => handleLoadCallDetailToRow(call.id, rIdx)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-indigo-600 text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <ArrowDownToLine className="w-3 h-3" />
                      Row {rIdx + 1}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const detail = await themeLabApi.getAiTelemateCallDetail(call.id);
                    if (detail?.call) {
                      setTranscriptModal({
                        title: `${detail.call.contactName || 'Call'} · ${detail.call.toNumber || ''}`,
                        transcript: detail.call.transcript || 'No transcript text available.',
                        summary: detail.call.aiSummary,
                      });
                    }
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-purple-700 hover:text-purple-900 cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  Inspect Transcript
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Expanded Prompt Editor Modal */}
      {promptModalIndex !== null && rows[promptModalIndex] && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h4 className="text-sm font-bold text-[#1e1b4b]">
                  Edit AI Voice Prompt · {rows[promptModalIndex].label}
                </h4>
                <p className="text-[11px] text-slate-500">
                  Jo aap yahan likhoge wahi AI customer ko bolega &amp; WhatsApp tool trigger par yeh link bhejega.
                </p>
              </div>
              <button
                onClick={() => setPromptModalIndex(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">AI Spoken Script / Prompt</label>
                <textarea
                  rows={6}
                  value={rows[promptModalIndex].aiPrompt}
                  onChange={(e) => updateRowField(promptModalIndex, 'aiPrompt', e.target.value)}
                  className="w-full text-xs leading-relaxed p-3 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Mid-Call WhatsApp Payment / Offer Link
                </label>
                <input
                  type="text"
                  value={rows[promptModalIndex].waLinkUrl}
                  onChange={(e) => updateRowField(promptModalIndex, 'waLinkUrl', e.target.value)}
                  className="w-full text-xs font-mono p-2.5 rounded-xl border border-slate-200 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPromptModalIndex(null)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                >
                  Save &amp; Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Transcript Modal */}
      {transcriptModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h4 className="text-sm font-bold text-[#1e1b4b]">{transcriptModal.title}</h4>
                <p className="text-[11px] text-slate-500">Live AiTeleMate Call Transcript &amp; Summary</p>
              </div>
              <button
                onClick={() => setTranscriptModal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {transcriptModal.summary && (
                <div className="bg-indigo-50/70 border border-indigo-100 rounded-xl p-3 text-xs text-indigo-950">
                  <div className="font-bold mb-1">AI Summary</div>
                  {transcriptModal.summary}
                </div>
              )}
              <pre className="whitespace-pre-wrap text-xs font-sans leading-relaxed text-slate-800 bg-slate-50 p-4 rounded-xl border border-slate-200">
                {transcriptModal.transcript}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
