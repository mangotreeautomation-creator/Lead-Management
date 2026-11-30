'use client';

import React from 'react';
import { Filter, RotateCcw } from 'lucide-react';
import { DashboardFilterState } from '../../lib/types';

interface DashboardFiltersProps {
  filters: DashboardFilterState;
  onChange: (updated: Partial<DashboardFilterState>) => void;
  onReset: () => void;
  landingPages?: string[];
  reportLanguages?: string[];
}

export const DashboardFilters: React.FC<DashboardFiltersProps> = ({
  filters,
  onChange,
  onReset,
  landingPages = ['fb4', 'sales', 'fb1', 'main'],
  reportLanguages = ['Vastu Wheels English FB4', 'Vastu Wheels Hindi FB4'],
}) => {
  const isFiltered =
    filters.company !== 'ALL' ||
    filters.category !== 'ALL' ||
    filters.landingPage !== 'ALL' ||
    filters.reportLanguage !== 'ALL' ||
    filters.paymentStatus !== 'ALL' ||
    Boolean(filters.searchQuery);

  // Dynamic cascading categories based on selected Operating Company
  const getCategoryOptions = () => {
    switch (filters.company) {
      case 'GLOBALINCH':
        return [
          { value: 'ALL', label: 'All Categories (GlobalInch)' },
          { value: 'VASTU_REPORT', label: 'Vastu Wheel Automated Report' },
          { value: 'PALMISTRY', label: 'Palmistry & Astrological Analysis' },
        ];
      case 'VASTU_SHIKHAR':
        return [
          { value: 'ALL', label: 'All Categories (Vastu Shikhar)' },
          { value: 'ASTROLOGY', label: 'Astrology Consultations' },
          { value: 'VASTU', label: 'Vastu Architecture Audit' },
          { value: 'CONSULTANCY', label: 'Private Bespoke Consultations' },
        ];
      case 'MANGO_TREE':
        return [
          { value: 'ALL', label: 'All Categories (Mango Tree)' },
          { value: 'ASTROSHI', label: 'Astroshi Spiritual Guidance' },
          { value: 'GEMSTONES', label: 'Energized Sacred Remedies' },
        ];
      default:
        return [
          { value: 'ALL', label: 'All Categories Consolidated' },
          { value: 'VASTU_REPORT', label: 'Vastu Wheel Report' },
          { value: 'PALMISTRY', label: 'Palmistry' },
          { value: 'ASTROLOGY', label: 'Astrology' },
          { value: 'CONSULTANCY', label: 'Consultancy' },
        ];
    }
  };

  const handleCompanyChange = (newCompany: string) => {
    // When company changes, reset category to ALL to avoid orphan category selections
    onChange({ company: newCompany, category: 'ALL' });
  };

  return (
    <div className="bg-white rounded-2xl p-5 border border-[#eef0f6] shadow-theme-card">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#f1f5f9]">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#ede9fe] flex items-center justify-center text-[#7c3aed]">
            <Filter className="w-3.5 h-3.5" />
          </div>
          <span className="text-[13.5px] font-bold text-[#111827]">
            Enterprise Filters & Cascading Controls
          </span>
          {isFiltered && (
            <span className="text-[10.5px] font-bold bg-[#7c3aed] text-white px-2.5 py-0.5 rounded-full">
              Active Filters
            </span>
          )}
        </div>

        {isFiltered && (
          <button
            onClick={onReset}
            className="flex items-center gap-1.5 text-xs font-semibold text-rose-500 hover:text-rose-600 bg-rose-50 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset All Filters</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-3">
        {/* Operating Company */}
        <div>
          <label className="block text-[11px] font-bold text-[#64748b] uppercase tracking-wider mb-1">
            Operating Company
          </label>
          <select
            value={filters.company}
            onChange={(e) => handleCompanyChange(e.target.value)}
            className="w-full text-xs font-semibold bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-[#1e293b] focus:outline-none focus:border-[#7c3aed] cursor-pointer"
          >
            <option value="ALL">All Companies</option>
            <option value="GLOBALINCH">GlobalInch</option>
            <option value="VASTU_SHIKHAR">Vastu Shikhar</option>
            <option value="MANGO_TREE">Mango Tree</option>
          </select>
        </div>

        {/* Cascading Category / Funnel */}
        <div>
          <label className="block text-[11px] font-bold text-[#64748b] uppercase tracking-wider mb-1">
            Category / Funnel
          </label>
          <select
            value={filters.category}
            onChange={(e) => onChange({ category: e.target.value })}
            className="w-full text-xs font-semibold bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-[#1e293b] focus:outline-none focus:border-[#7c3aed] cursor-pointer"
          >
            {getCategoryOptions().map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Landing Page Route */}
        <div>
          <label className="block text-[11px] font-bold text-[#64748b] uppercase tracking-wider mb-1">
            Landing Page
          </label>
          <select
            value={filters.landingPage}
            onChange={(e) => onChange({ landingPage: e.target.value })}
            className="w-full text-xs font-semibold bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-[#1e293b] focus:outline-none focus:border-[#7c3aed] cursor-pointer"
          >
            <option value="ALL">All Routes</option>
            {landingPages.map((lp) => (
              <option key={lp} value={lp}>
                /{lp}
              </option>
            ))}
          </select>
        </div>

        {/* Report Language */}
        <div>
          <label className="block text-[11px] font-bold text-[#64748b] uppercase tracking-wider mb-1">
            Report Language
          </label>
          <select
            value={filters.reportLanguage}
            onChange={(e) => onChange({ reportLanguage: e.target.value })}
            className="w-full text-xs font-semibold bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-[#1e293b] focus:outline-none focus:border-[#7c3aed] cursor-pointer"
          >
            <option value="ALL">All Languages</option>
            {reportLanguages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
        </div>

        {/* Lead Status */}
        <div>
          <label className="block text-[11px] font-bold text-[#64748b] uppercase tracking-wider mb-1">
            Lead Status
          </label>
          <select
            value={filters.paymentStatus}
            onChange={(e) => onChange({ paymentStatus: e.target.value })}
            className="w-full text-xs font-semibold bg-[#f8fafc] border border-[#e2e8f0] rounded-xl px-3 py-2 text-[#1e293b] focus:outline-none focus:border-[#7c3aed] cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="CONVERTED">Converted (Paid)</option>
            <option value="NEW">New (Unpaid)</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="LOST">Lost</option>
          </select>
        </div>
      </div>
    </div>
  );
};
