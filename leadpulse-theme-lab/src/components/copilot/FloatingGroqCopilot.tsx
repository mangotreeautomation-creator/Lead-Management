'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  Compass,
  Copy,
  CreditCard,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { ThreeDRobotCanvas } from './ThreeDRobotCanvas';
import { apiClient, themeLabApi } from '../../lib/api';
import { useApp } from '../../context/AppContext';
import { NavigationModule } from '../../lib/types';

interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  latencyMs?: number;
  isError?: boolean;
}

const STORAGE_POS_KEY = 'leadpulse_copilot_pos_v1';
const SAFE_TOP = 74;
const EDGE_PAD = 16;

const MODULE_META: Record<string, { label: string; navId: NavigationModule }> = {
  overview: { label: 'Overview -> Dashboard', navId: 'dashboard' },
  dashboard: { label: 'Overview -> Dashboard', navId: 'dashboard' },
  analytics: { label: 'Overview -> Analytics', navId: 'analytics' },
  leads: { label: 'Lead & Customers -> Lead Management', navId: 'leads' },
  customers: { label: 'Lead & Customers -> Customer 360 CRM', navId: 'customers' },
  accounts: { label: 'Lead & Customers -> Accounts', navId: 'accounts' },
  team: { label: 'Lead & Customers -> Team & Roles', navId: 'team' },
  automation: { label: 'Lead & Customers -> Automation Hub', navId: 'automation' },
  razorpay: { label: 'Business & Growth -> Razorpay Gateway', navId: 'razorpay' },
  'meta-ads': { label: 'Business & Growth -> Meta Video Ads', navId: 'meta-ads' },
  reports: { label: 'Business & Growth -> Revenue & Reports', navId: 'reports' },
  'landing-pages': { label: 'Business & Growth -> Landing Pages', navId: 'landing-pages' },
  'ai-voice': { label: 'AI Voice & Telemate -> AI Dashboard', navId: 'ai-voice' },
  'ai-campaigns': { label: 'AI Voice & Telemate -> Campaigns', navId: 'ai-campaigns' },
  'ai-agents': { label: 'AI Voice & Telemate -> Voice Agents', navId: 'ai-agents' },
  'ai-knowledge': { label: 'AI Voice & Telemate -> Knowledge Base', navId: 'ai-knowledge' },
  'ai-crm-calls': { label: 'AI Voice & Telemate -> AI CRM & Calls', navId: 'ai-crm-calls' },
  wati: { label: 'Business & Growth -> WhatsApp QR & Groq', navId: 'wati' },
  health: { label: 'System & Access -> Integration Health', navId: 'health' },
  webhooks: { label: 'System & Access -> Webhooks & APIs', navId: 'webhooks' },
  rbac: { label: 'System & Access -> Team & Access', navId: 'rbac' },
  audit: { label: 'System & Access -> Audit Logs', navId: 'audit' },
  settings: { label: 'System & Access -> Settings', navId: 'settings' },
};

const SUGGESTED_CARDS = [
  {
    icon: Compass,
    label: 'Where am I right now?',
    prompt: 'Main abhi kis company, category aur page par hu?',
  },
  {
    icon: ShieldCheck,
    label: 'Give Company Access',
    prompt: 'Kisi ko company/category access dena hai, kaha jaun?',
  },
  {
    icon: BarChart3,
    label: "Today's Revenue",
    prompt: "Show today's live workspace revenue & leads summary",
  },
  {
    icon: CreditCard,
    label: 'Recovery & Meta ROAS',
    prompt: 'Meta Ads ROAS aur Razorpay failed pool status batao',
  },
];

