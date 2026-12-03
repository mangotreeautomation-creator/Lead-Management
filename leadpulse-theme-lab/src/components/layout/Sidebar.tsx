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
  Activity,
} from 'lucide-react';
import { NavigationModule } from '../../lib/types';
import { useApp } from '../../context/AppContext';
import { apiClient } from '../../lib/api';

interface SidebarProps {
  activeModule: NavigationModule;
  onSelectModule: (module: NavigationModule) => void;
  collapsed?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeModule,
  onSelectModule,
  collapsed = false,
}) => {
  const { selectedCompany, selectedVertical, selectedCategories, setAppStage, isAdminOrOwner } = useApp();
  apiClient.setWorkspaceScope(selectedCompany, selectedVertical, selectedCategories);
  const hasLive = apiClient.isWorkspaceActiveWithData();
  const compName =
    selectedCompany === 'ALL'
      ? 'All Companies'
      : selectedCompany === 'VASTU_SHIKHAR'
      ? 'Vastu Shikhar'
      : selectedCompany === 'MANGO_TREE'
      ? 'Mango Tree Tech'
      : 'GlobalInch';
  const catName =
    selectedVertical === 'VASTU_REPORT'
      ? 'Vastu Wheel Report'
      : selectedVertical === 'ALL'
      ? 'All Categories'
      : selectedVertical;
  const navSections = [
    {
      group: 'Overview',
      items: [
        { id: 'dashboard' as NavigationModule, label: 'Dashboard', icon: Home },
        { id: 'analytics' as NavigationModule, label: 'Analytics', icon: BarChart2 },
      ],
    },
    {
      group: 'Lead & Customers',
      items: [
        { id: 'leads' as NavigationModule, label: 'Lead Management', icon: Users },
        { id: 'customers' as NavigationModule, label: 'Customer 360 CRM', icon: UserCheck },
        { id: 'accounts' as NavigationModule, label: 'Accounts', icon: Building2 },
        ...(isAdminOrOwner ? [{ id: 'team' as NavigationModule, label: 'Team & Roles', icon: UserPlus }] : []),
        { id: 'automation' as NavigationModule, label: 'Automation Hub', icon: Zap },
      ],
    },
    {
      group: 'Business & Growth',
      items: [
        { id: 'razorpay' as NavigationModule, label: 'Razorpay Gateway', icon: CreditCard },
        { id: 'meta-ads' as NavigationModule, label: 'Meta Video Ads', icon: Video },
        { id: 'reports' as NavigationModule, label: 'Revenue & Reports', icon: FileText },
        { id: 'landing-pages' as NavigationModule, label: 'Landing Pages', icon: Globe },
        { id: 'ai-voice' as NavigationModule, label: 'AI Telemate', icon: PhoneCall },
        { id: 'wati' as NavigationModule, label: 'WhatsApp QR & Groq', icon: MessageSquare },
      ],
    },
    {
      group: 'System & Access',
      items: [
        { id: 'health' as NavigationModule, label: 'Integration Health', icon: ShieldCheck },
        { id: 'webhooks' as NavigationModule, label: 'Webhooks & APIs', icon: Webhook },
        ...(isAdminOrOwner ? [
          { id: 'rbac' as NavigationModule, label: 'Team & Access', icon: Lock },
          { id: 'audit' as NavigationModule, label: 'Audit Logs', icon: ScrollText },
        ] : []),
        { id: 'settings' as NavigationModule, label: 'Settings', icon: Settings },
      ],
    },
  ];

  return (
    <aside
      className={`${
        collapsed ? 'w-[72px]' : 'w-[210px] lg:w-[244px]'
      } flex-shrink-0 h-full bg-white border-r border-indigo-100/80 flex flex-col justify-between overflow-y-auto overflow-x-hidden transition-all duration-200 select-none`}
    >
      <div>
        {/* Navigation Groups with High-Contrast Indigo-Violet Palette */}
        <div className={`${collapsed ? 'px-2 py-3 space-y-2' : 'px-3 py-4 space-y-5'}`}>
          {navSections.map((sec, secIdx) => (
            <div key={sec.group}>
              {collapsed ? (
                secIdx > 0 ? <div className="mx-2.5 my-2 border-t border-slate-200/70" /> : null
              ) : (
                <div className="text-[10.5px] font-bold tracking-[0.08em] text-[#6d28d9]/80 uppercase px-3 mb-1.5">
                  {sec.group}
                </div>
              )}
              <div className="space-y-0.5">
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      id={`sidebar-nav-${item.id}`}
                      type="button"
                      title={item.label}
                      onMouseEnter={() => apiClient.prefetchModule(item.id)}
                      onClick={() => onSelectModule(item.id)}
                      className={`group relative w-full flex items-center rounded-xl transition-all duration-150 ${
                        collapsed
                          ? 'justify-center px-0 py-2.5'
                          : 'gap-3 px-3.5 py-2.5 text-left text-[13.5px]'
                      } ${
                        isActive
                          ? 'bg-[#ede9fe] text-[#5b21b6] font-bold shadow-2xs'
                          : 'text-[#1e1b4b] hover:text-[#5b21b6] hover:bg-[#f5f3ff] font-semibold'
                      }`}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-[3.5px] h-5 rounded-r-full bg-[#6d28d9]" />
                      )}
                      <Icon
                        className={`${
                          collapsed ? 'w-[19px] h-[19px]' : 'w-[17px] h-[17px]'
                        } shrink-0 transition-colors ${
                          isActive
                            ? 'text-[#6d28d9] stroke-[2.3]'
                            : 'text-[#4338ca]/80 group-hover:text-[#6d28d9] stroke-[2]'
                        }`}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Workspace Status */}
      <div className={`${collapsed ? 'p-2.5' : 'p-3.5'} border-t border-indigo-50`}>
        <button
          type="button"
          onClick={() => setAppStage('COMPANY_SELECT')}
          title={`${compName} · ${catName}`}
          className={`w-full rounded-xl bg-[#f5f3ff]/70 hover:bg-[#ede9fe]/80 border border-violet-200/70 transition-colors ${
            collapsed ? 'p-2.5 flex items-center justify-center' : 'text-left p-3'
          }`}
        >
          {collapsed ? (
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                hasLive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
              }`}
            />
          ) : (
            <>
              <div className="flex items-center gap-2 text-[11.5px] font-bold text-[#1e1b4b]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    hasLive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                  }`}
                />
                <span className="truncate">{compName} · {catName}</span>
              </div>
              <p className="text-[10.5px] font-semibold text-[#5b21b6] mt-1">
                {hasLive ? 'Razorpay + Meta Ads Synced' : '0 Records · Switch Workspace →'}
              </p>
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
