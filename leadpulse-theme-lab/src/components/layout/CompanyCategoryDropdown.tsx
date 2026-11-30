'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { CompanyCode, BusinessUnitCode } from '../../data/types';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Globe,
  Sparkles,
  Compass,
  Hand,
  Gem,
  Layers,
  Check,
  Zap,
} from 'lucide-react';

export const CompanyCategoryDropdown: React.FC = () => {
  const {
    selectedCompany,
    selectedVertical,
    enterCategoryWorkflow,
    db
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [hoveredCompany, setHoveredCompany] = useState<CompanyCode>(selectedCompany);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setHoveredCompany(selectedCompany);
    }
  }, [isOpen, selectedCompany]);

  const companiesList: Array<{
    code: CompanyCode;
    name: string;
    sub: string;
    icon: any;
    color: string;
    badge: string;
    leadCount: number;
    categories: Array<{
      id: 'ALL' | BusinessUnitCode;
      title: string;
      desc: string;
      icon: any;
      leadCount: number;
    }>;
  }> = [
    {
      code: 'GLOBALINCH',
      name: 'GlobalInch',
      sub: 'Digital Floorplans & VastuWheel',
      icon: Globe,
      color: 'text-blue-600 bg-blue-50 border-blue-200',
      badge: 'PRODUCTION LIVE',
      leadCount: db.leads.filter(l => l.company === 'GLOBALINCH').length || 961,
      categories: [
        {
          id: 'ALL',
          title: 'All GlobalInch Data',
          desc: 'Automated digital reports & AI telephony',
          icon: Globe,
          leadCount: db.leads.filter(l => l.company === 'GLOBALINCH').length || 961
        },
        {
          id: 'VASTU_REPORT',
          title: 'Vastu Wheel Automated Report',
          desc: 'Instant 16-zone digital energy audit PDF via Razorpay fb4',
          icon: Compass,
          leadCount: 961
        },
        {
          id: 'PALMISTRY',
          title: 'Palmistry Reports',
          desc: 'Instant palm line analysis & landmark proofs',
          icon: Hand,
          leadCount: 0
        }
      ]
    },
    {
      code: 'VASTU_SHIKHAR',
      name: 'Vastu Shikhar',
      sub: 'Astrology & Private Architecture',
      icon: Building2,
      color: 'text-amber-600 bg-amber-50 border-amber-200',
      badge: 'CONSULTANCY',
      leadCount: db.leads.filter(l => l.company === 'VASTU_SHIKHAR').length || 0,
      categories: [
        {
          id: 'ALL',
          title: 'All Vastu Shikhar Data',
          desc: 'Astrology, Vastu Architecture & Consultations',
          icon: Building2,
          leadCount: 0
        },
        {
          id: 'ASTROLOGY',
          title: 'Astrology Consultations',
          desc: 'Janam Kundali & Planetary Transit Analysis',
          icon: Sparkles,
          leadCount: 0
        },
        {
          id: 'CONSULTANCY',
          title: 'Private Bespoke Consultations',
          desc: 'Architectural blueprints & site consultations',
          icon: Building2,
          leadCount: 0
        }
      ]
    },
    {
      code: 'MANGO_TREE',
      name: 'Mango Tree Technology',
      sub: 'Spiritual Life Guidance & Yantras',
      icon: Gem,
      color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
      badge: 'ASTROSHI',
      leadCount: db.leads.filter(l => l.company === 'MANGO_TREE').length || 0,
      categories: [
        {
          id: 'ALL',
          title: 'All Mango Tree Data',
          desc: 'Spiritual Life Guidance & Sacred Remedies',
          icon: Gem,
          leadCount: 0
        },
        {
          id: 'ASTROSHI',
          title: 'Astroshi Spiritual Guidance',
          desc: 'Spiritual counseling & remedies',
          icon: Gem,
          leadCount: 0
        }
      ]
    },
    {
      code: 'ALL',
      name: 'All Companies Combined',
      sub: 'Unified Master Hub (Consolidated)',
      icon: Layers,
      color: 'text-purple-600 bg-purple-50 border-purple-200',
      badge: 'MASTER HUB',
      leadCount: db.leads.length || 961,
      categories: [
        {
          id: 'ALL',
          title: 'All Consolidated Telemetry',
          desc: 'All 3 operating companies, 6 operational categories',
          icon: Layers,
          leadCount: db.leads.length || 961
        }
      ]
    }
  ];

  const activeCompanyObj = companiesList.find(c => c.code === selectedCompany) || companiesList[0];
  const companyName = activeCompanyObj.name;
  const catName =
    selectedVertical === 'ALL'
      ? 'All Categories'
      : selectedVertical === 'VASTU_REPORT'
      ? 'Vastu Wheel Report'
      : selectedVertical === 'PALMISTRY'
      ? 'Palmistry'
      : selectedVertical.toString().replace(/_/g, ' ');

  const currentHoveredObj = companiesList.find(c => c.code === hoveredCompany) || activeCompanyObj;

  const handleSelectCategory = (companyCode: CompanyCode, catId: 'ALL' | BusinessUnitCode) => {
    enterCategoryWorkflow(companyCode, catId);
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block text-left select-none" ref={containerRef}>
      {/* CASCADING TRIGGER BUTTON */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2.5 rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0f172a] hover:border-purple-400 hover:bg-slate-50 transition-all shadow-xs ${
          isOpen ? 'ring-2 ring-purple-200 border-purple-400' : ''
        }`}
      >
        <Building2 className="w-3.5 h-3.5 text-[#7c3aed] shrink-0" />
        <span className="font-extrabold text-[#111827]">{companyName}</span>
        <span className="text-[#94a3b8] font-normal">›</span>
        <span className="text-[#7c3aed] font-medium truncate max-w-[130px]">{catName}</span>
        <ChevronDown
          className={`w-3 h-3 text-[#64748b] transition-transform duration-200 ml-0.5 ${
            isOpen ? 'rotate-180 text-[#7c3aed]' : ''
          }`}
        />
      </button>

      {/* MULTI-LEVEL CASCADING DROPDOWN POPOVER */}
      {isOpen && (
        <div
          className="absolute left-0 top-full mt-2 z-50 rounded-2xl border border-[#eef0f6] bg-white shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 overflow-hidden text-[#1e293b]"
          style={{ width: '640px' }}
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between px-4 py-2.5 bg-[#f8fafc] border-b border-[#eef0f6]">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#7c3aed]" />
              Operating Company & Funnel Selector
            </span>
            <span className="text-[10.5px] font-semibold text-[#7c3aed] bg-purple-50 px-2 py-0.5 rounded-full">
              Enterprise Multi-Tenant
            </span>
          </div>

          {/* 2-Column Flyout */}
          <div className="flex divide-x divide-[#eef0f6] min-h-[300px]">
            {/* Column 1: Companies List */}
            <div className="w-[260px] shrink-0 p-2.5 bg-[#f8fafc] flex flex-col justify-between">
              <div>
                <span className="block px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                  Select Operating Entity
                </span>
                <div className="space-y-1">
                  {companiesList.map(comp => {
                    const isHovered = hoveredCompany === comp.code;
                    const isSelected = selectedCompany === comp.code;
                    const Icon = comp.icon;

                    return (
                      <div
                        key={comp.code}
                        onMouseEnter={() => setHoveredCompany(comp.code)}
                        onClick={() => {
                          setHoveredCompany(comp.code);
                          if (comp.code === 'ALL') {
                            handleSelectCategory('ALL', 'ALL');
                          }
                        }}
                        className={`flex items-center justify-between rounded-xl px-2.5 py-2 cursor-pointer transition-all ${
                          isHovered
                            ? 'bg-[#ede9fe] text-[#7c3aed] font-bold shadow-xs'
                            : 'text-[#475569] hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`flex h-7 w-7 items-center justify-center rounded-lg border shrink-0 ${comp.color}`}>
                            <Icon className="w-3.5 h-3.5" />
                          </div>
                          <div className="truncate">
                            <div className="text-xs font-bold leading-tight">{comp.name}</div>
                            <div className="text-[10px] text-[#94a3b8] truncate">{comp.sub}</div>
                          </div>
                        </div>

                        {isSelected ? (
                          <Check className="w-3.5 h-3.5 text-[#7c3aed] shrink-0" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="px-2 pt-3 border-t border-[#eef0f6] text-[10.5px] text-[#94a3b8]">
                PostgreSQL Multi-Entity Schema v2.8
              </div>
            </div>

            {/* Column 2: Categories of Hovered Company */}
            <div className="flex-1 p-3 bg-white">
              <span className="block px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                {currentHoveredObj.name} • Available Funnels
              </span>

              <div className="space-y-1.5 max-h-[290px] overflow-y-auto">
                {currentHoveredObj.categories.map(cat => {
                  const CatIcon = cat.icon;
                  const isCatSelected = selectedCompany === currentHoveredObj.code && selectedVertical === cat.id;

                  return (
                    <div
                      key={cat.id}
                      onClick={() => handleSelectCategory(currentHoveredObj.code, cat.id)}
                      className={`flex items-start gap-2.5 rounded-xl p-2.5 cursor-pointer transition-all border ${
                        isCatSelected
                          ? 'border-[#7c3aed] bg-purple-50/60 shadow-xs'
                          : 'border-transparent hover:border-[#e2e8f0] hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ede9fe] text-[#7c3aed] shrink-0 mt-0.5">
                        <CatIcon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#111827]">{cat.title}</span>
                          {cat.leadCount > 0 && (
                            <span className="text-[10px] font-bold bg-[#ede9fe] text-[#7c3aed] px-2 py-0.5 rounded-full">
                              {cat.leadCount} Leads
                            </span>
                          )}
                        </div>
                        <p className="text-[10.5px] text-[#64748b] mt-0.5 leading-snug line-clamp-2">
                          {cat.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
