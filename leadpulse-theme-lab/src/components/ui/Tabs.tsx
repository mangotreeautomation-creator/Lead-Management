import React from 'react';

interface TabItem {
  id: string;
  label: string;
  badge?: number | string;
  icon?: React.ElementType;
}

interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  tabs,
  activeTab,
  onChange,
  className = ''
}) => {
  return (
    <div className={`flex items-center space-x-1.5 border-b border-[#e2e8f0] pb-2 overflow-x-auto scrollbar-none ${className}`}>
      {tabs.map(tab => {
        const isActive = tab.id === activeTab;
        const Icon = tab.icon;

        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={`group inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all whitespace-nowrap shadow-xs ${
              isActive
                ? 'bg-[#7c3aed] text-white shadow-purple-500/20'
                : 'bg-white border border-[#e2e8f0] text-[#0f172a] hover:bg-purple-50 hover:text-[#7c3aed]'
            }`}
          >
            {Icon && (
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-white' : 'text-[#7c3aed] group-hover:text-[#7c3aed]'
                }`}
              />
            )}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-purple-100 text-[#7c3aed]'
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
