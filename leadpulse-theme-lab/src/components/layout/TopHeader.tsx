'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { CompanyCategoryDropdown } from './CompanyCategoryDropdown';
import { EnterpriseDateRangePicker } from '../ui/EnterpriseDateRangePicker';
import { Search, Bell, ChevronDown, Database, Sparkles, CheckCircle2, Shield, LogOut, Building2 } from 'lucide-react';

interface TopHeaderProps {
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  title?: string;
  isLiveMode?: boolean;
  onToggleLiveMode?: () => void;
  liveRecordsCount?: number;
  onOpenAuthModal?: () => void;
  onOpenOnboardingModal?: () => void;
  onOpenWorkspaceHub?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  searchQuery: propSearchQuery,
  onSearchChange: propOnSearchChange,
  title = 'Dashboard',
  isLiveMode = true,
  onToggleLiveMode,
  liveRecordsCount = 961,
  onOpenAuthModal,
  onOpenOnboardingModal,
  onOpenWorkspaceHub,
}) => {
  const {
    globalSearch,
    setGlobalSearch,
    isBackendConnected,
    notifications,
    currentUser,
    switchDemoRole,
    sessionUser,
    logoutUser,
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const activeSearch = propSearchQuery !== undefined ? propSearchQuery : globalSearch;
  const handleSearchChange = (q: string) => {
    if (propOnSearchChange) propOnSearchChange(q);
    setGlobalSearch(q);
  };

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
        setShowProfileMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const sampleNotifications = [
    { id: 1, title: 'Payment Captured: ₹1,499.00', time: '5m ago', desc: 'VastuWheel 16-Zone Report by Kavita Kiran (fb4)', isNew: true },
    { id: 2, title: 'Meta Ads Synced: act_845822215217013', time: '12m ago', desc: 'Campaign fb4 generated 18 impressions & 2 clicks', isNew: true },
    { id: 3, title: 'Database Connected: PostgreSQL 16', time: '25m ago', desc: 'Fastify API service healthy on port 4000', isNew: false },
  ];

  return (
    <header className="h-[80px] flex items-center justify-between px-7 bg-transparent select-none flex-shrink-0 gap-6">
      {/* Left: Operating Entity & Funnel Cascading Dropdown (Moved to Leftmost Position) */}
      <div className="flex items-center">
        <CompanyCategoryDropdown onOpenWorkspaceHub={onOpenWorkspaceHub} />
      </div>

      {/* Center: Search Input Capsule (Expansive & Prominent) */}
      <div className="flex-1 max-w-[560px] hidden md:block">
        <div className="relative flex items-center w-full h-[44px] bg-white rounded-full border border-[#e2e8f0] shadow-xs px-4 focus-within:border-purple-400 focus-within:ring-2 focus-within:ring-purple-100 transition-all">
          <Search className="w-4 h-4 text-[#64748b] flex-shrink-0 mr-3" />
          <input
            type="text"
            value={activeSearch}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search leads, phone, payments, UTM campaigns, customers..."
            className="w-full text-[13.5px] text-[#0f172a] placeholder:text-[#64748b] bg-transparent border-none outline-none font-semibold"
          />
          <kbd className="hidden lg:inline-block text-[10px] font-mono font-bold text-[#0f172a] bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
            ⌘K
          </kbd>
        </div>
      </div>

      {/* Right: Date Range Selector, Notifications, User Profile (Clean & Uncluttered) */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0" ref={notifRef}>
        {/* Dual-Month Enterprise Date Range Picker */}
        <EnterpriseDateRangePicker />

        {/* Notification Bell */}
        <div className="relative">
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative w-9 h-9 rounded-full bg-white border border-[#e2e8f0] shadow-xs flex items-center justify-center text-[#0f172a] hover:text-[#7c3aed] hover:bg-slate-50 transition-colors"
          >
            <Bell className="w-4 h-4 text-[#0f172a]" />
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-12 z-50 w-88 bg-white rounded-2xl shadow-2xl border border-[#e2e8f0] p-4 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-[#e2e8f0]">
                <span className="text-xs font-black text-[#0f172a]">System Telemetry &amp; Alerts</span>
                <span className="text-[10px] font-black text-[#7c3aed] bg-[#ede9fe] px-2.5 py-0.5 rounded-full border border-purple-200">
                  3 Real-time Events
                </span>
              </div>
              <div className="divide-y divide-[#f1f5f9] max-h-72 overflow-y-auto mt-1">
                {sampleNotifications.map((n) => (
                  <div key={n.id} className="py-2.5 hover:bg-[#f8fafc] px-2 rounded-xl transition-colors cursor-pointer">
                    <div className="flex items-center justify-between text-xs font-black text-[#0f172a]">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#7c3aed]" />
                        <span>{n.title}</span>
                      </span>
                      <span className="text-[10px] font-mono font-bold text-[#64748b]">{n.time}</span>
                    </div>
                    <p className="text-[11.5px] font-medium text-[#334155] mt-1 pl-3.5">{n.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile & Interactive Role Switcher */}
        <div
          onClick={() => setShowProfileMenu(!showProfileMenu)}
          className="relative flex items-center gap-2.5 cursor-pointer pl-1"
        >
          <div className="w-8.5 h-8.5 rounded-full bg-gradient-to-tr from-[#6366f1] to-[#7c3aed] text-white font-black text-xs flex items-center justify-center shadow-xs">
            {(sessionUser?.fullName || 'A').charAt(0).toUpperCase()}
          </div>
          <div className="text-left hidden lg:block">
            <div className="text-xs font-black text-[#0f172a] leading-tight">
              {sessionUser?.fullName || 'Alfaz Mansuri'}
            </div>
            <div className="text-[9.5px] font-black text-[#7c3aed] tracking-wider uppercase leading-none mt-0.5">
              {sessionUser?.roles?.[0] || 'SUPER ADMIN'}
            </div>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-[#0f172a]" />

          {showProfileMenu && (
            <div className="absolute right-0 top-12 z-50 w-64 bg-white rounded-2xl shadow-2xl border border-[#e2e8f0] p-2 text-xs font-bold text-[#0f172a] animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 border-b border-[#e2e8f0] text-[11px] text-[#475569] font-medium">
                <div>Signed in as <strong className="text-[#0f172a] font-black block text-xs truncate">{sessionUser?.email || 'admin@leadpulse.io'}</strong></div>
                {sessionUser?.tenantName && (
                  <div className="text-[10px] text-[#7c3aed] font-bold mt-0.5 truncate">Workspace: {sessionUser.tenantName}</div>
                )}
              </div>
              <div className="py-1 border-b border-[#e2e8f0]">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowProfileMenu(false);
                    if (onOpenWorkspaceHub) onOpenWorkspaceHub();
                    else if (onOpenOnboardingModal) onOpenOnboardingModal();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left font-black text-[#7c3aed] bg-purple-50 hover:bg-purple-100 transition-colors"
                >
                  <Building2 className="w-4 h-4 text-[#7c3aed]" />
                  <span>Company Hub & Hierarchy</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowProfileMenu(false);
                    if (onOpenAuthModal) onOpenAuthModal();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 mt-1 rounded-xl text-left font-bold text-[#0f172a] hover:bg-slate-50 transition-colors"
                >
                  <Shield className="w-4 h-4 text-[#64748b]" />
                  <span>Switch Account / Sign In</span>
                </button>
              </div>
              <div className="py-1 border-b border-[#e2e8f0]">
                <div className="px-3 py-1.5 text-[10px] uppercase font-black tracking-wider text-[#64748b]">
                  Switch Active Role
                </div>
                {[
                  { role: 'SUPER_ADMIN', label: 'Super Admin', active: true },
                  { role: 'PERFORMANCE_MARKETER', label: 'Performance Marketer', active: false },
                  { role: 'FINANCE_MANAGER', label: 'Finance Manager', active: false },
                  { role: 'AI_OPERATIONS', label: 'AI Voice Operations', active: false },
                ].map((r) => (
                  <button
                    key={r.role}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      switchDemoRole(r.role as any);
                      setShowProfileMenu(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-left transition-colors ${r.active ? 'bg-[#ede9fe] text-[#7c3aed] font-black' : 'hover:bg-slate-50 text-[#0f172a]'
                      }`}
                  >
                    <span>{r.label}</span>
                    {r.active && <CheckCircle2 className="w-3.5 h-3.5 text-[#7c3aed]" />}
                  </button>
                ))}
              </div>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={async (e) => {
                    e.stopPropagation();
                    setShowProfileMenu(false);
                    await logoutUser();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-left font-bold text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4 text-rose-500" />
                  <span>Log Out of Enterprise</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