function extractNavActions(raw: string): {
  cleanText: string;
  actions: Array<{ moduleId: NavigationModule; label: string }>;
} {
  const actions: Array<{ moduleId: NavigationModule; label: string }> = [];
  const seen = new Set<string>();
  const cleanText = raw
    .replace(/\[\[NAV:([a-z0-9-]+)\|([^\]]+)\]\]/gi, (_, modRaw, labelRaw) => {
      const key = String(modRaw || '').toLowerCase();
      const meta = MODULE_META[key];
      if (meta && !seen.has(meta.navId)) {
        seen.add(meta.navId);
        actions.push({ moduleId: meta.navId, label: String(labelRaw || '').trim() });
      }
      return '';
    })
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { cleanText, actions };
}

function formatCopilotText(text: string): React.ReactNode[] {
  const lines = text.split('\n');
  return lines.map((line, li) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return (
      <React.Fragment key={li}>
        {tokens.map((tok, ti) => {
          if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
            return (
              <strong key={ti} className="font-semibold text-[#0f172a]">
                {tok.slice(2, -2)}
              </strong>
            );
          }
          if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
            return (
              <strong key={ti} className="font-semibold text-[#0f172a]">
                {tok.slice(1, -1)}
              </strong>
            );
          }
          return <React.Fragment key={ti}>{tok}</React.Fragment>;
        })}
        {li < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const FloatingGroqCopilot: React.FC = () => {
  const {
    selectedCompany,
    selectedVertical,
    selectedCategories,
    activeModule,
    setActiveModule,
    perspectiveTab,
    dateRange,
    customDateRange,
    currentUser,
  } = useApp();
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeModel, setActiveModel] = useState<string>('openai/gpt-oss-120b');
  const [isGroqReady, setIsGroqReady] = useState<boolean>(true);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);

  // Viewport + draggable dock coordinates (unified [3D Robot + Help AI pill])
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 1280, h: 720 });
  const [dockPos, setDockPos] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingDock, setIsDraggingDock] = useState(false);

  const dockRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    distance: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0, distance: 0 });

  const getDockBounds = useCallback(() => {
    const rect = dockRef.current?.getBoundingClientRect();
    return {
      w: rect?.width || 116,
      h: rect?.height || 148,
    };
  }, []);

  const clampPos = useCallback(
    (x: number, y: number, vw: number, vh: number) => {
      const { w: dockW, h: dockH } = getDockBounds();
      return {
        x: Math.max(EDGE_PAD, Math.min(vw - dockW - EDGE_PAD, x)),
        y: Math.max(SAFE_TOP, Math.min(vh - dockH - EDGE_PAD, y)),
      };
    },
    [getDockBounds]
  );

  // Initialize default bottom-right or saved position on mount & handle resize
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ w: vw, h: vh });

    let initial: { x: number; y: number } | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_POS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          initial = clampPos(parsed.x, parsed.y, vw, vh);
        }
      }
    } catch {
      // ignore storage errors
    }

    if (!initial) {
      initial = {
        x: Math.max(EDGE_PAD, vw - 134),
        y: Math.max(SAFE_TOP, vh - 166),
      };
    }
    setDockPos(initial);

    const onResize = () => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      setViewport({ w: nw, h: nh });
      setDockPos((prev) => (prev ? clampPos(prev.x, prev.y, nw, nh) : prev));
    };

    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampPos]);

  useEffect(() => {
    let mounted = true;
    themeLabApi
      .getGroqConfig()
      .then((res) => {
        if (!mounted || !res?.data) return;
        if (res.data.model) setActiveModel(res.data.model);
        if (typeof res.data.isEnabled === 'boolean') {
          setIsGroqReady(res.data.isEnabled);
        }
      })
      .catch(() => {
        // Silent fallback if backend config endpoint is unavailable
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isSending, isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // Unified drag-anywhere + click-to-toggle for BOTH 3D Robot and Help AI pill together
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds.active) return;

      const dx = e.clientX - ds.startX;
      const dy = e.clientY - ds.startY;
      ds.distance = Math.hypot(dx, dy);

      const clamped = clampPos(ds.originX + dx, ds.originY + dy, window.innerWidth, window.innerHeight);
      setDockPos(clamped);
    };

    const onPointerUp = () => {
      const ds = dragStateRef.current;
      if (!ds.active) return;
      ds.active = false;
      setIsDraggingDock(false);

      if (ds.distance < 6) {
        setIsOpen((prev) => !prev);
      } else {
        setDockPos((latest) => {
          if (latest) {
            try {
              localStorage.setItem(STORAGE_POS_KEY, JSON.stringify(latest));
            } catch {
              // ignore storage errors
            }
          }
          return latest;
        });
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [clampPos]);

  const handleDockPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!dockPos) return;
    e.preventDefault();
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      originX: dockPos.x,
      originY: dockPos.y,
      distance: 0,
    };
    setIsDraggingDock(true);
  };

  // Compute exact anchored coordinates for the Chat Popup so it ALWAYS opens right where the robot sits
  const chatLayout = useMemo(() => {
    const pos = dockPos || { x: viewport.w - 224, y: viewport.h - 118 };
    const { w: dockW, h: dockH } = getDockBounds();
    const chatW = Math.min(410, viewport.w - EDGE_PAD * 2);
    const chatH = Math.min(545, viewport.h - SAFE_TOP - EDGE_PAD);

    const dockCenterX = pos.x + dockW / 2;
    const dockCenterY = pos.y + dockH / 2;
    const isRightHalf = dockCenterX > viewport.w / 2;
    const isLowerHalf = dockCenterY > viewport.h / 2;

    // Prefer opening cleanly beside the dock so both Robot+Help and Chat stay visible together
    let left: number;
    const gap = 12;
    const fitsLeftOfDock = pos.x - gap - chatW >= EDGE_PAD;
    const fitsRightOfDock = pos.x + dockW + gap + chatW <= viewport.w - EDGE_PAD;

    if (isRightHalf && fitsLeftOfDock) {
      left = pos.x - gap - chatW;
    } else if (!isRightHalf && fitsRightOfDock) {
      left = pos.x + dockW + gap;
    } else if (fitsLeftOfDock) {
      left = pos.x - gap - chatW;
    } else if (fitsRightOfDock) {
      left = pos.x + dockW + gap;
    } else {
      // Narrow screen fallback: align horizontally with dock
      left = isRightHalf ? pos.x + dockW - chatW : pos.x;
    }
    left = Math.max(EDGE_PAD, Math.min(viewport.w - chatW - EDGE_PAD, left));

    // Align vertically to the quadrant where the robot is placed
    let top: number;
    if (!fitsLeftOfDock && !fitsRightOfDock) {
      // Stacked fallback when screen is very narrow
      const spaceAbove = pos.y - SAFE_TOP - gap;
      const spaceBelow = viewport.h - (pos.y + dockH + gap) - EDGE_PAD;
      top = spaceAbove >= spaceBelow ? pos.y - gap - chatH : pos.y + dockH + gap;
    } else {
      top = isLowerHalf ? pos.y + dockH - chatH : pos.y;
    }
    top = Math.max(SAFE_TOP, Math.min(viewport.h - chatH - EDGE_PAD, top));

    return { left, top, width: chatW, height: chatH };
  }, [dockPos, viewport, getDockBounds]);

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || isSending) return;

    const userMsg: CopilotMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: query,
    };

    const nextThread = [...messages, userMsg];
    setMessages(nextThread);
    if (!textOverride) setInput('');
    setIsSending(true);

    try {
      const historyPayload = nextThread
        .filter((m) => !m.isError)
        .slice(-5)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));

      const normalizedMod = String(activeModule || 'dashboard').toLowerCase();
      const modInfo = MODULE_META[normalizedMod] || MODULE_META.dashboard;
      const tabLabel =
        perspectiveTab === 'META'
          ? 'Meta Ads Intelligence'
          : perspectiveTab === 'RAZORPAY'
            ? 'Razorpay Financial Gateway'
            : 'All Unified Overview';
      const drLabel =
        dateRange === 'CUSTOM' && customDateRange?.label
          ? customDateRange.label
          : dateRange === 'ALL_TIME'
            ? 'All Time'
            : String(dateRange || 'All Time').replace(/_/g, ' ');

      apiClient.setWorkspaceScope(selectedCompany, selectedVertical, selectedCategories);
      const isLive = apiClient.isWorkspaceActiveWithData();

      const res = await themeLabApi.dashboardCopilotChat({
        prompt: query,
        history: historyPayload,
        uiContext: {
          companyCode: selectedCompany,
          companyName:
            selectedCompany === 'ALL'
              ? 'All Companies Combined'
              : selectedCompany === 'GLOBALINCH'
                ? 'GlobalInch'
                : selectedCompany === 'VASTU_SHIKHAR'
                  ? 'Vastu Shikhar'
                  : 'Mango Tree Technology',
          categories: selectedCategories,
          activeModuleId: modInfo.navId,
          activeModuleLabel: modInfo.label,
          activeTab: tabLabel,
          dateRangeLabel: drLabel,
          userName: currentUser?.fullName || 'Alfaz Mansuri',
          userRole: currentUser?.role || 'SUPER_ADMIN',
          isLiveDataWorkspace: isLive,
        },
      });

      const replyText =
        res?.reply?.trim() || 'No response text returned from Groq. Please try again.';

      if (res?.model) setActiveModel(res.model);

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: replyText,
          model: res?.model,
          latencyMs: res?.latencyMs,
        },
      ]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            err?.message ||
            'Unable to reach Groq AI service right now. Please verify the backend server is running.',
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  };

  const companyLabel =
    selectedCompany === 'ALL'
      ? 'All Companies'
      : selectedCompany === 'GLOBALINCH'
        ? 'GlobalInch'
        : selectedCompany === 'VASTU_SHIKHAR'
          ? 'Vastu Shikhar'
          : 'Mango Tree';

  const categoryLabel = selectedCategories.includes('ALL')
    ? 'All Units'
    : selectedCategories.map((c) => (c === 'VASTU_REPORT' ? 'Vastu Wheel' : c)).join(', ');

  if (!dockPos) return null;

  return (
    <>
      {/* SMART QUADRANT-ANCHORED GROQ COPILOT POPUP (OPENS RIGHT WHERE ROBOT LIVES) */}
      {isOpen && (
        <div
          style={{
            position: 'fixed',
            left: chatLayout.left,
            top: chatLayout.top,
            width: chatLayout.width,
            height: chatLayout.height,
          }}
          className="z-50 flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28)] animate-fade-scale"
          role="dialog"
          aria-label="LeadPulse AI Copilot"
        >
          {/* Midnight Obsidian-Indigo Header matched to TopHeader */}
          <div className="bg-gradient-to-r from-[#0f172a] via-[#171d3f] to-[#1e1b4b] px-4 py-3 text-white shrink-0 border-b border-white/10">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#6d28d9] via-[#7c3aed] to-[#6366f1] flex items-center justify-center shadow-sm ring-1 ring-white/20 shrink-0">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[13.5px] font-bold tracking-tight truncate">
                      LeadPulse AI Copilot
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {isGroqReady ? 'LIVE' : 'STANDBY'}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-300 truncate mt-0.5">
                    {(MODULE_META[String(activeModule || 'dashboard').toLowerCase()] || MODULE_META.dashboard).label} · {companyLabel} ({categoryLabel})
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  title="Clear conversation"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title="Minimize Copilot"
                  className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Clean SaaS Conversation Area */}
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-[#f8fafc]"
          >
            {messages.length === 0 ? (
              <div className="space-y-4 py-1">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-violet-50 text-[#6d28d9]">
                      <Sparkles className="w-3.5 h-3.5" />
                    </span>
                    <span className="text-[13px] font-bold text-[#0f172a]">
                      Ask LeadPulse Anything
                    </span>
                  </div>
                  <p className="text-[12px] text-[#64748b] leading-relaxed">
                    Currently on <strong className="text-[#0f172a]">{companyLabel} · {categoryLabel}</strong>{' '}
                    ({(MODULE_META[String(activeModule || 'dashboard').toLowerCase()] || MODULE_META.dashboard).label}). Ask where to go, permissions, or live metrics.
                  </p>
                </div>

                <div>
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-2">
                    Suggested Queries
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SUGGESTED_CARDS.map((card) => {
                      const Icon = card.icon;
                      return (
                        <button
                          key={card.label}
                          type="button"
                          onClick={() => sendMessage(card.prompt)}
                          disabled={isSending}
                          className="group flex flex-col items-start gap-1.5 rounded-xl border border-slate-200/90 bg-white p-3 text-left shadow-sm hover:border-[#6d28d9]/40 hover:bg-violet-50/30 transition-all cursor-pointer disabled:opacity-50"
                        >
                          <Icon className="w-4 h-4 text-[#6d28d9] group-hover:scale-110 transition-transform" />
                          <span className="text-[12px] font-semibold text-[#0f172a] leading-snug">
                            {card.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                if (isUser) {
                  return (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[84%] rounded-2xl rounded-br-sm bg-gradient-to-r from-[#5b21b6] to-[#6d28d9] px-3.5 py-2.5 text-[12.5px] font-medium text-white shadow-sm leading-relaxed">
                        {msg.content}
                      </div>
                    </div>
                  );
                }
                const { cleanText, actions } = extractNavActions(msg.content);
                return (
                  <div key={msg.id} className="flex items-start gap-2 group">
                    <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-[#6d28d9] border border-violet-200/70">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div
                        className={`rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-[12.5px] leading-[1.6] shadow-sm ${
                          msg.isError
                            ? 'bg-rose-50 border border-rose-200 text-rose-800'
                            : 'bg-white border border-slate-200/80 text-[#1e293b]'
                        }`}
                      >
                        {formatCopilotText(cleanText)}
                        {actions.length > 0 && !msg.isError && (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                            {actions.map((act) => (
                              <button
                                key={act.moduleId}
                                type="button"
                                onClick={() => setActiveModule(act.moduleId as any)}
                                className="inline-flex items-center gap-1 rounded-lg bg-violet-50 hover:bg-[#6d28d9] border border-violet-200 px-2.5 py-1 text-[11px] font-bold text-[#6d28d9] hover:text-white transition-colors cursor-pointer"
                              >
                                <span>{act.label}</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="mt-1 px-1 flex items-center justify-between text-[10px] font-medium text-slate-400">
                        <span>
                          {msg.latencyMs
                            ? `${msg.model || activeModel} • ${(msg.latencyMs / 1000).toFixed(2)}s`
                            : activeModel}
                        </span>
                        {!msg.isError && (
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, cleanText)}
                            className="opacity-0 group-hover:opacity-100 inline-flex items-center gap-1 text-slate-400 hover:text-[#6d28d9] transition-opacity cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600" />
                                <span className="text-emerald-600">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copy</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}

            {isSending && (
              <div className="flex items-start gap-2">
                <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-[#6d28d9]">
                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                </div>
                <div className="rounded-2xl rounded-tl-sm bg-white border border-slate-200/80 px-3.5 py-2.5 shadow-sm flex items-center gap-2 text-[12px] font-medium text-[#475569]">
                  <span className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-bounce [animation-delay:-0.2s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-bounce [animation-delay:-0.1s]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-500 animate-bounce" />
                  </span>
                  <span>Querying live telemetry...</span>
                </div>
              </div>
            )}
          </div>

          {/* Production Composer Dock */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-white border-t border-slate-200/90 shrink-0"
          >
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#f8fafc] px-2.5 py-1.5 focus-within:bg-white focus-within:border-[#6d28d9] focus-within:ring-2 focus-within:ring-violet-500/15 transition-all">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask revenue, Meta ROAS, Razorpay, leads..."
                disabled={isSending}
                className="flex-1 bg-transparent px-1.5 py-1.5 text-[12.5px] font-medium text-[#0f172a] placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!input.trim() || isSending}
                aria-label="Send message to LeadPulse AI"
                className="h-8 w-8 rounded-lg bg-gradient-to-r from-[#5b21b6] to-[#7c3aed] text-white flex items-center justify-center shadow-sm hover:brightness-105 active:scale-95 transition-all disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* UNIFIED DRAGGABLE DOCK: STUDIO CERAMIC "AI Help ✨" CAPSULE ABOVE 3D MASCOT */}
      <div
        ref={dockRef}
        onPointerDown={handleDockPointerDown}
        style={{
          position: 'fixed',
          left: dockPos.x,
          top: dockPos.y,
          touchAction: 'none',
        }}
        title="Drag anywhere to reposition • Click to open/close AI Copilot"
        className={`z-50 group flex flex-col items-center select-none ${
          isDraggingDock ? 'cursor-grabbing scale-[1.04]' : 'cursor-grab'
        } transition-transform duration-150`}
      >
        {/* Clean ceramic-white floating capsule + single pearl thought dot above robot antenna */}
        <div
          style={{ animation: isDraggingDock ? 'none' : 'floatBalloon 3.2s ease-in-out infinite' }}
          className="relative z-20 flex flex-col items-center transition-transform duration-200 group-hover:-translate-y-0.5"
        >
          <div
            className={`flex items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 border backdrop-blur-xl transition-all duration-200 ${
              isOpen
                ? 'bg-[#0f172a] border-violet-400/50 text-white shadow-[0_12px_28px_-6px_rgba(15,23,42,0.45)]'
                : 'bg-white/95 border-violet-200/80 text-[#0f172a] shadow-[0_10px_26px_-6px_rgba(15,23,42,0.16),0_4px_12px_-2px_rgba(124,58,237,0.18)] group-hover:border-violet-400/80 group-hover:shadow-[0_14px_30px_-6px_rgba(124,58,237,0.3)]'
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.75)] animate-pulse shrink-0" />
            <span className="text-[13px] font-bold tracking-tight leading-none">
              {isOpen ? 'Close' : 'AI Help'}
            </span>
            <span className="w-5 h-5 rounded-full bg-gradient-to-tr from-[#6d28d9] via-[#7c3aed] to-[#8b5cf6] text-white flex items-center justify-center shadow-xs shrink-0">
              <Sparkles className="w-3 h-3" />
            </span>
          </div>

          {/* Crisp minimalist thought dot bridging capsule and robot antenna */}
          <span
            className={`mt-1 mb-0.5 w-2 h-2 rounded-full border shadow-xs transition-colors ${
              isOpen
                ? 'bg-[#1e1b4b] border-violet-400/60'
                : 'bg-white border-violet-200/90'
            }`}
          />
        </div>

        <div
          style={{ animation: isDraggingDock ? 'none' : 'floatBalloon 3.2s ease-in-out infinite 0.18s' }}
          className="relative z-10 pointer-events-none drop-shadow-[0_12px_20px_rgba(15,23,42,0.15)]"
        >
          <ThreeDRobotCanvas
            size={92}
            isChatOpen={isOpen}
            isThinking={isSending}
          />
        </div>

        {/* Soft floor contact shadow beneath hovering feet */}
        <div className="-mt-3.5 h-2 w-11 rounded-full bg-slate-900/15 blur-[4px] pointer-events-none transition-all duration-300 group-hover:w-12 group-hover:bg-violet-900/20" />
      </div>

      <style jsx>{`
        @keyframes floatBalloon {
          0%,
          100% {
            transform: translateY(0px);
          }
          50% {
            transform: translateY(-5px);
          }
        }
      `}</style>
    </>
  );
};
