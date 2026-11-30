'use client';

import React from 'react';
import {
  Home,
  BarChart2,
  Users,
  UserCheck,
  Building2,
  UserPlus,
  CreditCard,
  Video,
  FileText,
  Zap,
  Globe,
  PhoneCall,
  MessageSquare,
  ShieldCheck,
  Webhook,
  Lock,
  ScrollText,
  Settings,
  Crown,
  Activity,
} from 'lucide-react';
import { NavigationModule } from '../../lib/types';

interface SidebarProps {
  activeModule: NavigationModule;
  onSelectModule: (module: NavigationModule) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeModule, onSelectModule }) => {
  const navSections = [
    {
      group: 'OVERVIEW',
      items: [
        { id: 'dashboard' as NavigationModule, label: 'Dashboard', icon: Home },
        { id: 'analytics' as NavigationModule, label: 'Analytics', icon: BarChart2 },
      ],
    },
    {
      group: 'LEAD & CUSTOMERS',
      items: [
        { id: 'leads' as NavigationModule, label: 'Lead Management', icon: Users },
        { id: 'customers' as NavigationModule, label: 'Customer 360 CRM', icon: UserCheck },
        { id: 'accounts' as NavigationModule, label: 'Accounts', icon: Building2 },
        { id: 'team' as NavigationModule, label: 'Team & Roles', icon: UserPlus },
        { id: 'automation' as NavigationModule, label: 'Automation Hub', icon: Zap },
      ],
    },
    {
      group: 'BUSINESS & GROWTH',
      items: [
        { id: 'razorpay' as NavigationModule, label: 'Razorpay Gateway', icon: CreditCard },
        { id: 'meta-ads' as NavigationModule, label: 'Meta Video Ads', icon: Video },
        { id: 'reports' as NavigationModule, label: 'Revenue & Reports', icon: FileText },
        { id: 'landing-pages' as NavigationModule, label: 'Landing Pages', icon: Globe },
        { id: 'ai-voice' as NavigationModule, label: 'AI Voice (Pooja)', icon: PhoneCall },
        { id: 'wati' as NavigationModule, label: 'WATI WhatsApp', icon: MessageSquare },
      ],
    },
    {
      group: 'SYSTEM & RBAC',
      items: [
        { id: 'health' as NavigationModule, label: 'Integration Health', icon: ShieldCheck },
        { id: 'webhooks' as NavigationModule, label: 'Webhooks & APIs', icon: Webhook },
        { id: 'rbac' as NavigationModule, label: 'Team & Access (RBAC)', icon: Lock },
        { id: 'audit' as NavigationModule, label: 'Audit Logs', icon: ScrollText },
        { id: 'settings' as NavigationModule, label: 'Settings', icon: Settings },
      ],
    },
  ];

  return (
    <aside className="w-[255px] flex-shrink-0 h-screen bg-white border-r border-[#eef0f6] flex flex-col justify-between overflow-y-auto select-none">
      <div>
        {/* Brand Logo Header (80px height to match TopHeader exactly) */}
        <div className="h-[80px] flex items-center px-6 gap-3">
          <div className="w-8.5 h-8.5 rounded-xl bg-gradient-to-tr from-[#6366f1] via-[#7c3aed] to-[#8b5cf6] flex items-center justify-center shadow-md shadow-purple-500/25 text-white">
            <Activity className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="font-extrabold text-[20px] tracking-tight text-[#111827]">
            LeadPulse
          </span>
        </div>

        {/* Navigation Sections with Generous Spacing */}
        <div className="px-3.5 py-1 space-y-5">
          {navSections.map((sec, idx) => (
            <div key={idx}>
              <div className="text-[11px] font-black tracking-wider text-[#334155] uppercase px-4 mb-2">
                {sec.group}
              </div>
              <div className="space-y-1">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`sidebar-nav-${item.id}`}
                      onClick={() => onSelectModule(item.id)}
                      className={`relative w-full flex items-center gap-3.5 px-4 py-2.5 rounded-xl text-[13.5px] transition-all duration-150 text-left ${
                        isActive
                          ? 'bg-[#ede9fe] text-[#7c3aed] font-black shadow-xs'
                          : 'text-[#0f172a] hover:text-[#7c3aed] hover:bg-[#ede9fe]/40 font-bold'
                      }`}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-6 rounded-r-full bg-[#7c3aed] shadow-xs" />
                      )}
                      <Icon
                        className={`w-4.5 h-4.5 shrink-0 ${
                          isActive ? 'text-[#7c3aed] stroke-[2.5]' : 'text-[#475569] group-hover:text-[#7c3aed]'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Upgrade to Pro Banner at bottom */}
      <div className="p-4 mt-6">
        <div className="relative overflow-hidden rounded-2xl p-4 bg-gradient-to-br from-[#6366f1] via-[#7c3aed] to-[#8b5cf6] text-white shadow-lg shadow-purple-500/20">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white/95 mb-1">
            <Crown className="w-3.5 h-3.5 text-amber-300" />
            <span>Upgrade to Pro</span>
          </div>
          <h4 className="text-[14px] font-bold leading-tight">Save 50% Today</h4>
          <p className="text-[10.5px] text-white/80 mt-1 leading-snug">
            Get exclusive features and early access.
          </p>
        </div>
      </div>
    </aside>
  );
};
