'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { themeLabApi } from '../../../lib/api';
import { useApp } from '../../../context/AppContext';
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
type PreviewChannel = 'EMAIL' | 'WHATSAPP' | 'PDF';
type CadenceMode = 'RECURRING' | 'CUSTOM_DATE' | 'EVENT_TRIGGER';
type FrequencyType = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'BI_MONTHLY';
type TemplateCategory =
  | 'DAILY_BRIEFING'
  | 'WEEKLY_REPORT'
  | 'MONTHLY_AUDIT'
  | 'STRATEGIC_60_DAY'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_CAPTURED';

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
  dataScope: 'TODAY' | 'YESTERDAY' | 'LAST_7_DAYS' | 'LAST_30_DAYS' | 'LAST_60_DAYS' | 'ALL_TIME' | 'CUSTOM_RANGE';
  customStart: string;
  customEnd: string;
  channels: {
    emailHtml: boolean;
    pdfAttachment: boolean;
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
  { id: 'DAILY', title: 'Daily Morning Pulse', sub: 'Everyday at 09:00 AM IST' },
  { id: 'WEEKLY', title: 'Weekly Monday Digest', sub: 'Weekly recurring summary' },
  { id: 'MONTHLY', title: 'Monthly 1st Audit', sub: '1st of every month 10:00 AM' },
  { id: 'BI_MONTHLY', title: '60-Day Strategic Pulse', sub: 'Every 2 months' },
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

const DEFAULT_WHATSAPP_LEADERSHIP = `*GlobalInch · VastuWheel Performance Briefing*
Period: {{data_scope}}

• Gross Revenue: *{{gross_revenue}}*
• Meta Ad Spend: *{{meta_spend}}*
• Blended ROAS: *{{blended_roas}}*
• Net Profit After Ads: *{{net_profit}}*

Top Scaling Campaign: {{top_campaign}}
Recovery Queue: {{failed_count}} unrecovered checkouts ({{failed_pool}})

Executive Note: {{memo}}
Attachment: GlobalInch_Executive_Report.pdf`;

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
    frequencies: preset?.frequencies || ['WEEKLY'],
    dailyTime: preset?.dailyTime || '09:00 AM IST',
    timezone: preset?.timezone || 'Asia/Kolkata (IST • UTC+5:30)',
    weeklyDays: preset?.weeklyDays || ['Monday'],
    monthlyDay: preset?.monthlyDay || 1,
    exactDate: preset?.exactDate || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    exactTime: preset?.exactTime || '09:00 AM IST',
    dataScope: preset?.dataScope || 'ALL_TIME',
    customStart: preset?.customStart || '2026-10-01',
    customEnd: preset?.customEnd || new Date().toISOString().slice(0, 10),
    channels: preset?.channels || {
      emailHtml: true,
      pdfAttachment: true,
      whatsappDigest: true,
      aiTelemate: false,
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
    dataScope: saved.dataScope || 'ALL_TIME',
    customStart: saved.customStart || '2026-10-01',
    customEnd: saved.customEnd || new Date().toISOString().slice(0, 10),
    channels: saved.channels || {
      emailHtml: true,
      pdfAttachment: inferredTrigger !== 'PAYMENT_FAILED',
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
  const { setActiveModule } = useApp();
  const [pageMode, setPageMode] = useState<PageMode>('HUB');
  const [hubTab, setHubTab] = useState<HubTab>('PIPELINES');
  const [studioStep, setStudioStep] = useState<1 | 2 | 3>(1);
  const [studioPreviewChannel, setStudioPreviewChannel] = useState<PreviewChannel>('EMAIL');
  const [dossierChannel, setDossierChannel] = useState<PreviewChannel>('EMAIL');

  const [searchTerm, setSearchTerm] = useState('');
  const [filterScope, setFilterScope] = useState<'ALL' | 'SCHEDULED' | 'EVENTS'>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'PAUSED'>('ALL');

  const [workflows, setWorkflows] = useState<any[]>([]);
  const [executions, setExecutions] = useState<any[]>([]);
  const [teamUsers, setTeamUsers] = useState<StudioRecipient[]>([]);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [editingWorkflowId, setEditingWorkflowId] = useState<string | null>(null);
  const [studioName, setStudioName] = useState('GlobalInch Weekly & Daily Leadership Briefing');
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
      const [wfRes, execRes, usersRes, analyticsRes, baileysRes] = await Promise.all([
        themeLabApi.getAutomations().catch(() => ({ data: [] })),
        themeLabApi.getAutomationExecutions().catch(() => ({ data: [] })),
        themeLabApi.getTeamUsers().catch(() => ({ users: [] })),
        themeLabApi.getJourneyAnalytics({ excludeTests: true }).catch(() => null),
        themeLabApi.getBaileysStatus().catch(() => null),
      ]);

      const wfList = Array.isArray(wfRes?.data) ? wfRes.data : [];
      setWorkflows(wfList);
      setExecutions(Array.isArray(execRes?.data) ? execRes.data : []);
      if (analyticsRes) setAnalyticsData(analyticsRes);
      if (baileysRes?.data) setBaileysStatus(baileysRes.data);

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
  }, []);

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
    const failedPool = Math.round(Number(kpis.failedRevenueInr || failedCount * 1499));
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

    return {
      grossRevenue,
      netSettlement,
      metaSpend,
      netProfit,
      blendedRoas,
      failedCount,
      capturedCount,
      failedPool,
      cpa,
      topCampaign,
      top5Campaigns: [...campaigns]
        .sort((a, b) => Number(b.revenue || 0) - Number(a.revenue || 0))
        .slice(0, 5),
      last7Days,
      maxDayVal,
      failureReasons: failureReasons.slice(0, 4),
    };
  }, [analyticsData]);

  const renderInterpolatedText = useCallback(
    (template: string, cfg: StudioConfig) => {
      const topCampLabel = liveMetrics.topCampaign
        ? `${String(liveMetrics.topCampaign.campaign_name || '').slice(0, 34)} (${liveMetrics.topCampaign.roas}x)`
        : 'VW_Report CBO (1.81x)';
      const replacements: Record<string, string> = {
        '{{data_scope}}': cfg.dataScope.replace(/_/g, ' '),
        '{{gross_revenue}}': `₹${liveMetrics.grossRevenue.toLocaleString('en-IN')}`,
        '{{net_settlement}}': `₹${liveMetrics.netSettlement.toLocaleString('en-IN')}`,
        '{{meta_spend}}': `₹${liveMetrics.metaSpend.toLocaleString('en-IN')}`,
        '{{blended_roas}}': `${liveMetrics.blendedRoas.toFixed(2)}x`,
        '{{net_profit}}': `₹${liveMetrics.netProfit.toLocaleString('en-IN')}`,
        '{{failed_count}}': String(liveMetrics.failedCount),
        '{{failed_pool}}': `₹${liveMetrics.failedPool.toLocaleString('en-IN')}`,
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
    [liveMetrics]
  );

  const openStudioCreate = (preset?: TemplatePreset) => {
    const defaultRecs = teamUsers.slice(0, 1).map((u) => ({ ...u, sendEmail: true }));
    const nextCfg = createDefaultStudioConfig(preset?.config, defaultRecs);
    setEditingWorkflowId(null);
    setStudioName(preset?.title || 'GlobalInch Leadership Performance Briefing');
    setStudioDescription(
      preset?.subtitle ||
        'Automated GlobalInch · VastuWheel executive briefing delivered to selected Gmail accounts, WhatsApp numbers, and A4 PDF.'
    );
    setStudioConfig(nextCfg);
    setStudioStep(1);
    setStudioPreviewChannel(preset?.defaultPreview || 'EMAIL');
    setPageMode('STUDIO');
  };

  const openStudioEdit = (wf: any) => {
    const extracted = extractStudioFromWorkflow(wf, teamUsers.slice(0, 1));
    setEditingWorkflowId(wf.id);
    setStudioName(wf.name || '');
    setStudioDescription(wf.description || '');
    setStudioConfig(extracted);
    setStudioStep(1);
    setStudioPreviewChannel(extracted.channels.emailHtml ? 'EMAIL' : 'WHATSAPP');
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
        const cfg = createDefaultStudioConfig(preset.config, teamUsers.slice(0, 1));
        const triggerType =
          cfg.templateCategory === 'PAYMENT_FAILED'
            ? 'PAYMENT_FAILED'
            : cfg.templateCategory === 'PAYMENT_CAPTURED'
            ? 'PAYMENT_CAPTURED'
            : 'SCHEDULED';
        await themeLabApi.createAutomation({
          name: preset.title,
          description: preset.subtitle,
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
        text: 'Restored 3 core GlobalInch · VastuWheel workflows into PostgreSQL.',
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

      let waSummary = '';
      if (runTestAfter && savedId) {
        await themeLabApi.testRunAutomation(savedId);
      }
      if (dispatchRealWa && savedId) {
        const waRes = await themeLabApi.dispatchAutomationWhatsApp(savedId);
        waSummary = ` Sent ${waRes.sentCount}/${waRes.totalTargets} WhatsApp message(s) via Baileys.`;
      }

      setBannerMsg({
        type: 'ok',
        text: editingWorkflowId
          ? `Automation "${studioName.trim()}" updated in PostgreSQL.${waSummary}`
          : `Automation "${studioName.trim()}" launched & saved to PostgreSQL.${waSummary}`,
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
      const res = await themeLabApi.dispatchAutomationWhatsApp(wf.id);
      if (res.sentCount > 0) {
        setBannerMsg({
          type: 'ok',
          text: `Sent ${res.sentCount}/${res.totalTargets} live WhatsApp message(s) via Baileys for "${wf.name}"${res.failedCount > 0 ? ` (${res.failedCount} failed)` : ''}.`,
        });
      } else if (res.totalTargets === 0) {
        setBannerMsg({
          type: 'err',
          text: `No WhatsApp recipients configured on "${wf.name}". Click Edit -> Step 3 to add numbers.`,
        });
      } else {
        setBannerMsg({
          type: 'err',
          text: res?.results?.[0]?.error || 'WhatsApp dispatch failed. Link QR in WhatsApp QR & Groq first.',
        });
      }
      await loadAllData();
    } catch (e: any) {
      setBannerMsg({
        type: 'err',
        text: e?.message || 'WhatsApp dispatch failed. Verify Baileys QR session is linked.',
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
    const whatsappRendered = renderInterpolatedText(cfg.whatsappTemplate, cfg);
    const emailTargets = cfg.recipients.filter((r) => r.sendEmail && r.email.trim());
    const whatsappTargets = cfg.recipients.filter((r) => r.sendWhatsapp && r.whatsapp.trim());

    return (
      <div className="space-y-4 min-w-0 w-full">
        {/* Format Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div className="min-w-0">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748b] block">
              Live Multi-Channel Dispatch Output
            </span>
            <h3 className="text-sm font-bold text-[#0f172a] truncate">{title}</h3>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100 border border-slate-200 p-1 shrink-0">
            {[
              { id: 'EMAIL' as PreviewChannel, label: 'Executive Email', icon: Mail },
              { id: 'WHATSAPP' as PreviewChannel, label: 'WhatsApp', icon: MessageSquare },
              { id: 'PDF' as PreviewChannel, label: 'Signed PDF', icon: FileText },
            ].map((tab) => {
              const Icon = tab.icon;
              const isSelected = channel === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSwitchChannel(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    isSelected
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
                    ₹{liveMetrics.grossRevenue.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3">
                  <div className="text-[10px] font-semibold uppercase text-[#475569]">Meta Spend</div>
                  <div className="text-base font-bold tabular-nums text-indigo-700 mt-0.5">
                    ₹{liveMetrics.metaSpend.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-xl border border-violet-200/80 bg-violet-50/40 p-3">
                  <div className="text-[10px] font-semibold uppercase text-[#475569]">Blended ROAS</div>
                  <div className="text-base font-bold tabular-nums text-[#6d28d9] mt-0.5">
                    {liveMetrics.blendedRoas.toFixed(2)}x
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                  <div className="text-[10px] font-semibold uppercase text-[#475569]">Net Profit</div>
                  <div className="text-base font-bold tabular-nums text-[#0f172a] mt-0.5">
                    ₹{liveMetrics.netProfit.toLocaleString('en-IN')}
                  </div>
                </div>
              </div>

              {cfg.pdfSections.dailyChart && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#0f172a] flex items-center gap-1.5">
                      <BarChart3 className="w-3.5 h-3.5 text-[#6d28d9]" />
                      7-Day Captured Revenue vs Meta Spend
                    </span>
                    <span className="text-[11px] text-[#64748b] font-medium">
                      {cfg.cadenceMode === 'RECURRING'
                        ? `${cfg.frequencies.join(' · ')} @ ${cfg.dailyTime}`
                        : cfg.cadenceMode}
                    </span>
                  </div>
                  <div className="h-24 flex items-end justify-between gap-1.5 pt-2 border-b border-slate-200">
                    {(liveMetrics.last7Days.length > 0
                      ? liveMetrics.last7Days
                      : [{ date: 'Recent', revenue: liveMetrics.grossRevenue, spend: liveMetrics.metaSpend }]
                    ).map((d, i) => {
                      const rPct = Math.max(10, Math.round((Number(d.revenue || 0) / liveMetrics.maxDayVal) * 100));
                      const sPct = Math.max(8, Math.round((Number(d.spend || 0) / liveMetrics.maxDayVal) * 100));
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
                <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
                  <div className="text-[10.5px] font-bold text-rose-800 uppercase">Recovery Queue</div>
                  <div className="font-semibold text-[#0f172a] mt-0.5 tabular-nums">
                    {liveMetrics.failedCount} Failed Checkouts (₹{liveMetrics.failedPool.toLocaleString('en-IN')})
                  </div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 min-w-0">
                  <div className="text-[10.5px] font-bold text-emerald-800 uppercase">Top Winner Campaign</div>
                  <div className="font-semibold text-[#0f172a] mt-0.5 truncate">
                    {liveMetrics.topCampaign?.campaign_name || 'GlobalInch CBO Winner'}
                  </div>
                </div>
              </div>

              {cfg.channels.pdfAttachment && (
                <div className="rounded-xl border border-dashed border-violet-300 bg-violet-50/40 px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 text-xs">
                    <Paperclip className="w-3.5 h-3.5 text-[#6d28d9] shrink-0" />
                    <span className="font-semibold text-[#0f172a] truncate">
                      GlobalInch_VastuWheel_Briefing.pdf (Attached)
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
                    GI
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#0f172a] truncate flex items-center gap-1">
                      GlobalInch · VastuWheel
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    </div>
                    <div className="text-[10.5px] text-[#64748b]">WhatsApp Business Cloud API</div>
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
                            GlobalInch_Executive_Report.pdf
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
                  GLOBALINCH · VASTUWHEEL PERFORMANCE REPORT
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
                <div className="text-xs font-bold tabular-nums">₹{liveMetrics.grossRevenue.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div className="text-[9.5px] uppercase font-semibold text-[#64748b]">Net Settlement</div>
                <div className="text-xs font-bold tabular-nums text-emerald-700">₹{liveMetrics.netSettlement.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div className="text-[9.5px] uppercase font-semibold text-[#64748b]">Meta Spend</div>
                <div className="text-xs font-bold tabular-nums text-indigo-700">₹{liveMetrics.metaSpend.toLocaleString('en-IN')}</div>
              </div>
              <div>
                <div className="text-[9.5px] uppercase font-semibold text-[#64748b]">Blended ROAS</div>
                <div className="text-xs font-bold tabular-nums text-[#6d28d9]">{liveMetrics.blendedRoas.toFixed(2)}x</div>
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
                    {liveMetrics.top5Campaigns.map((c, idx) => (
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
                  Decline & Recovery Pool: {liveMetrics.failedCount} Unrecovered Checkouts (₹{liveMetrics.failedPool.toLocaleString('en-IN')})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {liveMetrics.failureReasons.map((fr, idx) => (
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
                Step 1: Schedule & Timing • Step 2: Report Template • Step 3: Gmail + WhatsApp Recipients & Launch
              </p>
            </div>
          </div>

          {/* 3-Step Indicator Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { n: 1 as const, label: '1. Title & Schedule' },
              { n: 2 as const, label: '2. Message & PDF' },
              { n: 3 as const, label: '3. Gmail, WhatsApp & Launch' },
            ].map((s) => (
              <button
                key={s.n}
                type="button"
                onClick={() => setStudioStep(s.n)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  studioStep === s.n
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
            className={`rounded-xl px-4 py-3 text-xs font-semibold border ${
              bannerMsg.type === 'ok'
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
              <div className="space-y-6">
                {/* Automation Title Input First */}
                <div className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-[#475569] block">
                    Automation Title
                  </label>
                  <input
                    type="text"
                    value={studioName}
                    onChange={(e) => setStudioName(e.target.value)}
                    placeholder="e.g., GlobalInch Weekly & Daily Leadership Briefing"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm font-bold text-[#0f172a] focus:outline-none focus:border-[#6d28d9] focus:bg-white"
                  />
                </div>

                {/* Delivery Mode Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-xs font-bold text-[#0f172a]">Execution Mode</span>
                  <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs">
                    {[
                      { id: 'RECURRING' as CadenceMode, label: 'Recurring Schedule' },
                      { id: 'CUSTOM_DATE' as CadenceMode, label: 'Specific Date' },
                      { id: 'EVENT_TRIGGER' as CadenceMode, label: 'Webhook Event' },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setStudioConfig((prev) => ({ ...prev, cadenceMode: m.id }))}
                        className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                          studioConfig.cadenceMode === m.id
                            ? 'bg-white text-[#6d28d9] shadow-xs'
                            : 'text-[#64748b] hover:text-[#0f172a]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* EXACT USER SCREENSHOT DESIGN: 2x2 MULTI-SELECT FREQUENCY MATRIX + WEEKDAY PILLS + TIME + TIMEZONE */}
                {studioConfig.cadenceMode === 'RECURRING' && (
                  <div className="space-y-5">
                    <div>
                      <label className="text-sm font-bold text-[#0f172a] block mb-3">
                        Delivery Frequencies (Multi-Select Allowed):
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {FREQUENCY_CARDS.map((card) => {
                          const selected = studioConfig.frequencies.includes(card.id);
                          return (
                            <button
                              key={card.id}
                              type="button"
                              onClick={() =>
                                setStudioConfig((prev) => {
                                  const next = selected
                                    ? prev.frequencies.length > 1
                                      ? prev.frequencies.filter((f) => f !== card.id)
                                      : prev.frequencies
                                    : [...prev.frequencies, card.id];
                                  return { ...prev, frequencies: next };
                                })
                              }
                              className={`text-left rounded-xl border-2 p-3.5 transition-all flex items-start gap-3 ${
                                selected
                                  ? 'border-blue-600 bg-blue-50/60 shadow-2xs'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div
                                className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                                  selected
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
                    </div>

                    {/* SELECT WEEKLY DELIVERY DAYS */}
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
                              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all ${
                                on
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

                    {/* EXECUTION TIME & TIMEZONE */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1.5">
                          Execution Time:
                        </label>
                        <select
                          value={studioConfig.dailyTime}
                          onChange={(e) =>
                            setStudioConfig((prev) => ({ ...prev, dailyTime: e.target.value }))
                          }
                          className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-[#0f172a] focus:outline-none focus:border-blue-600 focus:bg-white"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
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
                )}

                {studioConfig.cadenceMode === 'CUSTOM_DATE' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-[#334155] block mb-1.5">Exact Dispatch Date</label>
                      <input
                        type="date"
                        value={studioConfig.exactDate}
                        onChange={(e) => setStudioConfig((prev) => ({ ...prev, exactDate: e.target.value }))}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0f172a]"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-[#334155] block mb-1.5">Execution Time (IST)</label>
                      <select
                        value={studioConfig.exactTime}
                        onChange={(e) => setStudioConfig((prev) => ({ ...prev, exactTime: e.target.value }))}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-[#0f172a]"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {studioConfig.cadenceMode === 'EVENT_TRIGGER' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { id: 'PAYMENT_FAILED' as TemplateCategory, title: 'On Checkout Failed', sub: 'Trigger recovery immediately' },
                      { id: 'PAYMENT_CAPTURED' as TemplateCategory, title: 'On Payment Captured', sub: 'Send PDF report instantly' },
                    ].map((ev) => {
                      const active = studioConfig.templateCategory === ev.id;
                      return (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={() =>
                            setStudioConfig((prev) => ({
                              ...prev,
                              templateCategory: ev.id,
                              whatsappTemplate:
                                ev.id === 'PAYMENT_FAILED' ? DEFAULT_WHATSAPP_FAILED : DEFAULT_WHATSAPP_CAPTURED,
                            }))
                          }
                          className={`text-left rounded-xl border-2 p-3.5 ${
                            active ? 'border-blue-600 bg-blue-50/60' : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="text-sm font-bold text-[#0f172a]">{ev.title}</div>
                          <div className="text-xs text-[#64748b] mt-0.5">{ev.sub}</div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Metrics Window Selector */}
                <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1.5">
                      Report Data Range
                    </label>
                    <select
                      value={studioConfig.dataScope}
                      onChange={(e) => setStudioConfig((prev) => ({ ...prev, dataScope: e.target.value as any }))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0f172a]"
                    >
                      <option value="YESTERDAY">Yesterday Performance</option>
                      <option value="LAST_7_DAYS">Last 7 Days (Weekly)</option>
                      <option value="LAST_30_DAYS">Last 30 Days (Monthly)</option>
                      <option value="LAST_60_DAYS">Last 60 Days (Strategic)</option>
                      <option value="ALL_TIME">All Time (Oct 1 – Present)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block mb-1.5">
                      Report Category Tag
                    </label>
                    <select
                      value={studioConfig.templateCategory}
                      onChange={(e) =>
                        setStudioConfig((prev) => ({ ...prev, templateCategory: e.target.value as TemplateCategory }))
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0f172a]"
                    >
                      <option value="DAILY_BRIEFING">Daily Executive Report</option>
                      <option value="WEEKLY_REPORT">Weekly Strategy Digest</option>
                      <option value="MONTHLY_AUDIT">Monthly Audit & Settlement</option>
                      <option value="STRATEGIC_60_DAY">60-Day Strategic Review</option>
                      <option value="PAYMENT_FAILED">Failed Checkout Recovery</option>
                      <option value="PAYMENT_CAPTURED">Order Paid Fulfillment</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* STEP 2: MESSAGE TEMPLATE, EMAIL SUBJECT & PDF SECTIONS          */}
            {/* ============================================================== */}
            {studioStep === 2 && (
              <div className="space-y-5">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#6d28d9]">
                    Step 2 of 3
                  </span>
                  <h3 className="text-base font-bold text-[#0f172a]">
                    Output Channels, WhatsApp Template & Signed PDF Setup
                  </h3>
                </div>

                {/* Channels Row */}
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { key: 'emailHtml' as const, label: 'Executive Email HTML', icon: Mail },
                    { key: 'whatsappDigest' as const, label: 'WhatsApp Dispatch', icon: MessageSquare },
                    { key: 'pdfAttachment' as const, label: 'Attach Signed A4 PDF', icon: FileText },
                    { key: 'aiTelemate' as const, label: 'AI Telemate Queue', icon: PhoneCall },
                  ].map((ch) => {
                    const Icon = ch.icon;
                    const enabled = studioConfig.channels[ch.key];
                    return (
                      <button
                        key={ch.key}
                        type="button"
                        onClick={() =>
                          setStudioConfig((prev) => ({
                            ...prev,
                            channels: { ...prev.channels, [ch.key]: !enabled },
                          }))
                        }
                        className={`p-3 rounded-xl border text-left flex items-center justify-between gap-2 ${
                          enabled ? 'border-[#6d28d9] bg-violet-50/40' : 'border-slate-200 bg-white'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0f172a]">
                          <Icon className="w-4 h-4 text-[#6d28d9]" />
                          {ch.label}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-[#64748b]'
                          }`}
                        >
                          {enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="text-xs font-bold text-[#334155] block mb-1.5">Email Subject Line</label>
                  <input
                    type="text"
                    value={studioConfig.emailSubject}
                    onChange={(e) => setStudioConfig((prev) => ({ ...prev, emailSubject: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0f172a]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-[#334155]">WhatsApp Message Body</label>
                    <span className="text-[10.5px] text-[#6d28d9] font-semibold">Click variable to insert</span>
                  </div>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {[
                      '{{gross_revenue}}',
                      '{{meta_spend}}',
                      '{{blended_roas}}',
                      '{{net_profit}}',
                      '{{failed_pool}}',
                      '{{top_campaign}}',
                      '{{customer_name}}',
                      '{{payment_link}}',
                    ].map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => insertVariable(tok)}
                        className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-mono text-[#334155] hover:border-[#6d28d9] hover:text-[#6d28d9]"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>
                  <textarea
                    ref={whatsappTextareaRef}
                    rows={6}
                    value={studioConfig.whatsappTemplate}
                    onChange={(e) => setStudioConfig((prev) => ({ ...prev, whatsappTemplate: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-[#0f172a] focus:outline-none focus:border-[#6d28d9] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#334155] block mb-1.5">Executive Note / Footer</label>
                  <input
                    type="text"
                    value={studioConfig.executiveMemo}
                    onChange={(e) => setStudioConfig((prev) => ({ ...prev, executiveMemo: e.target.value }))}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-[#0f172a]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-[#334155] block mb-1.5">
                    Included Sections in A4 PDF & Email
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { k: 'dailyChart' as const, label: '7-Day Trend Chart' },
                      { k: 'topCampaigns' as const, label: 'Top Campaigns ROAS Table' },
                      { k: 'failureAudit' as const, label: 'Failed Checkout Leakage' },
                    ].map((sec) => {
                      const on = studioConfig.pdfSections[sec.k];
                      return (
                        <button
                          key={sec.k}
                          type="button"
                          onClick={() =>
                            setStudioConfig((prev) => ({
                              ...prev,
                              pdfSections: { ...prev.pdfSections, [sec.k]: !on },
                            }))
                          }
                          className={`px-3 py-1.5 rounded-xl border text-xs font-semibold ${
                            on
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-slate-50 border-slate-200 text-[#64748b]'
                          }`}
                        >
                          {on ? '✓ ' : ''}
                          {sec.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* STEP 3 (LAST STEP): GMAIL + PAIRED WHATSAPP NUMBERS & LAUNCH!  */}
            {/* ============================================================== */}
            {studioStep === 3 && (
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
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold disabled:opacity-40 ${
                                rec.sendEmail && rec.email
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
                              className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold disabled:opacity-40 ${
                                rec.sendWhatsapp && rec.whatsapp.trim()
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
                {studioStep < 3 ? (
                  <button
                    type="button"
                    onClick={() => setStudioStep((prev) => (prev < 3 ? ((prev + 1) as any) : prev))}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0f172a] text-white text-xs font-bold hover:bg-slate-800"
                  >
                    Next Step
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={savingStudio}
                      onClick={() => handleSaveStudio(true, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[#0f172a] text-xs font-bold hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Play className="w-3.5 h-3.5 text-slate-600" />
                      Launch & Test
                    </button>
                    <button
                      type="button"
                      disabled={savingStudio}
                      onClick={() => handleSaveStudio(false, true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-bold hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Launch & Send WA
                    </button>
                    <button
                      type="button"
                      disabled={savingStudio}
                      onClick={() => handleSaveStudio(false, false)}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#6d28d9] text-white text-xs font-bold hover:bg-[#5b21b6] shadow-sm disabled:opacity-50"
                    >
                      <Rocket className="w-3.5 h-3.5" />
                      {savingStudio ? 'Launching...' : editingWorkflowId ? 'Save & Update' : 'Launch Automation'}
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
                  onClick={() => setActiveModule('wati')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-bold transition-colors ${
                    baileysStatus?.isConnected
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                      : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  <QrCode className="w-3 h-3" />
                  {baileysStatus?.isConnected
                    ? `WA Linked: +${baileysStatus.linkedPhone || 'Connected'}`
                    : 'Link WhatsApp QR →'}
                </button>
                <span className="text-xs font-semibold text-[#64748b]">
                  GlobalInch · VastuWheel PostgreSQL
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
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                  isSelected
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
          className={`rounded-xl px-4 py-3 text-xs font-semibold border flex items-center justify-between ${
            bannerMsg.type === 'ok'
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
                <h3 className="text-base font-bold text-[#0f172a]">No Active Automation Workflows</h3>
                <p className="text-xs text-[#64748b]">
                  Create a custom report schedule with Daily/Weekly/Monthly/60-Day frequencies and paired Gmail + WhatsApp delivery, or restore the 3 core GlobalInch presets.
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
                  {restoringDefaults ? 'Restoring...' : 'Restore 3 GlobalInch Workflows'}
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
                    className={`rounded-2xl border border-slate-200 border-t-[3px] ${
                      isActive ? 'border-t-emerald-500' : 'border-t-slate-300'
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
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-bold ${
                            isActive
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-slate-100 border-slate-200 text-[#64748b]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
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
                            className={`text-xs font-bold tabular-nums ${
                              wf.triggerType === 'PAYMENT_FAILED' ? 'text-rose-700' : 'text-[#6d28d9]'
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
                          {sendingWaId === wf.id ? 'Sending...' : 'Send WA'}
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              title: 'WhatsApp Baileys QR',
              status: baileysStatus?.isConnected ? 'QR Linked' : 'Scan QR Required',
              tone: baileysStatus?.isConnected
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-800',
              desc: 'Direct QR-linked WhatsApp Web transport sending Automation templates + Groq AI auto-replies.',
              spec: baileysStatus?.linkedPhone ? `+${baileysStatus.linkedPhone}` : 'Open WhatsApp QR & Groq',
            },
            {
              title: 'Gmail / SMTP Dispatch',
              status: 'Configured',
              tone: 'bg-emerald-50 border-emerald-200 text-emerald-700',
              desc: 'HTML briefing renderer with daily performance bars, Top Campaign ROAS, and signed PDF dossier attachment.',
              spec: 'reports@globalinch.in',
            },
            {
              title: 'A4 PDF Generator',
              status: 'Active',
              tone: 'bg-emerald-50 border-emerald-200 text-emerald-700',
              desc: 'Generates printable A4 performance dossiers backed by live PostgreSQL journey and Meta insight tables.',
              spec: 'Vector + Print Export',
            },
            {
              title: 'AI Telemate Queue',
              status: 'Linked',
              tone: 'bg-violet-50 border-violet-200 text-[#6d28d9]',
              desc: 'Tags unrecovered Razorpay checkout declines and queues ₹1,499 leads for automated voice callback.',
              spec: `${liveMetrics.failedCount} Failed Eligible`,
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
      )}
    </div>
  );
};
