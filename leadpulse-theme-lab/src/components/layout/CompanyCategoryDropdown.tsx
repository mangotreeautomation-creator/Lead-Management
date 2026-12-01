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
  Plus,
  Settings2,
  ExternalLink,
  ShoppingBag,
  BookOpen,
  Headphones,
  Briefcase
} from 'lucide-react';
import { apiClient } from '../../lib/api';
import { CreateCompanyModal } from '../modules/companies/CreateCompanyModal';
import { CreateCategoryModal } from '../modules/companies/CreateCategoryModal';
import { CompanyManagementModal } from '../modules/companies/CompanyManagementModal';

interface CompanyCategoryDropdownProps {
  onOpenWorkspaceHub?: () => void;
}

export const CompanyCategoryDropdown: React.FC<CompanyCategoryDropdownProps> = ({ onOpenWorkspaceHub }) => {
  const {
    selectedCompany,
    selectedVertical,
    enterCategoryWorkflow,
    db
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [hoveredCompany, setHoveredCompany] = useState<string>(selectedCompany);
  const containerRef = useRef<HTMLDivElement>(null);

  // Live Companies and Categories from Backend
  const [dbCompanies, setDbCompanies] = useState<any[]>([]);
  const [categoriesMap, setCategoriesMap] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(false);

  // Modals
  const [isCreateCompanyOpen, setIsCreateCompanyOpen] = useState(false);
  const [isCreateCategoryOpen, setIsCreateCategoryOpen] = useState(false);
  const [isManagementOpen, setIsManagementOpen] = useState(false);
  const [targetCompanyForCategory, setTargetCompanyForCategory] = useState<{ id: string; name: string }>({ id: '', name: '' });

  // Load companies from backend
  const loadLiveCompanies = async () => {
    try {
      const res = await apiClient.getCompanies();
      if (res.success && res.companies && res.companies.length > 0) {
        setDbCompanies(res.companies);
        // Load categories for each company
        res.companies.forEach(async (c: any) => {
          try {
            const catRes = await apiClient.getCategories(c.id);
            if (catRes.success) {
              setCategoriesMap((prev) => ({ ...prev, [c.code]: catRes.categories || [] }));
            }
          } catch {
            // ignore
          }
        });
      }
    } catch {
      // Fallback
    }
  };

  useEffect(() => {
    loadLiveCompanies();
  }, []);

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

  // Build unified companies list merging backend records and defaults
  const companiesList = React.useMemo(() => {
    const list: any[] = [];

    // All Companies Combined option
    list.push({
      code: 'ALL',
      id: 'ALL',
      name: 'All Companies Combined',
      sub: 'Unified Cross-Entity Revenue & Telemetry',
      icon: Zap,
      color: 'text-purple-600 bg-purple-50 border-purple-200',
      badge: 'ENTERPRISE UNIFIED',
      leadCount: db.leads.length || 961,
      categories: [
        {
          id: 'ALL',
          title: 'All Active Funnels & Products',
          desc: 'Combined telemetry across all operating companies',
          icon: Zap,
          leadCount: db.leads.length || 961
        }
      ]
    });

    if (dbCompanies.length > 0) {
      dbCompanies.forEach((c) => {
        const cats = categoriesMap[c.code] || [];
        const leadCountForCompany = db.leads.filter((l) => l.company === c.code).length;

        list.push({
          code: c.code,
          id: c.id,
          name: c.metadata?.displayName || c.name,
          sub: c.name,
          icon: Building2,
          color: c.code === 'GLOBALINCH' ? 'text-blue-600 bg-blue-50 border-blue-200' : 'text-purple-600 bg-purple-50 border-purple-200',
          badge: c.status || 'ACTIVE',
          leadCount: leadCountForCompany,
          categories: [
            {
              id: 'ALL',
              title: `All ${c.metadata?.displayName || c.name} Data`,
              desc: `Full telemetry and payments under ${c.name}`,
              icon: Globe,
              leadCount: leadCountForCompany,
            },
            ...cats.map((cat: any) => ({
              id: cat.code,
              title: cat.name,
              desc: cat.description || `Category: ${cat.name}`,
              icon: getCategoryIcon(cat.metadata?.categoryType || cat.name),
              leadCount: db.leads.filter((l) => l.company === c.code && (l.businessUnit === cat.code || l.businessUnit?.toLowerCase() === cat.code.toLowerCase())).length,
            })),
          ],
        });
      });
    } else {
      // Offline fallback
      list.push(
        {
          code: 'GLOBALINCH',
          id: '5f1f3923-3385-405d-9c86-96f390a7e6f2',
          name: 'GlobalInch',
          sub: 'Digital Floorplans & VastuWheel',
          icon: Globe,
          color: 'text-blue-600 bg-blue-50 border-blue-200',
          badge: 'PRODUCTION LIVE',
          leadCount: 961,
          categories: [
            {
              id: 'ALL',
              title: 'All GlobalInch Data',
              desc: 'Automated digital reports & AI telephony',
              icon: Globe,
              leadCount: 961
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
          id: '110f384d-c78c-4511-948d-89717ee11c68',
          name: 'Vastu Shikhar',
          sub: 'Architectural Consultations',
          icon: Building2,
          color: 'text-amber-600 bg-amber-50 border-amber-200',
          badge: 'ACTIVE ENTITY',
          leadCount: 0,
          categories: [
            {
              id: 'ALL',
              title: 'All Vastu Shikhar Data',
              desc: 'Architectural audits, high-ticket consulting & site visits',
              icon: Building2,
              leadCount: 0
            },
            {
              id: 'CONSULTANCY',
              title: 'High-Ticket Vastu Audit',
              desc: 'Personalized architectural consultation',
              icon: Sparkles,
              leadCount: 0
            }
          ]
        },
        {
          code: 'MANGO_TREE',
          id: 'a02e239a-fd97-4c39-8c11-a54f2324f0ee',
          name: 'Mango Tree',
          sub: 'Live Masterclasses & EdTech',
          icon: Gem,
          color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
          badge: 'ACTIVE ENTITY',
          leadCount: 0,
          categories: [
            {
              id: 'ALL',
              title: 'All Mango Tree Data',
              desc: 'Live Zoom sessions, recordings & student communities',
              icon: Gem,
              leadCount: 0
            },
            {
              id: 'VASTU_WEBINAR',
              title: 'Vastu Mastery Webinar',
              desc: '3-Day Live Workshop funnel',
              icon: Zap,
              leadCount: 0
            }
          ]
        }
      );
    }

    return list;
  }, [dbCompanies, categoriesMap, db.leads]);

  function getCategoryIcon(type: string) {
    const lower = (type || '').toLowerCase();
    if (lower.includes('vastu') || lower.includes('space')) return Compass;
    if (lower.includes('astrology') || lower.includes('horo')) return Sparkles;
    if (lower.includes('palm')) return Hand;
    if (lower.includes('course') || lower.includes('webinar')) return BookOpen;
    if (lower.includes('consult')) return Headphones;
    if (lower.includes('product') || lower.includes('shop')) return ShoppingBag;
    return Layers;
  }

  const currentCompanyObj = companiesList.find(c => c.code === selectedCompany) || companiesList[0];
  const currentHoveredObj = companiesList.find(c => c.code === hoveredCompany) || currentCompanyObj;

  const currentCategoryObj = currentCompanyObj?.categories.find(
    (cat: any) => cat.id === selectedVertical
  ) || currentCompanyObj?.categories[0];

  const handleSelectCategory = (companyCode: CompanyCode, categoryId: 'ALL' | BusinessUnitCode) => {
    enterCategoryWorkflow(companyCode, categoryId);
    setIsOpen(false);
  };

  const handleOpenAddCategory = (company: any) => {
    setTargetCompanyForCategory({
      id: company.id || '',
      name: company.name || company.code,
    });
    setIsCreateCategoryOpen(true);
    setIsOpen(false);
  };

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      {/* Trigger Capsule Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-2xl border border-[#e2e8f0] bg-white px-3.5 py-2 shadow-xs transition-all hover:border-purple-300 hover:shadow-sm focus:outline-none"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="flex h-5 w-5 items-center justify-center rounded-lg bg-purple-50 text-[#7c3aed] shrink-0 border border-purple-200">
            <Building2 className="w-3 h-3" />
          </div>
          <span className="text-xs font-bold text-[#0f172a] truncate max-w-[130px]">
            {currentCompanyObj.name}
          </span>
        </div>

        <span className="text-[#cbd5e1] font-light">/</span>

        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-[#64748b] truncate max-w-[120px]">
            {currentCategoryObj ? currentCategoryObj.title : 'All Funnels'}
          </span>
        </div>

        <ChevronDown
          className={`h-3.5 w-3.5 text-[#94a3b8] transition-transform duration-200 shrink-0 ml-0.5 ${isOpen ? 'rotate-180 text-[#7c3aed]' : ''
            }`}
        />
      </button>

      {/* Cascading Double-Pane Dropdown Menu */}
      {isOpen && (
        <div className="absolute left-0 top-full z-50 mt-2.5 w-[660px] rounded-3xl border border-[#e2e8f0] bg-white shadow-2xl animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
          {/* Header Bar with Management Link */}
          <div className="px-4 py-2.5 bg-slate-50/80 border-b border-[#e2e8f0] flex items-center justify-between text-xs">
            <span className="text-[11px] font-black uppercase tracking-wider text-[#64748b]">
              Switch Operating Entity &amp; Vertical
            </span>
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  setIsOpen(false);
                  setIsManagementOpen(true);
                }}
                className="text-[11px] font-bold text-[#7c3aed] hover:underline flex items-center gap-1"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Manage All Companies</span>
              </button>
            </div>
          </div>

          <div className="flex divide-x divide-[#f1f5f9]">
            {/* Column 1: Operating Companies */}
            <div className="w-[300px] p-3 bg-[#f8fafc]/50 flex flex-col justify-between">
              <div>
                <span className="block px-2 pb-2 text-[10px] font-bold uppercase tracking-wider text-[#94a3b8]">
                  Select Company ({companiesList.length})
                </span>

                <div className="space-y-1 max-h-[300px] overflow-y-auto">
                  {companiesList.map((comp) => {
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
                        className={`flex items-center justify-between rounded-xl px-2.5 py-2 cursor-pointer transition-all ${isHovered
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

              {/* Add Another Company Button */}
              <div className="pt-3 mt-2 border-t border-[#e2e8f0]">
                <button
                  onClick={() => {
                    setIsOpen(false);
                    if (onOpenWorkspaceHub) {
                      onOpenWorkspaceHub();
                    } else {
                      setIsCreateCompanyOpen(true);
                    }
                  }}
                  className="w-full py-2 px-3 rounded-xl border border-dashed border-purple-300 text-[#7c3aed] hover:bg-purple-50 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Another Company / Open Hub</span>
                </button>
              </div>
            </div>

            {/* Column 2: Categories of Hovered Company */}
            <div className="flex-1 p-3 bg-white flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between px-2 pb-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#94a3b8] truncate">
                    {currentHoveredObj.name} • Available Funnels
                  </span>
                  {currentHoveredObj.code !== 'ALL' && (
                    <button
                      onClick={() => handleOpenAddCategory(currentHoveredObj)}
                      className="text-[10.5px] font-bold text-[#7c3aed] hover:underline flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Category</span>
                    </button>
                  )}
                </div>

                <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
                  {currentHoveredObj.categories.map((cat: any) => {
                    const CatIcon = cat.icon || Layers;
                    const isCatSelected = selectedCompany === currentHoveredObj.code && selectedVertical === cat.id;

                    return (
                      <div
                        key={cat.id}
                        onClick={() => handleSelectCategory(currentHoveredObj.code as any, cat.id)}
                        className={`flex items-start gap-2.5 rounded-xl p-2.5 cursor-pointer transition-all border ${isCatSelected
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

              {/* Category Footer Action */}
              {currentHoveredObj.code !== 'ALL' && (
                <div className="pt-2 mt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-[#64748b]">
                  <span>{currentHoveredObj.categories.length} Business Tracks</span>
                  <button
                    onClick={() => handleOpenAddCategory(currentHoveredObj)}
                    className="text-[#7c3aed] font-bold hover:underline"
                  >
                    + New Category
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Company Creation Modal */}
      <CreateCompanyModal
        isOpen={isCreateCompanyOpen}
        onClose={() => setIsCreateCompanyOpen(false)}
        onCompanyCreated={async (newComp) => {
          await loadLiveCompanies();
          enterCategoryWorkflow(newComp.code, 'ALL');
        }}
      />

      {/* Category Creation Modal */}
      <CreateCategoryModal
        isOpen={isCreateCategoryOpen}
        onClose={() => setIsCreateCategoryOpen(false)}
        companyId={targetCompanyForCategory.id}
        companyName={targetCompanyForCategory.name}
        onCategoryCreated={async () => {
          await loadLiveCompanies();
        }}
      />

      {/* Company Management Master Modal */}
      <CompanyManagementModal
        isOpen={isManagementOpen}
        onClose={() => setIsManagementOpen(false)}
        onOpenCreateCompany={() => setIsCreateCompanyOpen(true)}
        onOpenCreateCategory={(cId, cName) => {
          setTargetCompanyForCategory({ id: cId, name: cName });
          setIsCreateCategoryOpen(true);
        }}
        onCompanySwitched={(compCode) => {
          enterCategoryWorkflow(compCode as any, 'ALL');
        }}
        activeCompanyCode={selectedCompany}
      />
    </div>
  );
};
