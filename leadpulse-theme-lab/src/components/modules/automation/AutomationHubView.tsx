'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { themeLabApi } from '../../../lib/api';
import { useApp } from '../../../context/AppContext';
import { buildPathForModule, parseRouteUrl, scrollMainCanvasToTop, syncBrowserUrl } from '../../../lib/routeSync';
import {
  Activity,
  AlertOctagon,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  FileText,
  Globe,
  IndianRupee,
  Layers,
  Mail,
  Maximize2,
  MessageSquare,
  Paperclip,
  Pause,
  Phone,
  PhoneCall,
  Play,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Rocket,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  TrendingUp,
  UserPlus,
  Users2,
  X,
  Zap,
} from 'lucide-react';

type PageMode = 'HUB' | 'STUDIO' | 'DOSSIER_VIEW';
type HubTab = 'PIPELINES' | 'TEMPLATES' | 'AUDIT_LOG' | 'GATEWAYS';
type PreviewChannel = 'SPLIT' | 'EMAIL' | 'WHATSAPP' | 'PDF';
type CadenceMode = 'RECURRING' | 'CUSTOM_DATE' | 'EVENT_TRIGGER';
type FrequencyType = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'CUSTOM';
type TemplateCategory =
  | 'DAILY_BRIEFING'
  | 'WEEKLY_REPORT'
  | 'MONTHLY_AUDIT'
  | 'STRATEGIC_60_DAY'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_CAPTURED';

interface CustomScheduleRule {
  id: string;
  days: number;
  weekdays: string[];
  timeIst: string;
}

interface StudioRecipient {
  id: string;
  name: string;
  email: string;
  whatsapp: string;
  sendEmail: boolean;
  sendWhatsapp: boolean;
  role: string;
  initials: string;
  color: string;
}

interface StudioConfig {
  templateCategory: TemplateCategory;
  cadenceMode: CadenceMode;
  frequencies: FrequencyType[];
  dailyTime: string;
  timezone: string;
  weeklyDays: string[];
  monthlyDay: number;
  exactDate: string;
  exactTime: string;
  customDays: number;
  customSchedules: CustomScheduleRule[];
  expiryMode: 'NEVER' | 'UNTIL_DATE';
  expiryDate: string;
  dataScope: 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'LAST_60_DAYS' | 'CUSTOM_DAYS' | 'ALL_TIME' | 'CUSTOM_RANGE';
  customStart: string;
  customEnd: string;
  channels: {
    emailHtml: boolean;
    pdfAttachment: boolean;
    whatsappPdf?: boolean;
    emailPdf?: boolean;
    whatsappDigest: boolean;
    aiTelemate: boolean;
  };
  recipients: StudioRecipient[];
  emailSubject: string;
  whatsappTemplate: string;
  executiveMemo: string;
  pdfSections: {
    dailyChart: boolean;
    topCampaigns: boolean;
    failureAudit: boolean;
  };
}

interface TemplatePreset {
  id: string;
  categoryLabel: string;
  scheduleLabel: string;
  title: string;
  subtitle: string;
  defaultPreview: PreviewChannel;
  variables: string[];
  config: Partial<StudioConfig>;
}

const AVATAR_PALETTE = [
  'bg-violet-600',
  'bg-indigo-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-slate-700',
  'bg-sky-600',
];

const FREQUENCY_CARDS: Array<{
  id: FrequencyType;
  title: string;
  sub: string;
}> = [
    { id: 'DAILY', title: 'Daily Morning Pulse', sub: 'Today data • Everyday' },
    { id: 'WEEKLY', title: 'Weekly Monday Digest', sub: 'Last 7 days summary' },
    { id: 'MONTHLY', title: 'Last Month', sub: 'Trailing 30 days audit' },
    { id: 'CUSTOM', title: 'Custom', sub: 'Pick Days, Schedule & Time' },
  ];

const WEEK_DAYS = [
  { id: 'Monday', short: 'Mon' },
  { id: 'Tuesday', short: 'Tue' },
  { id: 'Wednesday', short: 'Wed' },
  { id: 'Thursday', short: 'Thu' },
  { id: 'Friday', short: 'Fri' },
  { id: 'Saturday', short: 'Sat' },
  { id: 'Sunday', short: 'Sun' },
];

const TIME_SLOTS = [
  '08:00 AM IST',
  '09:00 AM IST',
  '09:30 AM IST',
  '10:00 AM IST',
  '12:00 PM IST',
  '06:00 PM IST',
  '09:00 PM IST',
];

function labelToTime24(label: string): string {
  const m = String(label || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return '09:00';
  let h = parseInt(m[1], 10);
  const min = m[2];
  const ap = (m[3] || '').toUpperCase();
  if (ap === 'PM' && h < 12) h += 12;
  if (ap === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${min}`;
}

function time24ToIstLabel(hhmm: string): string {
  const [hs, ms] = String(hhmm || '09:00').split(':');
  const h24 = parseInt(hs || '9', 10);
  const ap = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${String(h12).padStart(2, '0')}:${ms || '00'} ${ap} IST`;
}

function plusMinutesIstLabel(mins: number): string {
  const ist = new Date(new Date(Date.now() + mins * 60_000).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  return time24ToIstLabel(`${String(ist.getHours()).padStart(2, '0')}:${String(ist.getMinutes()).padStart(2, '0')}`);
}

const DEFAULT_WHATSAPP_LEADERSHIP = `*GlobalInch · VastuWheel Briefing*
Period: {{data_scope}} ({{schedule_slot}})

*Revenue & Ads*
• Gross Revenue: *{{gross_revenue}}*
• Meta Ad Spend: *{{meta_spend}}*
• Blended ROAS: *{{blended_roas}}*
• Net Profit After Ads: *{{net_profit}}*

*AI Telemate Recovery*
• AI Calls Placed: *{{ai_called}}* | Recovered: *{{ai_recovered}}* ({{ai_recovered_rev}})
• Pending Queue: *{{failed_count}} leads ({{failed_pool}})*

Top Campaign: {{top_campaign}}
Executive Note: {{memo}}`;

const DEFAULT_WHATSAPP_FAILED = `Hello {{customer_name}},

Your *16-Zone Vastu Report* order (₹1,499) could not be completed at checkout. You can complete your payment using the secure Razorpay link below:

{{payment_link}}

Your personalized *VastuWheel PDF Report* will be delivered automatically via WhatsApp and email once payment succeeds.`;

const DEFAULT_WHATSAPP_CAPTURED = `Hello {{customer_name}},

Your payment for the *GlobalInch · 16-Zone VastuWheel Report* is confirmed.

Attached: Personalized VastuWheel PDF Report
Reply here if you have any questions about your report.`;

const TEMPLATE_PRESETS: TemplatePreset[] = [
  {
    id: 'tpl_daily_exec',
    categoryLabel: 'Executive Report',
    scheduleLabel: 'Daily · 09:00 AM IST',
    title: 'Daily Morning Pulse: P&L & Meta ROAS Briefing',
    subtitle:
      'Delivers captured Razorpay collections, Meta Ads spend, net contribution, and unrecovered checkout totals via Email, A4 PDF, and WhatsApp.',
    defaultPreview: 'EMAIL',
    variables: ['gross_revenue', 'meta_spend', 'blended_roas', 'failed_pool'],
    config: {
      templateCategory: 'DAILY_BRIEFING',
      cadenceMode: 'RECURRING',
      frequencies: ['DAILY'],
      dailyTime: '09:00 AM IST',
      weeklyDays: ['Monday'],
      dataScope: 'YESTERDAY',
      channels: { emailHtml: true, pdfAttachment: true, whatsappDigest: true, aiTelemate: false },
      emailSubject: '[GlobalInch] Daily Morning Pulse: Revenue, Meta ROAS & P&L Briefing',
      whatsappTemplate: DEFAULT_WHATSAPP_LEADERSHIP,
      executiveMemo:
        'Prioritize recovery follow-up for pending Razorpay declines and monitor scaling Hindi CBO campaigns.',
    },
  },
  {
    id: 'tpl_weekly_board',
    categoryLabel: 'Strategy Audit',
    scheduleLabel: 'Weekly · Mon 09:30 AM IST',
    title: 'Weekly Monday Digest: Campaign ROAS & Settlements',
    subtitle:
      'Compiles 7-day Meta campaign ROAS performance, Razorpay MDR & GST settlements, and attaches an A4 executive PDF sheet.',
    defaultPreview: 'PDF',
    variables: ['gross_revenue', 'net_settlement', 'top_campaign', 'blended_roas'],
    config: {
      templateCategory: 'WEEKLY_REPORT',
      cadenceMode: 'RECURRING',
      frequencies: ['WEEKLY'],
      dailyTime: '09:30 AM IST',
      weeklyDays: ['Monday'],
      dataScope: 'LAST_7_DAYS',
      channels: { emailHtml: true, pdfAttachment: true, whatsappDigest: true, aiTelemate: false },
      emailSubject: '[GlobalInch] Weekly Monday Digest: Meta Attribution & Bank Settlement Report',
      whatsappTemplate: DEFAULT_WHATSAPP_LEADERSHIP,
      executiveMemo:
        'Reallocate budget away from sub-0.80x ROAS campaigns toward top-converting Vastu creative sets.',
    },
  },
  {
    id: 'tpl_failed_whatsapp',
    categoryLabel: 'Checkout Recovery',
    scheduleLabel: 'Webhook · payment.failed',
    title: 'Failed Checkout Recovery Dispatch & AI Call Queue',
    subtitle:
      'Fires when a checkout fails with zero prior captured order; dispatches recovery link on WhatsApp and queues AI Telemate outreach.',
    defaultPreview: 'WHATSAPP',
    variables: ['customer_name', 'payment_link', 'failed_pool'],
    config: {
      templateCategory: 'PAYMENT_FAILED',
      cadenceMode: 'EVENT_TRIGGER',
      frequencies: ['DAILY'],
      dailyTime: '09:00 AM IST',
      weeklyDays: ['Monday'],
      dataScope: 'ALL_TIME',
      channels: { emailHtml: false, pdfAttachment: false, whatsappDigest: true, aiTelemate: true },
      emailSubject: 'Failed Checkout Recovery Queue Summary',
      whatsappTemplate: DEFAULT_WHATSAPP_FAILED,
      executiveMemo:
        'Trigger recovery link within 2 minutes of decline when no prior payment was captured.',
    },
  },
  {
    id: 'tpl_captured_pdf',
    categoryLabel: 'Fulfillment',
    scheduleLabel: 'Webhook · payment.captured',
    title: 'Payment Captured → Instant VastuWheel PDF Dispatch',
    subtitle:
      'Marks customer journey stage as CONVERTED on Razorpay capture and dispatches the personalized 16-Zone PDF report.',
    defaultPreview: 'WHATSAPP',
    variables: ['customer_name', 'gross_revenue'],
    config: {
      templateCategory: 'PAYMENT_CAPTURED',
      cadenceMode: 'EVENT_TRIGGER',
      frequencies: ['DAILY'],
      dailyTime: '09:00 AM IST',
      weeklyDays: ['Monday'],
      dataScope: 'TODAY',
      channels: { emailHtml: true, pdfAttachment: true, whatsappDigest: true, aiTelemate: false },
      emailSubject: 'Your 16-Zone VastuWheel PDF Report is Ready',
      whatsappTemplate: DEFAULT_WHATSAPP_CAPTURED,
      executiveMemo:
        'Deliver personalized PDF report automatically and close open recovery tasks for paid buyers.',
    },
  },
];

function createDefaultStudioConfig(
  preset?: Partial<StudioConfig>,
  defaultRecipients: StudioRecipient[] = []
): StudioConfig {
  return {
    templateCategory: preset?.templateCategory || 'DAILY_BRIEFING',
    cadenceMode: preset?.cadenceMode || 'RECURRING',
    frequencies: preset?.frequencies || ['DAILY'],
    dailyTime: preset?.dailyTime || '09:00 AM IST',
    timezone: preset?.timezone || 'Asia/Kolkata (IST • UTC+5:30)',
    weeklyDays: preset?.weeklyDays || ['Monday'],
    monthlyDay: preset?.monthlyDay || 1,
    exactDate: preset?.exactDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    exactTime: preset?.exactTime || '09:00 AM IST',
    customDays: preset?.customDays || 3,
    customSchedules: preset?.customSchedules || [],
    expiryMode: preset?.expiryMode || 'NEVER',
    expiryDate: preset?.expiryDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    dataScope: preset?.dataScope || 'TODAY',
    customStart: preset?.customStart || '2026-10-01',
    customEnd: preset?.customEnd || new Date().toISOString().slice(0, 10),
    channels: preset?.channels || {
      emailHtml: true,
      pdfAttachment: true,
      whatsappPdf: true,
      emailPdf: true,
      whatsappDigest: true,
      aiTelemate: true,
    },
    recipients: preset?.recipients || defaultRecipients,
    emailSubject:
      preset?.emailSubject || '[GlobalInch] Daily & Weekly Executive Performance Briefing',
    whatsappTemplate: preset?.whatsappTemplate || DEFAULT_WHATSAPP_LEADERSHIP,
    executiveMemo:
      preset?.executiveMemo ||
      'Prioritize recovery calls for unrecovered checkouts and scale profitable CBO campaigns.',
    pdfSections: preset?.pdfSections || {
      dailyChart: true,
      topCampaigns: true,
      failureAudit: true,
    },
  };
}

function extractStudioFromWorkflow(wf: any, defaultRecipients: StudioRecipient[]): StudioConfig {
  const tc = wf?.triggerConditions || {};
  const actions: any[] = Array.isArray(wf?.actions) ? wf.actions : [];
  const metaAction = actions.find((a) => a?.parameters?.studioConfig) || actions[0] || {};
  const saved: Partial<StudioConfig> = metaAction?.parameters?.studioConfig || tc?.studioConfig || {};

  const inferredTrigger = String(wf?.triggerType || 'SCHEDULED');
  const defaultCat: TemplateCategory =
    inferredTrigger === 'PAYMENT_FAILED'
      ? 'PAYMENT_FAILED'
      : inferredTrigger === 'PAYMENT_CAPTURED'
        ? 'PAYMENT_CAPTURED'
        : 'DAILY_BRIEFING';

  const defaultTpl =
    defaultCat === 'PAYMENT_FAILED'
      ? DEFAULT_WHATSAPP_FAILED
      : defaultCat === 'PAYMENT_CAPTURED'
        ? DEFAULT_WHATSAPP_CAPTURED
        : DEFAULT_WHATSAPP_LEADERSHIP;

  const savedRecipients: StudioRecipient[] = Array.isArray(saved.recipients) && saved.recipients.length > 0
    ? saved.recipients.map((r: any, idx: number) => ({
      id: r.id || `rec_${idx}`,
      name: r.name || (r.email ? r.email.split('@')[0] : 'Recipient'),
      email: r.email || '',
      whatsapp: r.whatsapp || r.phone || '',
      sendEmail: r.sendEmail !== undefined ? Boolean(r.sendEmail) : Boolean(r.email),
      sendWhatsapp: r.sendWhatsapp !== undefined ? Boolean(r.sendWhatsapp) : Boolean(r.whatsapp || r.phone),
      role: r.role || 'Recipient',
      initials: r.initials || (r.name || r.email || 'R').slice(0, 2).toUpperCase(),
      color: r.color || AVATAR_PALETTE[idx % AVATAR_PALETTE.length],
    }))
    : defaultRecipients;

  return {
    templateCategory: saved.templateCategory || defaultCat,
    cadenceMode:
      saved.cadenceMode || (inferredTrigger === 'SCHEDULED' ? 'RECURRING' : 'EVENT_TRIGGER'),
    frequencies:
      Array.isArray(saved.frequencies) && saved.frequencies.length > 0
        ? saved.frequencies
        : ['DAILY'],
    dailyTime: saved.dailyTime || tc.dailyTime || '09:00 AM IST',
    timezone: saved.timezone || tc.timezone || 'Asia/Kolkata (IST • UTC+5:30)',
    weeklyDays:
      Array.isArray(saved.weeklyDays) && saved.weeklyDays.length > 0
        ? saved.weeklyDays
        : ['Monday'],
    monthlyDay: saved.monthlyDay || 1,
    exactDate: saved.exactDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    exactTime: saved.exactTime || '09:00 AM IST',
    customDays: saved.customDays || saved.customSchedules?.[0]?.days || 3,
    customSchedules: Array.isArray(saved.customSchedules) ? saved.customSchedules : [],
    expiryMode: saved.expiryMode || 'NEVER',
    expiryDate: saved.expiryDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    dataScope: saved.dataScope || 'TODAY',
    customStart: saved.customStart || '2026-10-01',
    customEnd: saved.customEnd || new Date().toISOString().slice(0, 10),
    channels: saved.channels
      ? {
          ...saved.channels,
          whatsappPdf: saved.channels.whatsappPdf ?? saved.channels.pdfAttachment ?? true,
          emailPdf: saved.channels.emailPdf ?? saved.channels.pdfAttachment ?? true,
        }
      : {
          emailHtml: true,
          pdfAttachment: inferredTrigger !== 'PAYMENT_FAILED',
          whatsappPdf: inferredTrigger !== 'PAYMENT_FAILED',
          emailPdf: inferredTrigger !== 'PAYMENT_FAILED',
          whatsappDigest: true,
          aiTelemate: inferredTrigger === 'PAYMENT_FAILED',
        },
    recipients: savedRecipients,
    emailSubject:
      saved.emailSubject || `[GlobalInch] ${wf?.name || 'Executive Performance Report'}`,
    whatsappTemplate: saved.whatsappTemplate || defaultTpl,
    executiveMemo: saved.executiveMemo || wf?.description || '',
    pdfSections: saved.pdfSections || {
      dailyChart: true,
      topCampaigns: true,
      failureAudit: true,
    },
  };
}

export const AutomationHubView: React.FC = () => {
  const { setActiveModule, selectedCompany, selectedVertical, selectedCategories } = useApp();
  const activeCat =
    (selectedCategories || [])[0] ||
    selectedVertical ||
    (selectedCompany === 'VASTU_SHIKHAR' ? 'VASTU' : 'VASTU_REPORT');

  const workspaceBrand = useMemo(() => {
    const comp = String(selectedCompany || 'GLOBALINCH').toUpperCase();
    const cat = String(activeCat || '').toUpperCase();
    const map: Record<string, string> = {
      GLOBALINCH: 'GlobalInch',
      VASTU_SHIKHAR: 'Vastu Shikhar',
      MANGO_TREE: 'Mango Tree',
      VASTU_REPORT: 'VastuWheel',
      VASTU: 'Vastu',
      ASTROLOGY: 'Astrology',
      CONSULTANCY: 'Consultancy',
      PALMISTRY: 'Palmistry',
    };
    const compName = map[comp] || comp.replace(/_/g, ' ');
    const catName = map[cat] || (cat ? cat.replace(/_/g, ' ') : comp === 'GLOBALINCH' ? 'VastuWheel' : 'Workspace');
    const initials = compName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase() || 'WS';
    const brandLabel = `${compName} · ${catName}`;
    return {
      comp,
      cat,
      compName,
      catName,
      brandLabel,
      upperLabel: brandLabel.toUpperCase(),
      filePrefix: `${compName.replace(/\s+/g, '')}_${catName.replace(/\s+/g, '')}`,
      initials,
      defaultCamp: comp === 'VASTU_SHIKHAR' ? `${catName} CBO` : 'GlobalInch CBO',
      defaultTicket: comp === 'VASTU_SHIKHAR' ? 97 : 1499,
      defaultLink: comp === 'VASTU_SHIKHAR' ? 'https://vastushikhar.com' : 'https://rzp.io/i/vastuwheel-1499',
    };
  }, [selectedCompany, activeCat]);

  const brandifyText = useCallback(
    (s: string) =>
      String(s || '')
        .replace(/GlobalInch · 16-Zone VastuWheel Report/g, `${workspaceBrand.compName} · ${workspaceBrand.catName} Report`)
        .replace(/GlobalInch · VastuWheel/g, workspaceBrand.brandLabel)
        .replace(/\[GlobalInch\]/g, `[${workspaceBrand.compName}]`)
        .replace(/16-Zone VastuWheel Report/g, `${workspaceBrand.catName} Report`)
        .replace(/VastuWheel PDF Report/g, `${workspaceBrand.catName} PDF Report`),
    [workspaceBrand]
  );
  const [pageMode, setPageMode] = useState<PageMode>(() => {
    if (typeof window === 'undefined') return 'HUB';
    const p = parseRouteUrl(window.location.pathname, window.location.search);
    return p.subSegment === 'builder' ? 'STUDIO' : 'HUB';
  });
  const [hubTab, setHubTab] = useState<HubTab>(() => {
    if (typeof window === 'undefined') return 'PIPELINES';
    const seg = (parseRouteUrl(window.location.pathname).subSegment || '').toUpperCase();
    return seg === 'TEMPLATES' || seg === 'EXECUTIONS' || seg === 'GATEWAYS' ? (seg as HubTab) : 'PIPELINES';
  });

  const [studioStep, setStudioStep] = useState<1 | 2>(1);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sub = pageMode === 'STUDIO' ? 'builder' : hubTab === 'PIPELINES' ? undefined : hubTab.toLowerCase();
    syncBrowserUrl(buildPathForModule('automation', sub), {
      replace: true,
      title: `LeadPulse · Automation Hub${sub ? ` (${sub})` : ''}`,
    });
    scrollMainCanvasToTop();
  }, [pageMode, hubTab, studioStep]);
  const [studioPreviewChannel, setStudioPreviewChannel] = useState<PreviewChannel>('SPLIT');
  const [dossierChannel, setDossierChannel] = useState<PreviewChannel>('SPLIT');
  const [showTemplateEditor, setShowTemplateEditor] = useState(false);
  const [smtpInfo, setSmtpInfo] = useState<{ host?: string; port?: number; user?: string; verified?: boolean; error?: string }>({});
  const [smtpAppPass, setSmtpAppPass] = useState('');
  const [verifyingSmtp, setVerifyingSmtp] = useState(false);

  // Interactive Custom Schedule Builder Popup states
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [customDraftDays, setCustomDraftDays] = useState<string>('3');
  const [customDraftDaysApplied, setCustomDraftDaysApplied] = useState<number>(3);
  const [customDraftWeekdays, setCustomDraftWeekdays] = useState<string[]>(['Monday']);
  const [customDraftHour, setCustomDraftHour] = useState<string>('09');
  const [customDraftMin, setCustomDraftMin] = useState<string>('00');
  const [customDraftPeriod, setCustomDraftPeriod] = useState<'AM' | 'PM'>('AM');
  const [customDraftList, setCustomDraftList] = useState<CustomScheduleRule[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterScope, setFilterScope] = useState<'ALL' | 'SCHEDULED' | 'EVENTS'>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');

  const [workflows, setWorkflows] = useState<any[]>([]);
  const [executions, setExecutions] = useState<any[]>([]);
  const [teamUsers, setTeamUsers] = useState<StudioRecipient[]>([]);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null);
  const [studioName, setStudioName] = useState('');
  const [studioDescription, setStudioDescription] = useState(
    'Automated Meta Ads spend, Razorpay captured collections, and recovery report sent via Gmail + A4 PDF + WhatsApp.'
  );
  const [studioConfig, setStudioConfig] = useState<StudioConfig>(() => createDefaultStudioConfig());
  const [dossierWorkflow, setDossierWorkflow] = useState<any>(null);

  // Step 3 Recipient Form States (Gmail + Paired WhatsApp Number)
  const [newRecName, setNewRecName] = useState('');
  const [newRecEmail, setNewRecEmail] = useState('');
  const [newRecWhatsapp, setNewRecWhatsapp] = useState('');
  const [newRecSendEmail, setNewRecSendEmail] = useState(true);
  const [newRecSendWhatsapp, setNewRecSendWhatsapp] = useState(true);

  const [savingStudio, setSavingStudio] = useState(false);
  const [restoringDefaults, setRestoringDefaults] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [sendingWaId, setSendingWaId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [baileysStatus, setBaileysStatus] = useState<{
    status: string;
    isConnected: boolean;
    linkedPhone: string | null;
    pushName: string | null;
  } | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedPreview, setCopiedPreview] = useState(false);
  const whatsappTextareaRef = useRef<HTMLTextAreaElement>(null);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const [wfRes, execRes, usersRes, analyticsRes, baileysRes, smtpRes] = await Promise.all([
        themeLabApi.getAutomations().catch(() => ({ data: [] })),
        themeLabApi.getAutomationExecutions().catch(() => ({ data: [] })),
        themeLabApi.getTeamUsers().catch(() => ({ users: [] })),
        themeLabApi.getJourneyAnalytics({ excludeTests: true }).catch(() => null),
        themeLabApi.getBaileysStatus().catch(() => null),
        themeLabApi.getSmtpConfig().catch(() => null),
      ]);

      const wfList = Array.isArray(wfRes?.data) ? wfRes.data : [];
      setWorkflows(wfList);
      setExecutions(Array.isArray(execRes?.data) ? execRes.data : []);
      if (analyticsRes) setAnalyticsData(analyticsRes);
      if (baileysRes?.data) setBaileysStatus(baileysRes.data);
      if (smtpRes) setSmtpInfo(smtpRes);

      const rawUsers: any[] = Array.isArray(usersRes?.users)
        ? usersRes.users
        : Array.isArray(usersRes?.data)
          ? usersRes.data
          : [];
      setTeamUsers(
        rawUsers.map((u, idx) => ({
          id: u.id,
          name: u.fullName || u.email,
          email: u.email,
          whatsapp: '',
          sendEmail: true,
          sendWhatsapp: false,
          role: u.role?.name || u.roleName || u.roleCode || u.role?.code || 'Team Member',
          initials: (u.fullName || u.email || 'U').slice(0, 2).toUpperCase(),
          color: AVATAR_PALETTE[idx % AVATAR_PALETTE.length],
        }))
      );
    } finally {
      setLoading(false);
    }
  }, [selectedCompany, selectedVertical, selectedCategories]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const liveMetrics = useMemo(() => {
    const kpis = analyticsData?.kpis || {};
    const campaigns: any[] = Array.isArray(analyticsData?.campaigns) ? analyticsData.campaigns : [];
    const dailySeries: any[] = Array.isArray(analyticsData?.dailySeries) ? analyticsData.dailySeries : [];
    const failureReasons: any[] = Array.isArray(analyticsData?.failureReasons) ? analyticsData.failureReasons : [];

    const grossRevenue = Math.round(Number(kpis.grossRevenueInr || 0));
    const netSettlement = Math.round(Number(kpis.netRevenueInr || 0));
    const metaSpend = Math.round(Number(kpis.metaSpendInr || 0));
    const netProfit = Math.round(Number(kpis.netProfitAfterAdSpendInr || 0));
    const blendedRoas = Number(kpis.blendedRoas || 0);
    const failedCount = Number(kpis.failedOnlyJourneys || 0);
    const capturedCount = Number(kpis.capturedJourneys || 0);
    const failedPool = Math.round(Number(kpis.failedRevenueInr || failedCount * workspaceBrand.defaultTicket));
    const cpa = Math.round(Number(kpis.cpaInr || (capturedCount > 0 ? metaSpend / capturedCount : 0)));

    const topCampaign =
      [...campaigns]
        .filter((c) => Number(c.captured || 0) >= 3)
        .sort((a, b) => Number(b.roas || 0) - Number(a.roas || 0))[0] || campaigns[0];

    const last7Days = dailySeries.slice(-7);
    const maxDayVal = Math.max(
      1,
      ...last7Days.map((d) => Math.max(Number(d.revenue || 0), Number(d.spend || 0)))
    );

    const aiCalled = Number(kpis.aiCalledJourneys || 0);
    const aiRecovered = Number(kpis.aiRecoveredJourneys || kpis.recoveredJourneys || 0);
    const aiRecoveredRev = Math.round(Number(kpis.recoveredRevenueInr || aiRecovered * 1499));

    return {
      grossRevenue,
      netSettlement,
      metaSpend,
      netProfit,
      blendedRoas,
      failedCount,
      capturedCount,
      failedPool,
      aiCalled,
      aiRecovered,
      aiRecoveredRev,
      cpa,
      topCampaign,
      top5Campaigns: [...campaigns]
        .sort((a, b) => Number(b.revenue || 0) - Number(a.revenue || 0))
        .slice(0, 5),
      last7Days,
      dailySeries,
      maxDayVal,
      failureReasons: failureReasons.slice(0, 4),
    };
  }, [analyticsData]);

  // Real IST calendar-date scoped calculation (truthful ₹0 if Today/Yesterday has zero transactions)
  const getScopedMetrics = useCallback(
    (cfg: StudioConfig) => {
      const ds = liveMetrics.dailySeries || [];
      const nowIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
      const fmtDt = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const todayStr = fmtDt(nowIst);
      const minusDt = (n: number) =>
        fmtDt(new Date(nowIst.getFullYear(), nowIst.getMonth(), nowIst.getDate() - n));

      let startBound: string | undefined;
      let endBound: string | undefined;
      let scopeDesc = 'All Time (Full Store)';

      if (cfg.dataScope === 'TODAY') {
        startBound = todayStr;
        endBound = todayStr;
        scopeDesc = `Today (${todayStr})`;
      } else if (cfg.dataScope === 'YESTERDAY') {
        const y = minusDt(1);
        startBound = y;
        endBound = y;
        scopeDesc = `Yesterday (${y})`;
      } else if (cfg.dataScope === 'LAST_7_DAYS') {
        startBound = minusDt(6);
        endBound = todayStr;
        scopeDesc = `Last 7 Days (${startBound} – ${todayStr})`;
      } else if (cfg.dataScope === 'LAST_30_DAYS') {
        startBound = minusDt(29);
        endBound = todayStr;
        scopeDesc = `Last 30 Days (${startBound} – ${todayStr})`;
      } else if (cfg.dataScope === 'LAST_60_DAYS') {
        startBound = minusDt(59);
        endBound = todayStr;
        scopeDesc = `Last 60 Days (${startBound} – ${todayStr})`;
      } else if (cfg.dataScope === 'CUSTOM_DAYS') {
        const daysCount = Math.max(1, Number(cfg.customDays || cfg.customSchedules?.[0]?.days || 1));
        startBound = minusDt(daysCount - 1);
        endBound = todayStr;
        scopeDesc = daysCount === 1 ? `Today (${todayStr})` : `Last ${daysCount} Days (${startBound} – ${todayStr})`;
      } else if (cfg.dataScope === 'CUSTOM_RANGE' && cfg.customStart && cfg.customEnd) {
        startBound = cfg.customStart;
        endBound = cfg.customEnd;
        scopeDesc = `${startBound} to ${endBound}`;
      }

      if (cfg.dataScope === 'ALL_TIME' || !startBound || !endBound) {
        return { ...liveMetrics, scopeDesc };
      }

      const slice = ds.filter((d) => {
        const dStr = String(d.date || '').slice(0, 10);
        return dStr >= startBound! && dStr <= endBound!;
      });

      const gross = Math.round(slice.reduce((s, d) => s + Number(d.revenue || 0), 0));
      const spend = Math.round(slice.reduce((s, d) => s + Number(d.spend || 0), 0));
      const gatewayCost = slice.reduce((s, d) => s + Number(d.gateway_cost || 0), 0);
      const buyers = slice.reduce((s, d) => s + Number(d.captured || 0), 0);
      const failed = slice.reduce((s, d) => s + Number(d.failed_only || 0), 0);
      const ratio = liveMetrics.grossRevenue > 0 ? gross / liveMetrics.grossRevenue : 0;
      const netSet = gatewayCost > 0 || gross > 0 ? Math.round(gross - gatewayCost) : Math.round(liveMetrics.netSettlement * ratio);
      const netProfit = Math.round(gross - spend);
      const roas = spend > 0 ? Number((gross / spend).toFixed(2)) : 0;
      const aiCalled = gross === 0 && failed === 0 ? 0 : Math.round(liveMetrics.aiCalled * ratio);
      const aiRecovered = gross === 0 ? 0 : Math.round(liveMetrics.aiRecovered * ratio);
      const aiRecoveredRev = gross === 0 ? 0 : Math.round(liveMetrics.aiRecoveredRev * ratio);

      return {
        ...liveMetrics,
        grossRevenue: gross,
        netSettlement: netSet,
        metaSpend: spend,
        netProfit,
        blendedRoas: roas,
        capturedCount: buyers,
        failedCount: failed,
        failedPool: failed * 1499,
        aiCalled,
        aiRecovered,
        aiRecoveredRev,
        topCampaign: gross > 0 ? liveMetrics.topCampaign : null,
        top5Campaigns: gross > 0 ? liveMetrics.top5Campaigns : [],
        failureReasons: failed > 0 ? liveMetrics.failureReasons : [],
        last7Days: slice.slice(-7),
        maxDayVal: Math.max(1, ...slice.slice(-7).map((d) => Math.max(Number(d.revenue || 0), Number(d.spend || 0)))),
        scopeDesc,
      };
    },
    [liveMetrics]
  );

  const renderInterpolatedText = useCallback(
    (template: string, cfg: StudioConfig) => {
      const scoped = getScopedMetrics(cfg);
      const topCampLabel = scoped.topCampaign
        ? `${String(scoped.topCampaign.campaign_name || '').slice(0, 34)} (${scoped.topCampaign.roas}x)`
        : 'VW_Report CBO (1.81x)';
      const schedLabel =
        cfg.cadenceMode === 'RECURRING'
          ? `${cfg.frequencies.join('+')} ${cfg.weeklyDays.map((d) => d.slice(0, 3)).join('/')} @ ${cfg.dailyTime}`
          : cfg.cadenceMode === 'CUSTOM_DATE'
            ? `${cfg.exactDate} @ ${cfg.exactTime}`
            : 'Real-Time Webhook';
      const replacements: Record<string, string> = {
        '{{data_scope}}': scoped.scopeDesc,
        '{{schedule_slot}}': schedLabel,
        '{{gross_revenue}}': `₹${scoped.grossRevenue.toLocaleString('en-IN')}`,
        '{{net_settlement}}': `₹${scoped.netSettlement.toLocaleString('en-IN')}`,
        '{{meta_spend}}': `₹${scoped.metaSpend.toLocaleString('en-IN')}`,
        '{{blended_roas}}': `${scoped.blendedRoas.toFixed(2)}x`,
        '{{net_profit}}': `₹${scoped.netProfit.toLocaleString('en-IN')}`,
        '{{captured_count}}': String(scoped.capturedCount),
        '{{failed_count}}': String(scoped.failedCount),
        '{{failed_pool}}': `₹${scoped.failedPool.toLocaleString('en-IN')}`,
        '{{ai_called}}': String(scoped.aiCalled),
        '{{ai_recovered}}': String(scoped.aiRecovered),
        '{{ai_recovered_rev}}': `₹${scoped.aiRecoveredRev.toLocaleString('en-IN')}`,
        '{{top_campaign}}': topCampLabel,
        '{{memo}}': cfg.executiveMemo || 'Telemetry synchronized with PostgreSQL.',
        '{{customer_name}}': 'Shweta Varshney',
        '{{payment_link}}': 'https://rzp.io/i/vastuwheel-1499',
      };
      let out = template;
      for (const [k, v] of Object.entries(replacements)) {
        out = out.split(k).join(v);
      }
      return out;
    },
    [getScopedMetrics]
  );

  const openStudioCreate = (preset?: TemplatePreset) => {
    const defaultRecs = teamUsers.slice(0, 1).map((u) => ({ ...u, sendEmail: true }));
    const rawCfg = createDefaultStudioConfig(preset?.config, defaultRecs);
    const nextCfg: StudioConfig = {
      ...rawCfg,
      emailSubject: brandifyText(rawCfg.emailSubject),
      whatsappTemplate: brandifyText(rawCfg.whatsappTemplate),
    };
    setEditingWorkflowId(null);
    setStudioName(brandifyText(preset?.title || ''));
    setStudioDescription(
      brandifyText(
        preset?.subtitle ||
          `Automated ${workspaceBrand.brandLabel} executive briefing delivered to selected Gmail accounts, WhatsApp numbers, and A4 PDF.`
      )
    );
    setStudioConfig(nextCfg);
    setStudioStep(1);
    const hasAnyPdf = Boolean(nextCfg.channels.whatsappPdf ?? nextCfg.channels.emailPdf ?? nextCfg.channels.pdfAttachment);
    setStudioPreviewChannel(
      hasAnyPdf ? 'SPLIT' : nextCfg.channels.whatsappDigest ? 'WHATSAPP' : 'EMAIL'
    );
    setPageMode('STUDIO');
  };

  const openStudioEdit = (wf: any) => {
    const extracted = extractStudioFromWorkflow(wf, teamUsers.slice(0, 1));
    setEditingWorkflowId(wf.id);
    setStudioName(wf.name || '');
    setStudioDescription(wf.description || '');
    setStudioConfig(extracted);
    setStudioStep(1);
    setStudioPreviewChannel(extracted.channels.pdfAttachment ? 'SPLIT' : extracted.channels.emailHtml ? 'EMAIL' : 'WHATSAPP');
    setPageMode('STUDIO');
  };

  const openDossierPage = (wf: any, preferredChannel?: PreviewChannel) => {
    const extracted = extractStudioFromWorkflow(wf, teamUsers.slice(0, 1));
    setDossierWorkflow({ wf, config: extracted });
    setDossierChannel(preferredChannel || (extracted.channels.emailHtml ? 'EMAIL' : 'WHATSAPP'));
    setPageMode('DOSSIER_VIEW');
  };

  const handleRestoreRecommended = async () => {
    setRestoringDefaults(true);
    setBannerMsg(null);
    try {
      const defaultsToCreate = [
        TEMPLATE_PRESETS[0],
        TEMPLATE_PRESETS[2],
        TEMPLATE_PRESETS[3],
      ];
      for (const preset of defaultsToCreate) {
        const rawCfg = createDefaultStudioConfig(preset.config, teamUsers.slice(0, 1));
        const cfg: StudioConfig = {
          ...rawCfg,
          emailSubject: brandifyText(rawCfg.emailSubject),
          whatsappTemplate: brandifyText(rawCfg.whatsappTemplate),
        };
        const brandedTitle = brandifyText(preset.title);
        const brandedDesc = brandifyText(preset.subtitle);
        const triggerType =
          cfg.templateCategory === 'PAYMENT_FAILED'
            ? 'PAYMENT_FAILED'
            : cfg.templateCategory === 'PAYMENT_CAPTURED'
              ? 'PAYMENT_CAPTURED'
              : 'SCHEDULED';
        await themeLabApi.createAutomation({
          name: brandedTitle,
          description: brandedDesc,
          triggerType,
          triggerConditions: {
            dataScope: cfg.dataScope,
            cadenceMode: cfg.cadenceMode,
            frequencies: cfg.frequencies,
            dailyTime: cfg.dailyTime,
            timezone: cfg.timezone,
            weeklyDays: cfg.weeklyDays,
            studioConfig: cfg,
          },
          actions: [
            {
              type: 'SEND_INTERNAL_ALERT',
              parameters: { studioConfig: cfg },
            },
          ],
          status: 'ACTIVE',
        });
      }
      await loadAllData();
      setBannerMsg({
        type: 'ok',
        text: `Loaded 3 core ${workspaceBrand.brandLabel} starter workflows into PostgreSQL.`,
      });
    } catch (e: any) {
      setBannerMsg({ type: 'err', text: e?.message || 'Could not restore default workflows.' });
    } finally {
      setRestoringDefaults(false);
    }
  };

  const handleAddRecipientRow = () => {
    const emailClean = newRecEmail.trim();
    const waClean = newRecWhatsapp.trim();
    if (!emailClean && !waClean) {
      setBannerMsg({ type: 'err', text: 'Enter at least a Gmail / email address or a WhatsApp number.' });
      return;
    }
    const displayName =
      newRecName.trim() ||
      (emailClean ? emailClean.split('@')[0] : waClean);

    const newItem: StudioRecipient = {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: displayName,
      email: emailClean,
      whatsapp: waClean,
      sendEmail: Boolean(emailClean) && newRecSendEmail,
      sendWhatsapp: Boolean(waClean) && newRecSendWhatsapp,
      role: emailClean && waClean ? 'Email + WhatsApp' : emailClean ? 'Email Only' : 'WhatsApp Only',
      initials: displayName.slice(0, 2).toUpperCase(),
      color: AVATAR_PALETTE[studioConfig.recipients.length % AVATAR_PALETTE.length],
    };

    setStudioConfig((prev) => ({
      ...prev,
      recipients: [...prev.recipients, newItem],
    }));
    setNewRecName('');
    setNewRecEmail('');
    setNewRecWhatsapp('');
    setNewRecSendEmail(true);
    setNewRecSendWhatsapp(true);
    setBannerMsg(null);
  };

  const handleSaveStudio = async (runTestAfter = false, dispatchRealWa = false) => {
    if (!studioName.trim()) {
      setBannerMsg({ type: 'err', text: 'Please enter an Automation Title in Step 1.' });
      return;
    }
    setSavingStudio(true);
    setBannerMsg(null);
    try {
      const triggerType =
        studioConfig.templateCategory === 'PAYMENT_FAILED'
          ? 'PAYMENT_FAILED'
          : studioConfig.templateCategory === 'PAYMENT_CAPTURED'
            ? 'PAYMENT_CAPTURED'
            : 'SCHEDULED';

      const actionsPayload: Array<{
        type: 'TAG_LEAD' | 'UPDATE_STAGE' | 'SEND_INTERNAL_ALERT' | 'WEBHOOK_OUTBOUND';
        parameters: Record<string, any>;
      }> = [
          {
            type: 'SEND_INTERNAL_ALERT',
            parameters: {
              emailCount: studioConfig.recipients.filter((r) => r.sendEmail && r.email).length,
              whatsappCount: studioConfig.recipients.filter((r) => r.sendWhatsapp && r.whatsapp).length,
              studioConfig,
            },
          },
        ];

      if (studioConfig.templateCategory === 'PAYMENT_FAILED' || studioConfig.channels.aiTelemate) {
        actionsPayload.push({
          type: 'TAG_LEAD',
          parameters: { tags: ['AI_TELEMATE_QUEUE', 'FAILED_RECOVERY'] },
        });
      }
      if (studioConfig.templateCategory === 'PAYMENT_CAPTURED') {
        actionsPayload.push({
          type: 'UPDATE_STAGE',
          parameters: { stage: 'CONVERTED' },
        });
      }

      const payload = {
        name: studioName.trim(),
        description: studioDescription.trim() || studioConfig.executiveMemo,
        triggerType,
        triggerConditions: {
          dataScope: studioConfig.dataScope,
          cadenceMode: studioConfig.cadenceMode,
          frequencies: studioConfig.frequencies,
          dailyTime: studioConfig.dailyTime,
          timezone: studioConfig.timezone,
          weeklyDays: studioConfig.weeklyDays,
          monthlyDay: studioConfig.monthlyDay,
          exactDate: studioConfig.exactDate,
          exactTime: studioConfig.exactTime,
          studioConfig,
        },
        actions: actionsPayload,
        status: 'ACTIVE',
      };

      let savedId = editingWorkflowId;
      if (editingWorkflowId) {
        await themeLabApi.updateAutomation(editingWorkflowId, payload);
      } else {
        const res = await themeLabApi.createAutomation(payload);
        savedId = res?.data?.id || null;
      }

      let dispatchSummary = '';
      let hadChannelError = false;
      if (runTestAfter && savedId) {
        await themeLabApi.testRunAutomation(savedId);
      }
      if (dispatchRealWa && savedId) {
        const res = await themeLabApi.dispatchAutomationAll(savedId);
        const waErr = res.waResults?.find((r: any) => r.status === 'FAILED')?.error;
        const mailErr = res.emailResults?.find((r: any) => r.status === 'FAILED')?.error;
        hadChannelError = Boolean(waErr || mailErr);
        const waPart = res.sentCount > 0 ? `WA: ${res.sentCount}` : '';
        const mailPart = res.emailSentCount > 0 ? `Email: ${res.emailSentCount}` : '';
        const pdfPart = res.pdfAttached ? '+ PDF' : '';
        const errText = [mailErr ? `Email Error: ${mailErr}` : '', waErr ? `WA Error: ${waErr}` : ''].filter(Boolean).join(' · ');
        dispatchSummary = ` ${[waPart, mailPart, pdfPart].filter(Boolean).join(' ')}${errText ? ` | ${errText}` : ''}`;
      }

      setBannerMsg({
        type: hadChannelError ? 'err' : 'ok',
        text: editingWorkflowId
          ? `Automation "${studioName.trim()}" updated.${dispatchSummary}`
          : `Automation "${studioName.trim()}" launched.${dispatchSummary}`,
      });
      await loadAllData();
      setPageMode('HUB');
      setHubTab('PIPELINES');
    } catch (e: any) {
      setBannerMsg({ type: 'err', text: e?.message || 'Unable to save workflow.' });
    } finally {
      setSavingStudio(false);
    }
  };

  const handleTestRun = async (wf: any) => {
    setRunningId(wf.id);
    setBannerMsg(null);
    try {
      await themeLabApi.testRunAutomation(wf.id);
      setBannerMsg({
        type: 'ok',
        text: `Test execution completed for "${wf.name}" and logged in PostgreSQL.`,
      });
      await loadAllData();
    } catch (e: any) {
      setBannerMsg({ type: 'err', text: e?.message || 'Test execution failed.' });
    } finally {
      setRunningId(null);
    }
  };

  const handleSendRealWhatsApp = async (wf: any) => {
    setSendingWaId(wf.id);
    setBannerMsg(null);
    try {
      const res = await themeLabApi.dispatchAutomationAll(wf.id);
      const waErr = res.waResults?.find((r: any) => r.status === 'FAILED')?.error;
      const mailErr = res.emailResults?.find((r: any) => r.status === 'FAILED')?.error;
      if (res.totalTargets === 0) {
        setBannerMsg({
          type: 'err',
          text: `No Email or WhatsApp recipients configured on "${wf.name}". Click Edit -> Step 2 to add recipients.`,
        });
      } else if (mailErr || waErr) {
        setBannerMsg({
          type: 'err',
          text: `"${wf.name}" partial/blocked — WA: ${res.sentCount}, Email: ${res.emailSentCount}. ${mailErr ? `Email SMTP: ${mailErr}` : ''} ${waErr ? `WA: ${waErr}` : ''}`,
        });
      } else {
        setBannerMsg({
          type: 'ok',
          text: `Dispatched "${wf.name}": WhatsApp ${res.sentCount}, Email ${res.emailSentCount}${res.pdfAttached ? ' + Signed PDF' : ''}.`,
        });
      }
      await loadAllData();
    } catch (e: any) {
      setBannerMsg({
        type: 'err',
        text: e?.message || 'Dispatch failed. Verify WhatsApp QR or SMTP settings.',
      });
    } finally {
      setSendingWaId(null);
    }
  };

  const handleToggleStatus = async (wf: any) => {
    const nextStatus = wf.status === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    try {
      await themeLabApi.updateAutomation(wf.id, { status: nextStatus });
      setWorkflows((prev) => prev.map((w) => (w.id === wf.id ? { ...w, status: nextStatus } : w)));
    } catch (e: any) {
      setBannerMsg({ type: 'err', text: e?.message || 'Status update failed.' });
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await themeLabApi.deleteAutomation(id);
      setWorkflows((prev) => prev.filter((w) => w.id !== id));
      setConfirmDeleteId(null);
      setBannerMsg({ type: 'ok', text: 'Workflow deleted from PostgreSQL.' });
    } catch (e: any) {
      setBannerMsg({ type: 'err', text: e?.message || 'Delete failed.' });
    } finally {
      setDeletingId(null);
    }
  };

  const insertVariable = (token: string) => {
    const el = whatsappTextareaRef.current;
    if (!el) {
      setStudioConfig((prev) => ({
        ...prev,
        whatsappTemplate: `${prev.whatsappTemplate} ${token}`,
      }));
      return;
    }
    const start = el.selectionStart || 0;
    const end = el.selectionEnd || 0;
    const val = studioConfig.whatsappTemplate;
    setStudioConfig((prev) => ({
      ...prev,
      whatsappTemplate: val.slice(0, start) + token + val.slice(end),
    }));
  };

  const filteredWorkflows = useMemo(() => {
    return workflows.filter((wf) => {
      const q = searchTerm.toLowerCase();
      const matchQ =
        !q ||
        String(wf.name || '').toLowerCase().includes(q) ||
        String(wf.description || '').toLowerCase().includes(q) ||
        String(wf.triggerType || '').toLowerCase().includes(q);
      const isSched = wf.triggerType === 'SCHEDULED';
      const matchScope =
        filterScope === 'ALL' ||
        (filterScope === 'SCHEDULED' && isSched) ||
        (filterScope === 'EVENTS' && !isSched);
      const matchStatus = filterStatus === 'ALL' || wf.status === filterStatus;
      return matchQ && matchScope && matchStatus;
    });
  }, [workflows, searchTerm, filterScope, filterStatus]);

  // ===========================================================================
  // REUSABLE LIVE MULTI-CHANNEL PREVIEW (EMAIL / WHATSAPP / SIGNED A4 PDF)
  // ===========================================================================
  const renderLivePreviewCanvas = (
    cfg: StudioConfig,
    title: string,
    channel: PreviewChannel,
    onSwitchChannel: (c: PreviewChannel) => void
  ) => {
    const scoped = getScopedMetrics(cfg);
    const whatsappRendered = renderInterpolatedText(cfg.whatsappTemplate, cfg);
    const emailTargets = cfg.recipients.filter((r) => r.sendEmail && r.email.trim());
    const whatsappTargets = cfg.recipients.filter((r) => r.sendWhatsapp && r.whatsapp.trim());
    const waPdfOn = cfg.channels.whatsappPdf !== undefined ? Boolean(cfg.channels.whatsappPdf) : Boolean(cfg.channels.pdfAttachment);
    const emailPdfOn = cfg.channels.emailPdf !== undefined ? Boolean(cfg.channels.emailPdf) : Boolean(cfg.channels.pdfAttachment);
    const anyPdfOn = (cfg.channels.whatsappDigest && waPdfOn) || (cfg.channels.emailHtml && emailPdfOn);

    return (
      <div className="space-y-4 min-w-0 w-full">
        {/* Format Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="min-w-0">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] block">
              Live Scoped Output · {scoped.scopeDesc}
            </span>
            <h3 className="text-sm font-bold text-[#0f172a] truncate">{title || 'Untitled Automation'}</h3>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 border border-slate-200 p-1 shrink-0">
            {[
              ...(anyPdfOn ? [{ id: 'SPLIT' as PreviewChannel, label: 'Msg + PDF', icon: Layers }] : []),
              ...(cfg.channels.emailHtml ? [{ id: 'EMAIL' as PreviewChannel, label: 'Email', icon: Mail }] : []),
              ...(cfg.channels.whatsappDigest ? [{ id: 'WHATSAPP' as PreviewChannel, label: 'WhatsApp QR', icon: MessageSquare }] : []),
              ...(anyPdfOn ? [{ id: 'PDF' as PreviewChannel, label: 'Signed PDF', icon: FileText }] : []),
            ].map((tab) => {
              const Icon = tab.icon;
              const isSelected = channel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSwitchChannel(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${isSelected
                      ? 'bg-white text-[#0f172a] shadow-xs'
                      : 'text-[#64748b] hover:text-[#0f172a]'
                    }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-[#6d28d9]' : ''}`} />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 0. SPLIT SIDE-BY-SIDE VIEW: LIVE MESSAGE + EXECUTIVE PDF */}
        {channel === 'SPLIT' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5 items-start">
            <div className="rounded-2xl border border-slate-200 bg-[#f6f5f2] overflow-hidden shadow-xs">
              <div className="bg-white border-b border-slate-200 px-3.5 py-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0f172a] truncate">
                  {cfg.channels.whatsappDigest ? 'WhatsApp QR Message' : 'Email Summary'}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                  {baileysStatus?.isConnected ? `+${baileysStatus.linkedPhone}` : 'QR Device'}
                </span>
              </div>
              <div className="p-3">
                <div className="bg-white rounded-xl border border-slate-200/80 p-3 space-y-2">
                  <pre className="whitespace-pre-wrap break-words font-sans text-[11px] leading-relaxed text-[#0f172a]">
                    {whatsappRendered}
                  </pre>
                  <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between text-[10px] text-[#64748b]">
                    <span>
                      {cfg.channels.whatsappDigest ? (waPdfOn ? 'WhatsApp + PDF' : 'WhatsApp Text Only') : ''}
                      {cfg.channels.whatsappDigest && cfg.channels.emailHtml ? ' · ' : ''}
                      {cfg.channels.emailHtml ? (emailPdfOn ? 'Email + PDF' : 'Email HTML Only') : ''}
                    </span>
                    <span className="font-semibold text-[#6d28d9]">
                      {cfg.expiryMode === 'NEVER' ? 'Continuous Loop' : `Until ${cfg.expiryDate}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-300 bg-white p-3.5 shadow-xs space-y-2.5 text-[#0f172a]">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div className="min-w-0">
                  <div className="text-[9.5px] font-bold uppercase text-[#6d28d9]">Attached Executive PDF</div>
                  <div className="text-xs font-bold truncate">{workspaceBrand.upperLabel} BRIEFING</div>
                </div>
                <FileText className="w-4 h-4 text-[#6d28d9] shrink-0" />
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-center rounded-lg bg-slate-50 border border-slate-200 p-2 tabular-nums">
                <div>
                  <div className="text-[9px] uppercase text-[#64748b]">Gross Rev</div>
                  <div className="text-xs font-bold text-emerald-700">₹{scoped.grossRevenue.toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#64748b]">Meta Spend</div>
                  <div className="text-xs font-bold text-indigo-700">₹{scoped.metaSpend.toLocaleString('en-IN')}</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#64748b]">ROAS</div>
                  <div className="text-xs font-bold text-[#6d28d9]">{scoped.blendedRoas.toFixed(2)}x</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase text-[#64748b]">Net Profit</div>
                  <div className="text-xs font-bold text-[#0f172a]">₹{scoped.netProfit.toLocaleString('en-IN')}</div>
                </div>
              </div>
              <div className="rounded-lg bg-violet-50/70 border border-violet-200 p-2 text-[10.5px] text-[#1e1b4b] tabular-nums">
                <strong>AI Telemate:</strong> {scoped.aiCalled} Called · {scoped.aiRecovered} Recovered (₹{scoped.aiRecoveredRev.toLocaleString('en-IN')}) · Queue: {scoped.failedCount}
              </div>
              <div className="text-[10px] text-[#64748b] truncate">
                Top Campaign: <strong className="text-[#0f172a]">{scoped.topCampaign?.campaign_name || workspaceBrand.defaultCamp}</strong>
              </div>
            </div>
          </div>
        )}

        {/* 1. EXECUTIVE EMAIL PREVIEW */}
        {channel === 'EMAIL' && (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
            <div className="bg-slate-50 border-b border-slate-200 px-4 py-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#0f172a] truncate">{cfg.emailSubject}</span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold shrink-0">
                  {emailTargets.length} Email Recipient(s)
                </span>
              </div>
              <div className="text-[11px] text-[#475569] flex flex-wrap gap-1 items-center">
                <strong className="text-[#0f172a]">To (Gmail/Email):</strong>
                {emailTargets.length === 0 ? (
                  <span className="text-slate-400 italic">No email recipients added yet</span>
                ) : (
                  emailTargets.map((r) => (
                    <span
                      key={r.id}
                      className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[10.5px] font-medium text-[#0f172a]"
                    >
                      {r.email}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="p-4 space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3">
                  <div className="text-[10px] font-semibold uppercase text-[#475569]">Gross Revenue</div>
                  <div className="text-base font-bold tabular-nums text-emerald-700 mt-0.5">
                    ₹{scoped.grossRevenue.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3">
                  <div className="text-[10px] font-semibold uppercase text-[#475569]">Meta Spend</div>
                  <div className="text-base font-bold tabular-nums text-indigo-700 mt-0.5">
                    ₹{scoped.metaSpend.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-xl border border-violet-200/80 bg-violet-50/40 p-3">
                  <div className="text-[10px] font-semibold uppercase text-[#475569]">Blended ROAS</div>
                  <div className="text-base font-bold tabular-nums text-[#6d28d9] mt-0.5">
                    {scoped.blendedRoas.toFixed(2)}x
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="text-[10px] font-semibold uppercase text-[#475569]">Net Profit</div>
                  <div className="text-base font-bold tabular-nums text-[#0f172a] mt-0.5">
                    ₹{scoped.netProfit.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {cfg.pdfSections.dailyChart && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0f172a] flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-[#6d28d9]" />
                      Revenue vs Meta Spend ({scoped.scopeDesc})
                    </span>
                    <span className="text-[11px] text-[#64748b] font-medium">
                      {cfg.cadenceMode === 'RECURRING'
                        ? `${cfg.frequencies.join(' · ')} @ ${cfg.dailyTime}`
                        : cfg.cadenceMode}
                    </span>
                  </div>
                  <div className="h-24 flex items-end justify-between gap-1.5 pt-2 border-b border-slate-200">
                    {(scoped.last7Days.length > 0
                      ? scoped.last7Days
                      : [{ date: 'Recent', revenue: scoped.grossRevenue, spend: scoped.metaSpend }]
                    ).map((d, i) => {
                      const rPct = Math.max(10, Math.round((Number(d.revenue || 0) / scoped.maxDayVal) * 100));
                      const sPct = Math.max(8, Math.round((Number(d.spend || 0) / scoped.maxDayVal) * 100));
                      return (
                        <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-0">
                          <div className="w-full h-16 flex items-end justify-center gap-0.5">
                            <div style={{ height: `${rPct}%` }} className="w-1/2 rounded-t bg-emerald-500" />
                            <div style={{ height: `${sPct}%` }} className="w-1/3 rounded-t bg-indigo-500" />
                          </div>
                          <span className="text-[9px] text-slate-500 tabular-nums truncate">
                            {String(d.date).slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3">
                  <div className="text-[10.5px] font-bold text-[#5b21b6] uppercase">AI Telemate Calling &amp; Recovery</div>
                  <div className="font-semibold text-[#0f172a] mt-0.5 tabular-nums">
                    {scoped.aiCalled} Calls · {scoped.aiRecovered} Recovered (₹{scoped.aiRecoveredRev.toLocaleString('en-IN')}) · Queue: {scoped.failedCount}
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 min-w-0">
                  <div className="text-[10.5px] font-bold text-emerald-800 uppercase">Top Winner Campaign</div>
                  <div className="font-semibold text-[#0f172a] mt-0.5 truncate">
                    {scoped.topCampaign?.campaign_name || `${workspaceBrand.defaultCamp} Winner`}
                  </div>
                </div>
              </div>

              {cfg.channels.pdfAttachment && (
                <div className="rounded-xl border border-dashed border-violet-300 bg-violet-50/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 text-xs">
                    <Paperclip className="w-3.5 h-3.5 text-[#6d28d9] shrink-0" />
                    <span className="font-semibold text-[#0f172a] truncate">
                      {workspaceBrand.filePrefix}_Briefing.pdf (Attached)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSwitchChannel('PDF')}
                    className="text-xs font-bold text-[#6d28d9] hover:underline shrink-0"
                  >
                    Inspect PDF
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. WHATSAPP DISPATCH PREVIEW */}
        {channel === 'WHATSAPP' && (
          <div className="space-y-3">
            {/* Active WhatsApp Numbers Strip */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs">
              <div className="font-bold text-emerald-800 flex items-center justify-between">
                <span>WhatsApp Dispatch List</span>
                <span>{whatsappTargets.length} Number(s) Selected</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {whatsappTargets.length === 0 ? (
                  <span className="text-[11px] text-slate-500 italic">
                    Add a WhatsApp number in Step 3 to preview target numbers.
                  </span>
                ) : (
                  whatsappTargets.map((w) => (
                    <span
                      key={w.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-emerald-200 text-[11px] font-semibold text-[#0f172a]"
                    >
                      <Phone className="w-3 h-3 text-emerald-600" />
                      {w.name}: {w.whatsapp}
                    </span>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#f6f5f2] overflow-hidden shadow-xs">
              <div className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                    {workspaceBrand.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0f172a] truncate flex items-center gap-1">
                      {workspaceBrand.brandLabel}
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    </div>
                    <div className="text-[10.5px] text-[#64748b]">
                      {baileysStatus?.isConnected
                        ? `WhatsApp QR Linked (+${baileysStatus.linkedPhone})`
                        : 'WhatsApp QR Session'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(whatsappRendered);
                    setCopiedPreview(true);
                    setTimeout(() => setCopiedPreview(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-semibold text-[#334155] hover:text-[#0f172a] shrink-0"
                >
                  {copiedPreview ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copiedPreview ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="p-4">
                <div className="bg-white rounded-2xl rounded-tl-sm border border-slate-200/80 p-3.5 shadow-2xs space-y-2.5">
                  {cfg.channels.pdfAttachment && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                          PDF
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11.5px] font-semibold text-[#0f172a] truncate">
                            {workspaceBrand.filePrefix}_Executive_Report.pdf
                          </div>
                          <div className="text-[10px] text-[#64748b]">A4 Report Dossier</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSwitchChannel('PDF')}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[10.5px] font-semibold text-[#6d28d9] hover:bg-violet-50 shrink-0"
                      >
                        Inspect
                      </button>
                    </div>
                  )}

                  <pre className="whitespace-pre-wrap break-words font-sans text-[12px] leading-relaxed text-[#0f172a]">
                    {whatsappRendered}
                  </pre>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[10.5px] text-[#64748b]">
                    <span>Delivered at {cfg.dailyTime}</span>
                    <span className="inline-flex items-center gap-1 font-medium text-sky-600">
                      Read <CheckCheck className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3. PRINTABLE A4 PDF REPORT SHEET */}
        {channel === 'PDF' && (
          <div className="rounded-2xl border border-slate-300 bg-white p-5 shadow-xs space-y-4 text-[#0f172a]">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6d28d9]">
                  A4 Signed PDF Dossier
                </div>
                <h4 className="text-sm font-bold text-[#0f172a] truncate mt-0.5">
                  {workspaceBrand.upperLabel} PERFORMANCE REPORT
                </h4>
                <p className="text-[11px] text-[#64748b] truncate">
                  {title} • Scope: {cfg.dataScope.replace(/_/g, ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0f172a] text-white text-xs font-semibold hover:bg-slate-800 shrink-0 print:hidden"
              >
                <Printer className="w-3.5 h-3.5" />
                Print PDF
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
              <div>
                <div className="text-[9.5px] uppercase font-semibold text-[#64748b]">Gross Revenue</div>
                <div className="text-xs font-bold tabular-nums">₹{scoped.grossRevenue.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div className="text-[9.5px] uppercase font-semibold text-[#64748b]">Net Settlement</div>
                <div className="text-xs font-bold tabular-nums text-emerald-700">₹{scoped.netSettlement.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div className="text-[9.5px] uppercase font-semibold text-[#64748b]">Meta Spend</div>
                <div className="text-xs font-bold tabular-nums text-indigo-700">₹{scoped.metaSpend.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div className="text-[9.5px] uppercase font-semibold text-[#64748b]">Blended ROAS</div>
                <div className="text-xs font-bold tabular-nums text-[#6d28d9]">{scoped.blendedRoas.toFixed(2)}x</div>
              </div>
            </div>

            <div className="rounded-xl bg-violet-50/70 border border-violet-200 p-3 text-xs text-[#1e1b4b] tabular-nums">
              <div className="text-[10px] font-bold uppercase text-[#5b21b6]">AI Telemate Voice Telemetry</div>
              <div className="font-semibold mt-0.5">
                {scoped.aiCalled} Calls Triggered · {scoped.aiRecovered} Recovered (₹{scoped.aiRecoveredRev.toLocaleString('en-IN')}) · {scoped.failedCount} Pending Queue
              </div>
            </div>

            {cfg.pdfSections.topCampaigns && (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[#64748b] uppercase text-[9.5px]">
                    <tr>
                      <th className="py-2 px-3">Top Campaign</th>
                      <th className="py-2 px-3 text-right">Spend</th>
                      <th className="py-2 px-3 text-right">Revenue</th>
                      <th className="py-2 px-3 text-right">ROAS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {scoped.top5Campaigns.map((c, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-3 font-medium text-[#0f172a] max-w-[180px] truncate font-sans">
                          {c.campaign_name}
                        </td>
                        <td className="py-2 px-3 text-right text-[#475569]">
                          ₹{Math.round(Number(c.spend || 0)).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-[#0f172a]">
                          ₹{Math.round(Number(c.revenue || 0)).toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-[#6d28d9]">
                          {Number(c.roas || 0).toFixed(2)}x
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {cfg.pdfSections.failureAudit && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs">
                <div className="font-bold text-rose-800">
                  Decline &amp; Recovery Pool: {scoped.failedCount} Unrecovered Checkouts (₹{scoped.failedPool.toLocaleString('en-IN')})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {scoped.failureReasons.map((fr, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded bg-white border border-rose-200 text-[10.5px] text-rose-900"
                    >
                      {String(fr.reason || 'Checkout Abandonment').slice(0, 38)}: {fr.count}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // ===========================================================================
  // VIEW 1: FULL-PAGE 3-STEP AUTOMATION STUDIO (EXACT USER SPEC!)
  // ===========================================================================
  if (pageMode === 'STUDIO') {
    const emailCount = studioConfig.recipients.filter((r) => r.sendEmail && r.email.trim()).length;
    const whatsappCount = studioConfig.recipients.filter((r) => r.sendWhatsapp && r.whatsapp.trim()).length;

    return (
      <div className="space-y-5 w-full min-w-0 animate-in fade-in duration-200">
        {/* Studio Top Navigation Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setPageMode('HUB')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-slate-100 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Hub
            </button>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0f172a] truncate">
                {editingWorkflowId ? `Editing: ${studioName}` : 'Automation & Briefing Builder'}
              </h2>
              <p className="text-xs text-[#64748b] truncate">
                Step 1: Channel, Schedule, Expiry &amp; Data Scope • Step 2: Name, Email, WhatsApp &amp; Launch
              </p>
            </div>
          </div>

          {/* Clean 2-Step Indicator Pills (WATI removed) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { n: 1 as const, label: '1. Channels, Schedule & Expiry' },
              { n: 2 as const, label: '2. Recipients & Launch Loop' },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setStudioStep(s.n)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${studioStep === s.n
                    ? 'bg-[#6d28d9] text-white shadow-xs'
                    : 'bg-slate-100 text-[#475569] hover:text-[#0f172a]'
                  }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {bannerMsg && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-semibold border ${bannerMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
          >
            {bannerMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT 6 COLS: STUDIO CONFIGURATION */}
          <div className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-6">
            {/* ============================================================== */}
            {/* STEP 1: TITLE + MULTI-SELECT FREQUENCIES + WEEKDAYS + TIMING   */}
            {/* ============================================================== */}
            {studioStep === 1 && (
              <div className="space-y-5">
                {/* 1. CHANNEL & PAYLOAD SELECTOR FIRST */}
                <div className="p-4 rounded-2xl border border-violet-200/80 bg-[#f8f7ff] space-y-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#5b21b6] block mb-2">
                      1. Select Delivery Channel (No WATI Required)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        {
                          id: 'WHATSAPP_ONLY',
                          label: 'WhatsApp QR Only',
                          active: studioConfig.channels.whatsappDigest && !studioConfig.channels.emailHtml,
                          apply: () => {
                            setStudioConfig((p) => ({
                              ...p,
                              channels: { ...p.channels, whatsappDigest: true, emailHtml: false },
                            }));
                            setStudioPreviewChannel(
                              (studioConfig.channels.whatsappPdf ?? studioConfig.channels.pdfAttachment) ? 'SPLIT' : 'WHATSAPP'
                            );
                          },
                        },
                        {
                          id: 'EMAIL_ONLY',
                          label: 'Email Only',
                          active: studioConfig.channels.emailHtml && !studioConfig.channels.whatsappDigest,
                          apply: () => {
                            setStudioConfig((p) => ({
                              ...p,
                              channels: { ...p.channels, emailHtml: true, whatsappDigest: false },
                            }));
                            setStudioPreviewChannel(
                              (studioConfig.channels.emailPdf ?? studioConfig.channels.pdfAttachment) ? 'SPLIT' : 'EMAIL'
                            );
                          },
                        },
                        {
                          id: 'BOTH',
                          label: 'Both (WA + Email)',
                          active: studioConfig.channels.whatsappDigest && studioConfig.channels.emailHtml,
                          apply: () => {
                            setStudioConfig((p) => ({
                              ...p,
                              channels: { ...p.channels, whatsappDigest: true, emailHtml: true },
                            }));
                            setStudioPreviewChannel('SPLIT');
                          },
                        },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={opt.apply}
                          className={`px-3 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                            opt.active
                              ? 'bg-[#6d28d9] border-[#6d28d9] text-white shadow-xs'
                              : 'bg-white border-slate-200 text-[#334155] hover:border-violet-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Per-Channel PDF Attachment Controls */}
                  <div className="pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#5b21b6]">
                        2. Choose PDF Attachment (Message Only or With PDF)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setStudioConfig((p) => ({
                              ...p,
                              channels: { ...p.channels, pdfAttachment: true, whatsappPdf: true, emailPdf: true },
                            }));
                            setStudioPreviewChannel('SPLIT');
                          }}
                          className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold hover:bg-emerald-200"
                        >
                          Attach PDF to All
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStudioConfig((p) => ({
                              ...p,
                              channels: { ...p.channels, pdfAttachment: false, whatsappPdf: false, emailPdf: false },
                            }));
                            setStudioPreviewChannel(studioConfig.channels.whatsappDigest ? 'WHATSAPP' : 'EMAIL');
                          }}
                          className="px-2 py-0.5 rounded bg-slate-200 text-[#334155] text-[10px] font-bold hover:bg-slate-300"
                        >
                          Text Only (No PDF)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {studioConfig.channels.whatsappDigest && (
                        <button
                          type="button"
                          onClick={() =>
                            setStudioConfig((p) => {
                              const nextWaPdf = !(p.channels.whatsappPdf ?? p.channels.pdfAttachment);
                              const nextEmailPdf = p.channels.emailHtml ? (p.channels.emailPdf ?? p.channels.pdfAttachment) : false;
                              const anyPdf = nextWaPdf || nextEmailPdf;
                              setStudioPreviewChannel(anyPdf ? 'SPLIT' : p.channels.whatsappDigest ? 'WHATSAPP' : 'EMAIL');
                              return {
                                ...p,
                                channels: { ...p.channels, whatsappPdf: nextWaPdf, pdfAttachment: anyPdf },
                              };
                            })
                          }
                          className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all ${
                            (studioConfig.channels.whatsappPdf ?? studioConfig.channels.pdfAttachment)
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-white border-slate-200 text-[#334155]'
                          }`}
                        >
                          <span>WhatsApp + PDF</span>
                          <span>{(studioConfig.channels.whatsappPdf ?? studioConfig.channels.pdfAttachment) ? '✓ ON' : 'OFF (Msg Only)'}</span>
                        </button>
                      )}

                      {studioConfig.channels.emailHtml && (
                        <button
                          type="button"
                          onClick={() =>
                            setStudioConfig((p) => {
                              const nextEmailPdf = !(p.channels.emailPdf ?? p.channels.pdfAttachment);
                              const nextWaPdf = p.channels.whatsappDigest ? (p.channels.whatsappPdf ?? p.channels.pdfAttachment) : false;
                              const anyPdf = nextWaPdf || nextEmailPdf;
                              setStudioPreviewChannel(anyPdf ? 'SPLIT' : p.channels.emailHtml ? 'EMAIL' : 'WHATSAPP');
                              return {
                                ...p,
                                channels: { ...p.channels, emailPdf: nextEmailPdf, pdfAttachment: anyPdf },
                              };
                            })
                          }
                          className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-between transition-all ${
                            (studioConfig.channels.emailPdf ?? studioConfig.channels.pdfAttachment)
                              ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                              : 'bg-white border-slate-200 text-[#334155]'
                          }`}
                        >
                          <span>Email + PDF</span>
                          <span>{(studioConfig.channels.emailPdf ?? studioConfig.channels.pdfAttachment) ? '✓ ON' : 'OFF (HTML Only)'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Empty Automation Title Input (user types custom name) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#475569] block">
                    Automation Title
                  </label>
                  <input
                    type="text"
                    value={studioName}
                    onChange={(e) => setStudioName(e.target.value)}
                    placeholder="Enter your automation title (e.g., Morning Vastu Report Briefing)..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-[#0f172a] focus:outline-none focus:border-[#6d28d9]"
                  />
                </div>

                {/* Simplified Delivery Frequencies (Execution Mode removed) */}
                <div className="space-y-5 pt-2 border-t border-slate-100">
                    <div>
                      <label className="text-sm font-bold text-[#0f172a] block mb-3">
                        Delivery Frequencies:
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {FREQUENCY_CARDS.map((card) => {
                          const selected = studioConfig.frequencies.includes(card.id);
                          return (
                            <button
                              key={card.id}
                              type="button"
                              onClick={() => {
                                if (card.id === 'CUSTOM') {
                                  const existingRules = studioConfig.customSchedules || [];
                                  setCustomDraftList(existingRules);
                                  const d0 = existingRules[0]?.days || studioConfig.customDays || 3;
                                  setCustomDraftDays(String(d0));
                                  setCustomDraftDaysApplied(d0);
                                  setCustomDraftWeekdays(existingRules[0]?.weekdays || studioConfig.weeklyDays || ['Monday']);
                                  const t24 = labelToTime24(existingRules[0]?.timeIst || studioConfig.dailyTime || '09:00 AM IST');
                                  const hNum = parseInt(t24.slice(0, 2), 10);
                                  setCustomDraftPeriod(hNum >= 12 ? 'PM' : 'AM');
                                  setCustomDraftHour(String(hNum % 12 === 0 ? 12 : hNum % 12).padStart(2, '0'));
                                  setCustomDraftMin(t24.slice(3, 5));
                                  setIsCustomModalOpen(true);
                                  return;
                                }
                                setStudioConfig((prev) => {
                                  const withoutCustom: FrequencyType[] = prev.frequencies.filter((f) => f !== 'CUSTOM');
                                  const exists = withoutCustom.includes(card.id);
                                  const next = exists
                                    ? withoutCustom.length > 1
                                      ? withoutCustom.filter((f) => f !== card.id)
                                      : withoutCustom
                                    : [...withoutCustom, card.id];
                                  const autoScope: StudioConfig['dataScope'] = next.includes('MONTHLY')
                                    ? 'LAST_30_DAYS'
                                    : next.includes('WEEKLY')
                                      ? 'LAST_7_DAYS'
                                      : 'TODAY';
                                  return { ...prev, cadenceMode: 'RECURRING', frequencies: next, dataScope: autoScope };
                                });
                              }}
                              className={`text-left rounded-xl border-2 p-3.5 transition-all flex items-start gap-3 ${selected
                                  ? 'border-blue-600 bg-blue-50/60 shadow-2xs'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                                }`}
                            >
                              <div
                                className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${selected
                                    ? 'bg-blue-600 border-blue-600 text-white'
                                    : 'bg-white border-slate-300'
                                  }`}
                              >
                                {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-[#0f172a]">{card.title}</div>
                                <div className="text-xs text-[#64748b] mt-0.5">{card.sub}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* Added Custom Schedules Short Summary Strip */}
                      {studioConfig.frequencies.includes('CUSTOM') && studioConfig.customSchedules.length > 0 && (
                        <div className="mt-3 p-3 rounded-xl bg-violet-50 border border-violet-200 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold text-[#5b21b6]">
                            <span>Active Custom Schedules ({studioConfig.customSchedules.length})</span>
                            <button
                              type="button"
                              onClick={() => setIsCustomModalOpen(true)}
                              className="px-2.5 py-1 rounded-lg bg-[#6d28d9] text-white text-[11px]"
                            >
                              Edit / Add Custom
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {studioConfig.customSchedules.map((cs) => (
                              <span
                                key={cs.id}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-violet-200 text-[11px] font-semibold text-[#1e1b4b]"
                              >
                                Last {cs.days}d · {cs.days <= 1 ? 'Daily' : cs.weekdays.map((d) => d.slice(0, 3)).join(', ')} @ {cs.timeIst}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* SELECT WEEKLY DELIVERY DAYS (Hidden for Daily-only or Custom 1-day) */}
                    {studioConfig.frequencies.includes('WEEKLY') && (
                    <div className="pt-4 border-t border-slate-200 space-y-2.5">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block">
                        Select Weekly Delivery Days:
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {WEEK_DAYS.map((day) => {
                          const on = studioConfig.weeklyDays.includes(day.id);
                          return (
                            <button
                              key={day.id}
                              type="button"
                              onClick={() =>
                                setStudioConfig((prev) => ({
                                  ...prev,
                                  weeklyDays: on
                                    ? prev.weeklyDays.length > 1
                                      ? prev.weeklyDays.filter((d) => d !== day.id)
                                      : prev.weeklyDays
                                    : [...prev.weeklyDays, day.id],
                                }))
                              }
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${on
                                  ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                                  : 'bg-slate-50 border-slate-200 text-[#334155] hover:bg-slate-100'
                                }`}
                            >
                              {day.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    )}

                    {/* MINUTE-EXACT EXECUTION TIME + QUICK +2 MIN TEST & TIMEZONE */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                            Execution Time (Minute Exact):
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setStudioConfig((prev) => ({
                                ...prev,
                                dailyTime: plusMinutesIstLabel(2),
                              }))
                            }
                            className="px-2 py-0.5 rounded-md bg-violet-100 text-[#6d28d9] text-[10px] font-bold hover:bg-violet-200"
                          >
                            ⚡ Test +2 Min
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="time"
                            value={labelToTime24(studioConfig.dailyTime)}
                            onChange={(e) =>
                              setStudioConfig((prev) => ({
                                ...prev,
                                dailyTime: time24ToIstLabel(e.target.value),
                              }))
                            }
                            className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-[#0f172a] focus:outline-none focus:border-blue-600 focus:bg-white"
                          />
                          <select
                            aria-label="Quick time preset"
                            value={TIME_SLOTS.includes(studioConfig.dailyTime) ? studioConfig.dailyTime : ''}
                            onChange={(e) => {
                              if (e.target.value) {
                                setStudioConfig((prev) => ({ ...prev, dailyTime: e.target.value }));
                              }
                            }}
                            className="w-28 rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs font-semibold text-[#475569]"
                          >
                            <option value="">Presets</option>
                            {TIME_SLOTS.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot.replace(' IST', '')}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="text-[10.5px] font-semibold text-[#6d28d9] mt-1 tabular-nums">
                          Scheduled IST: {studioConfig.dailyTime}
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1.5">
                          Timezone:
                        </label>
                        <select
                          value={studioConfig.timezone}
                          onChange={(e) =>
                            setStudioConfig((prev) => ({ ...prev, timezone: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0f172a] focus:outline-none focus:border-blue-600 focus:bg-white"
                        >
                          <option value="Asia/Kolkata (IST • UTC+5:30)">Asia/Kolkata (IST • UTC+5:30)</option>
                          <option value="UTC (Coordinated Universal Time)">UTC (Coordinated Universal Time)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                {/* Metrics Window Selector + Loop Expiry Settings */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1.5">
                      Report Calculation Window
                    </label>
                    <select
                      value={studioConfig.dataScope}
                      onChange={(e) => setStudioConfig((prev) => ({ ...prev, dataScope: e.target.value as any }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0f172a]"
                    >
                      <option value="TODAY">Today (Real IST Date)</option>
                      <option value="YESTERDAY">Yesterday (Real IST Date)</option>
                      <option value="LAST_7_DAYS">Last 7 Days (Weekly)</option>
                      <option value="LAST_30_DAYS">Last 30 Days (Last Month)</option>
                      {studioConfig.customDays > 0 && (
                        <option value="CUSTOM_DAYS">Custom: Last {studioConfig.customDays} Days</option>
                      )}
                      <option value="ALL_TIME">All Time (Full Dataset)</option>
                    </select>
                    {studioConfig.dataScope === 'CUSTOM_DAYS' && (
                      <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#6d28d9] font-semibold">
                        <span>Days (From Today Backward):</span>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          value={studioConfig.customDays}
                          onChange={(e) => {
                            const n = Math.max(1, Math.min(365, parseInt(e.target.value || '1', 10) || 1));
                            setStudioConfig((prev) => ({ ...prev, customDays: n, dataScope: 'CUSTOM_DAYS' }));
                          }}
                          className="w-16 rounded-lg border border-violet-200 bg-violet-50/60 px-2 py-0.5 text-xs font-bold text-[#1e1b4b]"
                        />
                        <span>days</span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1.5">
                      Automation Loop Expiry
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={studioConfig.expiryMode}
                        onChange={(e) =>
                          setStudioConfig((prev) => ({ ...prev, expiryMode: e.target.value as 'NEVER' | 'UNTIL_DATE' }))
                        }
                        className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0f172a]"
                      >
                        <option value="NEVER">No Expiry (Runs Forever)</option>
                        <option value="UNTIL_DATE">Run Until Specific Date</option>
                      </select>
                      {studioConfig.expiryMode === 'UNTIL_DATE' && (
                        <input
                          type="date"
                          value={studioConfig.expiryDate}
                          onChange={(e) => setStudioConfig((prev) => ({ ...prev, expiryDate: e.target.value }))}
                          className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0f172a]"
                        />
                      )}
                    </div>
                  </div>
                </div>

                {/* Optional Inline Message & Subject Customization (replaces old Step 2) */}
                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowTemplateEditor(!showTemplateEditor)}
                    className="text-xs font-bold text-[#6d28d9] hover:underline flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    {showTemplateEditor ? 'Hide Message / Subject Editor' : 'Customize Email Subject & WhatsApp Message (Optional)'}
                  </button>

                  {showTemplateEditor && (
                    <div className="mt-3 space-y-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <div>
                        <label className="text-[11px] font-bold text-[#334155] block mb-1">Email Subject</label>
                        <input
                          type="text"
                          value={studioConfig.emailSubject}
                          onChange={(e) => setStudioConfig((prev) => ({ ...prev, emailSubject: e.target.value }))}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0f172a]"
                        />
                      </div>
                      <div>
                        <div className="flex flex-wrap gap-1 mb-1.5">
                          {[
                            '{{gross_revenue}}',
                            '{{meta_spend}}',
                            '{{blended_roas}}',
                            '{{net_profit}}',
                            '{{ai_called}}',
                            '{{ai_recovered}}',
                            '{{failed_pool}}',
                          ].map((tok) => (
                            <button
                              key={tok}
                              type="button"
                              onClick={() => insertVariable(tok)}
                              className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-[#334155] hover:border-[#6d28d9]"
                            >
                              {tok}
                            </button>
                          ))}
                        </div>
                        <textarea
                          ref={whatsappTextareaRef}
                          rows={5}
                          value={studioConfig.whatsappTemplate}
                          onChange={(e) => setStudioConfig((prev) => ({ ...prev, whatsappTemplate: e.target.value }))}
                          className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-mono text-[#0f172a]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* STEP 2 (FINAL STEP): GMAIL + WHATSAPP QR RECIPIENTS & LAUNCH! */}
            {/* ============================================================== */}
            {studioStep === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#6d28d9]">
                      Final Step · Distribution & Launch
                    </span>
                    <h3 className="text-base font-bold text-[#0f172a]">
                      Add Gmail Accounts & Paired WhatsApp Numbers
                    </h3>
                  </div>

                  <div className="inline-flex items-center gap-2 text-xs font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-violet-50 border border-violet-200 text-[#6d28d9]">
                      {emailCount} Email(s)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                      {whatsappCount} WhatsApp
                    </span>
                  </div>
                </div>

                {studioConfig.channels.emailHtml && !smtpInfo.verified && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="text-[11px] text-amber-900 space-y-1">
                      <span className="font-bold block">Gmail SMTP App Password Required ({smtpInfo.user || 'Alfaz@mangotreetech.com'})</span>
                      <span>
                        Aapka normal Gmail password SMTP par Google reject karta hai. Pehle 2-Step Verification ON karein, phir{' '}
                        <a
                          href="https://myaccount.google.com/apppasswords"
                          target="_blank"
                          rel="noreferrer"
                          className="underline font-bold text-amber-950"
                        >
                          Google App Passwords →
                        </a>{' '}
                        se 16-letter App Password banakar yahan paste karein.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="password"
                        value={smtpAppPass}
                        onChange={(e) => setSmtpAppPass(e.target.value)}
                        placeholder="16-letter App Password"
                        className="w-44 rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-[#0f172a]"
                      />
                      <button
                        type="button"
                        disabled={verifyingSmtp}
                        onClick={async () => {
                          setVerifyingSmtp(true);
                          try {
                            const res = await themeLabApi.saveSmtpConfig({
                              user: smtpInfo.user || 'Alfaz@mangotreetech.com',
                              pass: smtpAppPass || undefined,
                            });
                            setSmtpInfo(res);
                            setBannerMsg({
                              type: res.verified ? 'ok' : 'err',
                              text: res.verified ? res.message : res.error || 'SMTP verification failed',
                            });
                          } finally {
                            setVerifyingSmtp(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50"
                      >
                        {verifyingSmtp ? 'Checking...' : 'Verify'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick Add Gmail + WhatsApp Number Form */}
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                  <div className="text-xs font-bold text-[#0f172a]">
                    Add Recipient (Pair a Gmail + optional WhatsApp number, e.g., 5 Gmails with 3 WhatsApp numbers)
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="text"
                      value={newRecName}
                      onChange={(e) => setNewRecName(e.target.value)}
                      placeholder="Name (e.g. Alfaz)"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0f172a]"
                    />
                    <input
                      type="email"
                      value={newRecEmail}
                      onChange={(e) => setNewRecEmail(e.target.value)}
                      placeholder="Gmail / Email (director@gmail.com)"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0f172a]"
                    />
                    <input
                      type="tel"
                      value={newRecWhatsapp}
                      onChange={(e) => setNewRecWhatsapp(e.target.value)}
                      placeholder="WhatsApp No. (+91 98... optional)"
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0f172a]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <label className="inline-flex items-center gap-1.5 font-semibold text-[#334155] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newRecSendEmail}
                          onChange={(e) => setNewRecSendEmail(e.target.checked)}
                          className="rounded border-slate-300 text-[#6d28d9]"
                        />
                        Send Email + PDF
                      </label>
                      <label className="inline-flex items-center gap-1.5 font-semibold text-[#334155] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={newRecSendWhatsapp}
                          onChange={(e) => setNewRecSendWhatsapp(e.target.checked)}
                          className="rounded border-slate-300 text-emerald-600"
                        />
                        Send WhatsApp
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddRecipientRow}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0f172a] hover:bg-slate-800 text-white text-xs font-semibold"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Add Recipient
                    </button>
                  </div>

                  {/* Quick-Add Team Members from PostgreSQL */}
                  {teamUsers.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#64748b] mr-1">Quick Add Team:</span>
                      {teamUsers
                        .filter((u) => !studioConfig.recipients.some((r) => r.email === u.email))
                        .map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() =>
                              setStudioConfig((prev) => ({
                                ...prev,
                                recipients: [...prev.recipients, { ...u, sendEmail: true }],
                              }))
                            }
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-[#334155] hover:border-[#6d28d9] hover:text-[#6d28d9]"
                          >
                            + {u.name} ({u.email})
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* Live Delivery Roster Table */}
                <div className="rounded-2xl border border-slate-200 overflow-hidden">
                  <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                    <span>Configured Dispatch Roster ({studioConfig.recipients.length})</span>
                    <span>Toggle Email / Edit WhatsApp per person</span>
                  </div>

                  {studioConfig.recipients.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#64748b]">
                      No recipients added yet. Add up to any number of Gmail accounts & WhatsApp numbers above.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {studioConfig.recipients.map((rec) => (
                        <div
                          key={rec.id}
                          className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-full text-[11px] font-bold text-white flex items-center justify-center shrink-0 ${rec.color}`}
                            >
                              {rec.initials}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#0f172a] truncate">{rec.name}</div>
                              <div className="text-[11px] text-[#475569] truncate">
                                {rec.email || 'No email set'}
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {/* Email Toggle */}
                            <button
                              type="button"
                              disabled={!rec.email}
                              onClick={() =>
                                setStudioConfig((prev) => ({
                                  ...prev,
                                  recipients: prev.recipients.map((r) =>
                                    r.id === rec.id ? { ...r, sendEmail: !r.sendEmail } : r
                                  ),
                                }))
                              }
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold disabled:opacity-40 ${rec.sendEmail && rec.email
                                  ? 'bg-violet-50 border-violet-300 text-[#6d28d9]'
                                  : 'bg-slate-50 border-slate-200 text-[#64748b]'
                                }`}
                            >
                              Email {rec.sendEmail && rec.email ? 'ON' : 'OFF'}
                            </button>

                            {/* Inline WhatsApp Number Editor + Toggle */}
                            <input
                              type="tel"
                              value={rec.whatsapp}
                              onChange={(e) => {
                                const val = e.target.value;
                                setStudioConfig((prev) => ({
                                  ...prev,
                                  recipients: prev.recipients.map((r) =>
                                    r.id === rec.id
                                      ? { ...r, whatsapp: val, sendWhatsapp: Boolean(val.trim()) }
                                      : r
                                  ),
                                }));
                              }}
                              placeholder="+91 WhatsApp..."
                              className="w-32 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-[#0f172a]"
                            />

                            <button
                              type="button"
                              disabled={!rec.whatsapp.trim()}
                              onClick={() =>
                                setStudioConfig((prev) => ({
                                  ...prev,
                                  recipients: prev.recipients.map((r) =>
                                    r.id === rec.id ? { ...r, sendWhatsapp: !r.sendWhatsapp } : r
                                  ),
                                }))
                              }
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold disabled:opacity-40 ${rec.sendWhatsapp && rec.whatsapp.trim()
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                  : 'bg-slate-50 border-slate-200 text-[#64748b]'
                                }`}
                            >
                              WA {rec.sendWhatsapp && rec.whatsapp.trim() ? 'ON' : 'OFF'}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                setStudioConfig((prev) => ({
                                  ...prev,
                                  recipients: prev.recipients.filter((r) => r.id !== rec.id),
                                }))
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                              title="Remove recipient"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Studio Footer Controls */}
            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={studioStep === 1}
                onClick={() => setStudioStep((prev) => (prev > 1 ? ((prev - 1) as any) : prev))}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#334155] disabled:opacity-40"
              >
                Previous
              </button>

              <div className="flex items-center gap-2">
                {studioStep < 2 ? (
                  <button
                    type="button"
                    onClick={() => setStudioStep(2)}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0f172a] text-white text-xs font-bold hover:bg-slate-800"
                  >
                    Next: Recipients &amp; Launch
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={savingStudio}
                      onClick={() => handleSaveStudio(false, true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Launch &amp; Dispatch Now
                    </button>
                    <button
                      type="button"
                      disabled={savingStudio}
                      onClick={() => handleSaveStudio(false, false)}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#6d28d9] text-white text-xs font-bold hover:bg-[#5b21b6] shadow-sm disabled:opacity-50"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      {savingStudio ? 'Launching...' : editingWorkflowId ? 'Save Loop' : 'Launch Loop'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT 6 COLS: REAL-TIME LIVE PREVIEW (EMAIL / WHATSAPP / SIGNED PDF) */}
          <div className="lg:col-span-6 min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:sticky lg:top-4">
            {renderLivePreviewCanvas(studioConfig, studioName, studioPreviewChannel, setStudioPreviewChannel)}
          </div>
        </div>

        {/* CUSTOM SCHEDULE POPUP MODAL */}
        {isCustomModalOpen && (
          <div
            className="fixed inset-0 z-[75] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setIsCustomModalOpen(false)}
          >
            <div
              className="bg-white w-full max-w-2xl rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-[#f8f7ff] via-white to-[#ecfdf5] flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#0f172a]">Custom Schedule &amp; Data Window</h3>
                  <p className="text-xs text-[#475569]">
                    Enter Days (e.g. 1, 3, 7, 45) &amp; hit Enter, choose Weekdays &amp; Scroll Time, or add multiple rules
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCustomModalOpen(false)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-5">
                {/* Left: Builder Inputs */}
                <div className="md:col-span-7 space-y-4">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1.5">
                      1. Report Days Lookback (Type &amp; Press Enter)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={365}
                        value={customDraftDays}
                        onChange={(e) => {
                          setCustomDraftDays(e.target.value);
                          const n = parseInt(e.target.value || '0', 10);
                          if (n >= 1) setCustomDraftDaysApplied(n);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const n = Math.max(1, parseInt(customDraftDays || '1', 10));
                            setCustomDraftDaysApplied(n);
                          }
                        }}
                        placeholder="e.g. 3 or 45"
                        className="w-32 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-bold text-[#0f172a] focus:outline-none focus:border-[#6d28d9]"
                      />
                      <button
                        type="button"
                        onClick={() => setCustomDraftDaysApplied(Math.max(1, parseInt(customDraftDays || '1', 10)))}
                        className="px-3 py-2 rounded-xl bg-[#0f172a] text-white text-xs font-bold"
                      >
                        Apply Days
                      </button>
                      <span className="text-[11px] font-semibold text-[#6d28d9]">
                        {customDraftDaysApplied <= 1 ? 'Daily Mode' : `Last ${customDraftDaysApplied} Days`}
                      </span>
                    </div>
                  </div>

                  {/* Weekday Selector: Automatically hidden when 1 Day (Daily), shown for >1 Days */}
                  {customDraftDaysApplied > 1 && (
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block">
                        2. Choose Delivery Days (Sun – Sat)
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {WEEK_DAYS.map((day) => {
                          const on = customDraftWeekdays.includes(day.id);
                          return (
                            <button
                              key={day.id}
                              type="button"
                              onClick={() =>
                                setCustomDraftWeekdays((prev) =>
                                  on ? (prev.length > 1 ? prev.filter((d) => d !== day.id) : prev) : [...prev, day.id]
                                )
                              }
                              className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                                on ? 'bg-[#6d28d9] border-[#6d28d9] text-white' : 'bg-white border-slate-200 text-[#334155]'
                              }`}
                            >
                              {day.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Scrollable Hour (1-12) · Minute (00-59) · AM/PM Picker */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                        {customDraftDaysApplied > 1 ? '3. Scroll Timing (Hour : Min AM/PM)' : '2. Scroll Timing (Hour : Min AM/PM)'}
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const ist = new Date(new Date(Date.now() + 2 * 60_000).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
                          const h24 = ist.getHours();
                          setCustomDraftPeriod(h24 >= 12 ? 'PM' : 'AM');
                          setCustomDraftHour(String(h24 % 12 === 0 ? 12 : h24 % 12).padStart(2, '0'));
                          setCustomDraftMin(String(ist.getMinutes()).padStart(2, '0'));
                        }}
                        className="px-2 py-0.5 rounded bg-violet-100 text-[#6d28d9] text-[10px] font-bold"
                      >
                        ⚡ +2 Min
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="h-32 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 space-y-0.5">
                        {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((hr) => (
                          <button
                            key={hr}
                            type="button"
                            onClick={() => setCustomDraftHour(hr)}
                            className={`w-full py-1 rounded text-xs font-bold ${customDraftHour === hr ? 'bg-[#6d28d9] text-white' : 'text-[#334155] hover:bg-slate-100'}`}
                          >
                            {hr} hr
                          </button>
                        ))}
                      </div>
                      <div className="h-32 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 space-y-0.5">
                        {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((mn) => (
                          <button
                            key={mn}
                            type="button"
                            onClick={() => setCustomDraftMin(mn)}
                            className={`w-full py-1 rounded text-xs font-bold ${customDraftMin === mn ? 'bg-[#6d28d9] text-white' : 'text-[#334155] hover:bg-slate-100'}`}
                          >
                            {mn} min
                          </button>
                        ))}
                      </div>
                      <div className="h-32 rounded-lg border border-slate-200 bg-white p-1.5 flex flex-col justify-center gap-2">
                        {(['AM', 'PM'] as const).map((ap) => (
                          <button
                            key={ap}
                            type="button"
                            onClick={() => setCustomDraftPeriod(ap)}
                            className={`w-full py-2.5 rounded-lg text-xs font-bold ${customDraftPeriod === ap ? 'bg-[#6d28d9] text-white' : 'bg-slate-50 text-[#334155]'}`}
                          >
                            {ap} IST
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right: Added Rules Short Summary Side Panel */}
                <div className="md:col-span-5 bg-[#f8fafc] rounded-xl border border-slate-200 p-3.5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#0f172a] mb-2">
                      Scheduled Rules ({customDraftList.length})
                    </div>
                    {customDraftList.length === 0 ? (
                      <div className="text-[11px] text-[#64748b] py-6 text-center">
                        Configure days &amp; time on the left, then click <strong>+ Add</strong> or <strong>Done</strong>.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-56 overflow-y-auto">
                        {customDraftList.map((rule) => (
                          <div key={rule.id} className="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2 text-xs">
                            <div className="min-w-0">
                              <div className="font-bold text-[#6d28d9]">Last {rule.days} Day(s)</div>
                              <div className="text-[11px] text-[#334155] truncate">
                                {rule.days <= 1 ? 'Daily' : rule.weekdays.map((d) => d.slice(0, 3)).join(', ')} · {rule.timeIst}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setCustomDraftList((prev) => prev.filter((r) => r.id !== rule.id))}
                              className="p-1 rounded text-slate-400 hover:text-rose-600"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <button
                      type="button"
                      onClick={() => {
                        const dNum = Math.max(1, parseInt(customDraftDays || '1', 10) || customDraftDaysApplied || 1);
                        const timeIst = `${customDraftHour}:${customDraftMin} ${customDraftPeriod} IST`;
                        const nextRule: CustomScheduleRule = {
                          id: `cr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                          days: dNum,
                          weekdays: dNum <= 1 ? [] : [...customDraftWeekdays],
                          timeIst,
                        };
                        setCustomDraftList((prev) => [...prev, nextRule]);
                        setCustomDraftDays('');
                        setCustomDraftDaysApplied(1);
                        setCustomDraftWeekdays(['Monday']);
                      }}
                      className="w-full py-2 rounded-xl border border-[#6d28d9] text-[#6d28d9] bg-white hover:bg-violet-50 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add &amp; Configure Another
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        let finalList = [...customDraftList];
                        if (customDraftDays.trim()) {
                          const dNum = Math.max(1, parseInt(customDraftDays, 10) || 1);
                          const timeIst = `${customDraftHour}:${customDraftMin} ${customDraftPeriod} IST`;
                          finalList.push({
                            id: `cr_${Date.now()}`,
                            days: dNum,
                            weekdays: dNum <= 1 ? [] : [...customDraftWeekdays],
                            timeIst,
                          });
                        }
                        if (finalList.length === 0) {
                          setIsCustomModalOpen(false);
                          return;
                        }
                        const primaryDays = finalList[finalList.length - 1].days;
                        const primaryTime = finalList[finalList.length - 1].timeIst;
                        setStudioConfig((prev) => ({
                          ...prev,
                          cadenceMode: 'RECURRING',
                          frequencies: ['CUSTOM'],
                          dataScope: 'CUSTOM_DAYS',
                          customDays: primaryDays,
                          customSchedules: finalList,
                          dailyTime: primaryTime,
                          weeklyDays: finalList[0].weekdays.length ? finalList[0].weekdays : prev.weeklyDays,
                        }));
                        setIsCustomModalOpen(false);
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-bold"
                    >
                      Done (Apply Custom Only)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ===========================================================================
  // VIEW 2: FULL-PAGE DOSSIER INSPECTOR
  // ===========================================================================
  if (pageMode === 'DOSSIER_VIEW' && dossierWorkflow) {
    const { wf, config } = dossierWorkflow;
    return (
      <div className="space-y-5 w-full min-w-0 animate-in fade-in duration-200">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setPageMode('HUB')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0f172a] hover:bg-slate-100 shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Hub
            </button>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0f172a] truncate">{wf.name}</h2>
              <p className="text-xs text-[#64748b] truncate">
                {wf.triggerType} • {wf.status} • {wf.executionCount || 0} logged executions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openStudioEdit(wf)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0f172a] hover:bg-slate-50"
            >
              <Edit3 className="w-3.5 h-3.5 text-[#6d28d9]" />
              Edit in Studio
            </button>
            <button
              type="button"
              onClick={() => handleSendRealWhatsApp(wf)}
              disabled={sendingWaId === wf.id}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {sendingWaId === wf.id ? 'Sending WA...' : 'Send Live WA'}
            </button>
            <button
              type="button"
              onClick={() => handleTestRun(wf)}
              disabled={runningId === wf.id}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6d28d9] text-white text-xs font-bold hover:bg-[#5b21b6]"
            >
              <Play className="w-3.5 h-3.5" />
              {runningId === wf.id ? 'Running...' : 'Trigger Live Test'}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          {renderLivePreviewCanvas(config, wf.name, dossierChannel, setDossierChannel)}
        </div>
      </div>
    );
  }

  // ===========================================================================
  // VIEW 3: PRODUCTION AUTOMATION COMMAND HUB (EXECUTIVE SPLIT LAYOUT)
  // ===========================================================================
  const activeCount = workflows.filter((w) => w.status === 'ACTIVE').length;

  return (
    <div className="space-y-5 w-full min-w-0 animate-in fade-in duration-200">
      {/* 1. ASYMMETRIC EXECUTIVE DISPATCH OVERVIEW (MATCHES DASHBOARD & META ADS QUALITY!) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left 8 Cols: Engine Command & Schedule Matrix */}
        <div className="xl:col-span-8 min-w-0 rounded-2xl border border-slate-200 border-t-[3px] border-t-[#6d28d9] bg-white p-5 shadow-theme-card flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  SCHEDULER & WEBHOOK ENGINE ACTIVE
                </span>
                <button
                  type="button"
                  onClick={() => setActiveModule('whatsapp' as any)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold transition-colors ${baileysStatus?.isConnected
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                    }`}
                >
                  <QrCode className="w-3 h-3" />
                  {baileysStatus?.isConnected
                    ? `WA QR Linked: +${baileysStatus.linkedPhone || 'Connected'}`
                    : 'Connect WhatsApp QR →'}
                </button>
                <span className="text-xs font-semibold text-[#64748b]">
                  {workspaceBrand.brandLabel} PostgreSQL
                </span>
              </div>
              <h2 className="text-lg font-bold text-[#0f172a] mt-2">
                Automated Reporting, Gmail Briefings & WhatsApp Recovery Hub
              </h2>
              <p className="text-xs text-[#475569] mt-0.5">
                Configure multi-frequency schedules (Daily, Weekly, Monthly, 60-Day), pair multiple Gmail addresses & WhatsApp numbers, and auto-attach signed A4 PDF reports.
              </p>
            </div>

            <button
              type="button"
              onClick={() => openStudioCreate()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-bold shadow-xs transition-all shrink-0"
            >
              <Plus className="w-4 h-4" />
              Create New Automation
            </button>
          </div>

          {/* 4-Channel Dispatch Schedule Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
            {[
              { label: 'Daily Pulse', val: '09:00 AM IST', sub: 'Email + WhatsApp + PDF', color: 'text-[#6d28d9]' },
              { label: 'Weekly Digest', val: 'Mon 09:30 AM', sub: 'Meta ROAS & Settlements', color: 'text-indigo-700' },
              { label: 'Monthly / 60-Day', val: '1st / Bi-Monthly', sub: 'Strategic Growth Audit', color: 'text-emerald-700' },
              { label: 'Checkout Hooks', val: 'Real-Time', sub: 'Capture PDF & Recovery', color: 'text-amber-700' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5 min-w-0"
              >
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] truncate">
                  {item.label}
                </div>
                <div className={`text-sm font-bold mt-0.5 truncate ${item.color}`}>{item.val}</div>
                <div className="text-[10.5px] text-[#475569] truncate">{item.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Right 4 Cols: Live Store Snapshot Included in Briefings */}
        <div className="xl:col-span-4 min-w-0 rounded-2xl border border-slate-200 border-t-[3px] border-t-emerald-500 bg-white p-5 shadow-theme-card flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#334155]">
              Live Store Briefing Data
            </span>
            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] text-[10.5px] font-bold tabular-nums">
              {activeCount} Active Rule(s)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <div className="text-[11px] font-semibold text-[#64748b]">Captured Revenue</div>
              <div className="text-xl font-bold tabular-nums text-emerald-700">
                ₹{liveMetrics.grossRevenue.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-[#475569] tabular-nums">
                {liveMetrics.blendedRoas.toFixed(2)}x Blended ROAS
              </div>
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#64748b]">Recovery Target Pool</div>
              <div className="text-xl font-bold tabular-nums text-rose-600">
                ₹{liveMetrics.failedPool.toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-[#475569] tabular-nums">
                {liveMetrics.failedCount} Unrecovered Checkouts
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
            <span className="text-[#475569] tabular-nums">
              Meta Spend: <strong className="text-[#0f172a]">₹{liveMetrics.metaSpend.toLocaleString('en-IN')}</strong>
            </span>
            <button
              type="button"
              onClick={() => setHubTab('TEMPLATES')}
              className="font-bold text-[#6d28d9] hover:underline"
            >
              Browse Templates →
            </button>
          </div>
        </div>
      </div>

      {/* 2. NAVIGATION PILLS & SEARCH BAR */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'PIPELINES' as HubTab, label: `Active Workflows (${workflows.length})`, icon: Sliders },
            { id: 'TEMPLATES' as HubTab, label: `Templates (${TEMPLATE_PRESETS.length})`, icon: FileText },
            { id: 'AUDIT_LOG' as HubTab, label: `Execution History (${executions.length})`, icon: Activity },
            { id: 'GATEWAYS' as HubTab, label: 'Delivery Gateways', icon: ShieldCheck },
          ].map((t) => {
            const Icon = t.icon;
            const isSelected = hubTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setHubTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${isSelected
                    ? 'bg-[#6d28d9] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#0f172a] hover:bg-slate-50'
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search automations..."
              className="w-48 rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-[#0f172a] focus:outline-none focus:border-[#6d28d9] focus:bg-white"
            />
          </div>

          <select
            value={filterScope}
            onChange={(e) => setFilterScope(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Types</option>
            <option value="SCHEDULED">Scheduled Reports</option>
            <option value="EVENTS">Webhook Events</option>
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as any)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#334155]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="PAUSED">Paused</option>
          </select>

          <button
            type="button"
            onClick={loadAllData}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#6d28d9]' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerMsg && (
        <div
          className={`rounded-xl px-4 py-3 text-xs font-semibold border flex items-center justify-between ${bannerMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
        >
          <span>{bannerMsg.text}</span>
          <button type="button" onClick={() => setBannerMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: WORKFLOWS GRID */}
      {hubTab === 'PIPELINES' && (
        <>
          {filteredWorkflows.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center space-y-4 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-violet-50 text-[#6d28d9] flex items-center justify-center mx-auto">
                <Zap className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h3 className="text-base font-bold text-[#0f172a]">No Active Automations in {workspaceBrand.brandLabel}</h3>
                <p className="text-xs text-[#64748b]">
                  Automations are strictly isolated per company &amp; category. Create a workflow specifically for {workspaceBrand.brandLabel} or load starter presets below.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => openStudioCreate()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-bold shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  Create New Automation
                </button>
                <button
                  type="button"
                  disabled={restoringDefaults}
                  onClick={handleRestoreRecommended}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0f172a] text-xs font-bold disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${restoringDefaults ? 'animate-spin' : ''}`} />
                  {restoringDefaults ? 'Loading...' : `Load 3 ${workspaceBrand.compName} Presets`}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {filteredWorkflows.map((wf) => {
                const cfg = extractStudioFromWorkflow(wf, teamUsers.slice(0, 1));
                const isActive = wf.status === 'ACTIVE';
                const isEvent = wf.triggerType !== 'SCHEDULED';
                const emailTargetCount = cfg.recipients.filter((r) => r.sendEmail && r.email).length;
                const waTargetCount = cfg.recipients.filter((r) => r.sendWhatsapp && r.whatsapp).length;

                return (
                  <div
                    key={wf.id}
                    className={`rounded-2xl border border-slate-200 border-t-[3px] ${isActive ? 'border-t-emerald-500' : 'border-t-slate-300'
                      } bg-white p-5 shadow-theme-card hover:shadow-md transition-all flex flex-col justify-between gap-4 min-w-0`}
                  >
                    <div className="space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-[#6d28d9] text-[10.5px] font-bold">
                            <Clock className="w-3 h-3" />
                            {isEvent
                              ? wf.triggerType.replace(/_/g, ' ')
                              : `${cfg.frequencies.join(' + ')} · ${cfg.dailyTime}`}
                          </span>
                          {!isEvent && cfg.frequencies.includes('WEEKLY') && (
                            <span className="px-2 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[10.5px] font-bold">
                              {cfg.weeklyDays.map((d) => d.slice(0, 3)).join(', ')}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleStatus(wf)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-bold ${isActive
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-slate-100 border-slate-200 text-[#64748b]'
                            }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                              }`}
                          />
                          {wf.status}
                        </button>
                      </div>

                      <div>
                        <h3 className="text-base font-bold text-[#0f172a]">{wf.name}</h3>
                        <p className="text-xs text-[#475569] mt-1 leading-relaxed">
                          {wf.description || cfg.executiveMemo}
                        </p>
                      </div>

                      {/* Paired Gmail + WhatsApp Recipient Summary Bar */}
                      <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2 font-semibold">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[#6d28d9]">
                            <Mail className="w-3 h-3" /> {emailTargetCount} Gmail(s)
                          </span>
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-emerald-700">
                            <Phone className="w-3 h-3" /> {waTargetCount} WhatsApp
                          </span>
                          {cfg.channels.pdfAttachment && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[#334155]">
                              <Paperclip className="w-3 h-3" /> A4 PDF
                            </span>
                          )}
                        </div>

                        <span className="text-[#64748b] tabular-nums font-medium">
                          {wf.executionCount || 0} logged run(s)
                        </span>
                      </div>

                      {/* Metrics Snapshot Strip */}
                      <div className="grid grid-cols-3 gap-2 text-center rounded-xl border border-slate-200/80 p-2.5 bg-white">
                        <div>
                          <span className="text-[10px] text-[#64748b] uppercase font-semibold block">Gross Revenue</span>
                          <span className="text-xs font-bold tabular-nums text-emerald-700">
                            ₹{liveMetrics.grossRevenue.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748b] uppercase font-semibold block">Meta Spend</span>
                          <span className="text-xs font-bold tabular-nums text-indigo-700">
                            ₹{liveMetrics.metaSpend.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[#64748b] uppercase font-semibold block">
                            {wf.triggerType === 'PAYMENT_FAILED' ? 'Recovery Pool' : 'Blended ROAS'}
                          </span>
                          <span
                            className={`text-xs font-bold tabular-nums ${wf.triggerType === 'PAYMENT_FAILED' ? 'text-rose-700' : 'text-[#6d28d9]'
                              }`}
                          >
                            {wf.triggerType === 'PAYMENT_FAILED'
                              ? `₹${liveMetrics.failedPool.toLocaleString('en-IN')}`
                              : `${liveMetrics.blendedRoas.toFixed(2)}x`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-[11px] text-[#64748b] truncate">
                        Last run: {wf.lastExecutedAt ? new Date(wf.lastExecutedAt).toLocaleString('en-IN') : 'Not yet executed'}
                      </span>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDossierPage(wf)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 border border-violet-200 text-[#6d28d9] font-semibold hover:bg-[#6d28d9] hover:text-white transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => openStudioEdit(wf)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[#0f172a] font-semibold hover:bg-slate-50"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={sendingWaId === wf.id}
                          onClick={() => handleSendRealWhatsApp(wf)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
                          title="Send rendered WhatsApp template via linked Baileys QR device"
                        >
                          <Send className="w-3 h-3" />
                          {sendingWaId === wf.id ? 'Dispatching...' : 'Send Now'}
                        </button>
                        <button
                          type="button"
                          disabled={runningId === wf.id}
                          onClick={() => handleTestRun(wf)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-[#0f172a] font-semibold hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Play className="w-3 h-3 text-emerald-600" />
                          {runningId === wf.id ? 'Running...' : 'Test'}
                        </button>
                        {confirmDeleteId === wf.id ? (
                          <button
                            type="button"
                            disabled={deletingId === wf.id}
                            onClick={() => handleDelete(wf.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                          >
                            Confirm?
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(wf.id)}
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600"
                            title="Delete workflow"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: TEMPLATES GALLERY */}
      {hubTab === 'TEMPLATES' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {TEMPLATE_PRESETS.map((tpl) => {
            const sampleMsg = renderInterpolatedText(
              tpl.config.whatsappTemplate || DEFAULT_WHATSAPP_LEADERSHIP,
              createDefaultStudioConfig(tpl.config)
            );
            return (
              <div
                key={tpl.id}
                className="rounded-2xl border border-slate-200 border-t-[3px] border-t-[#6d28d9] bg-white p-5 shadow-theme-card flex flex-col justify-between gap-4 min-w-0"
              >
                <div className="space-y-3 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-violet-50 border border-violet-200 text-[#6d28d9] text-[10.5px] font-bold">
                      {tpl.categoryLabel}
                    </span>
                    <span className="text-[11px] font-semibold text-[#64748b]">{tpl.scheduleLabel}</span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-[#0f172a]">{tpl.title}</h3>
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed">{tpl.subtitle}</p>
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11.5px] text-[#334155] max-h-36 overflow-hidden relative">
                    <pre className="whitespace-pre-wrap break-words font-sans leading-relaxed">{sampleMsg}</pre>
                    <div className="absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-slate-50 to-transparent" />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1">
                    {tpl.variables.map((v) => (
                      <span
                        key={v}
                        className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-[#475569]"
                      >
                        {`{{${v}}}`}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => openStudioCreate(tpl)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-bold transition-colors"
                  >
                    Use Template →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: EXECUTION HISTORY */}
      {hubTab === 'AUDIT_LOG' && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0f172a]">Execution History</h3>
              <p className="text-xs text-[#64748b]">PostgreSQL `automation_executions` log stream.</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-slate-100 text-xs font-semibold text-[#334155]">
              {executions.length} records
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase text-[#64748b] font-semibold">
                <tr>
                  <th className="py-3 px-4">Executed At</th>
                  <th className="py-3 px-4">Workflow</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Telemetry Output</th>
                  <th className="py-3 px-4 text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {executions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-xs text-[#64748b]">
                      No executions recorded yet. Click <strong>Test</strong> on any workflow to execute and log a live test.
                    </td>
                  </tr>
                ) : (
                  executions.map((ex) => {
                    const wf = workflows.find((w) => w.id === ex.workflowId);
                    const ts = ex.completedAt || ex.startedAt || ex.executedAt;
                    const logs = ex.executionLogs || ex.outputLogs || [];
                    return (
                      <tr key={ex.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 tabular-nums text-[#475569] whitespace-nowrap">
                          {ts ? new Date(ts).toLocaleString('en-IN') : '—'}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#0f172a]">{wf?.name || ex.workflowName || ex.workflowId}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[10.5px]">
                            {ex.status || 'SUCCESS'}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-[#64748b] max-w-md truncate">
                          {Array.isArray(logs) ? logs.join(' • ') : JSON.stringify(logs)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {wf && (
                            <button
                              type="button"
                              onClick={() => openDossierPage(wf)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold text-[#6d28d9] hover:bg-violet-50"
                            >
                              Inspect
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: DELIVERY GATEWAYS */}
      {hubTab === 'GATEWAYS' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                title: 'WhatsApp QR Session',
                status: baileysStatus?.isConnected ? 'QR Linked' : 'Scan QR Required',
                tone: baileysStatus?.isConnected
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : 'bg-amber-50 border-amber-200 text-amber-800',
                desc: 'Direct QR-linked WhatsApp sending Automation text messages & Executive A4 PDFs with zero WATI dependency.',
                spec: baileysStatus?.linkedPhone ? `+${baileysStatus.linkedPhone}` : 'Open WhatsApp QR in Sidebar',
              },
              {
                title: 'SMTP Email (Google Workspace)',
                status: smtpInfo.verified === false ? 'App Pass Needed' : 'Configured',
                tone: smtpInfo.verified === false
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700',
                desc: 'Dispatches styled executive briefings + signed A4 PDF attachments using your MangoTree Google Workspace email.',
                spec: smtpInfo.user || 'Alfaz@mangotreetech.com',
              },
              {
                title: 'A4 PDF Engine (pdfkit)',
                status: 'Active',
                tone: 'bg-emerald-50 border-emerald-200 text-emerald-700',
                desc: 'Generates genuine binary A4 PDF reports with live KPIs, AI Telemate recovery & Top Campaigns for Email + WhatsApp.',
                spec: 'Auto-Attached on Dispatch',
              },
              {
                title: 'AI Telemate Queue',
                status: 'Linked',
                tone: 'bg-violet-50 border-violet-200 text-[#6d28d9]',
                desc: 'Includes AI calling volume, recovery revenue & pending failed checkout pool inside every executive summary.',
                spec: `${liveMetrics.aiCalled} Calls · ${liveMetrics.failedCount} Queue`,
              },
            ].map((g) => (
              <div key={g.title} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-[#0f172a]">{g.title}</h4>
                  <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${g.tone}`}>
                    {g.status}
                  </span>
                </div>
                <p className="text-xs text-[#64748b] leading-relaxed">{g.desc}</p>
                <div className="pt-2 border-t border-slate-100 text-[11px] font-mono text-[#334155]">
                  {g.spec}
                </div>
              </div>
            ))}
          </div>

          {/* Inline Google Workspace SMTP App Password Tester */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#0f172a]">
                Sender Email SMTP Auth ({smtpInfo.user || 'Alfaz@mangotreetech.com'})
              </div>
              <p className="text-xs text-[#64748b]">
                Google Workspace SMTP requires a 16-character App Password when 2FA is active. Enter &amp; verify below anytime.
              </p>
              {smtpInfo.error && (
                <div className="text-[11px] font-semibold text-amber-700">{smtpInfo.error}</div>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                type="password"
                value={smtpAppPass}
                onChange={(e) => setSmtpAppPass(e.target.value)}
                placeholder="16-char Google App Password"
                className="w-52 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#0f172a]"
              />
              <button
                type="button"
                disabled={verifyingSmtp}
                onClick={async () => {
                  setVerifyingSmtp(true);
                  try {
                    const res = await themeLabApi.saveSmtpConfig({
                      user: smtpInfo.user || 'Alfaz@mangotreetech.com',
                      pass: smtpAppPass || undefined,
                    });
                    setSmtpInfo(res);
                    setBannerMsg({
                      type: res.verified ? 'ok' : 'err',
                      text: res.verified ? res.message : res.error || 'SMTP verification failed',
                    });
                  } finally {
                    setVerifyingSmtp(false);
                  }
                }}
                className="px-4 py-2 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-bold disabled:opacity-50"
              >
                {verifyingSmtp ? 'Testing...' : 'Verify SMTP'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
