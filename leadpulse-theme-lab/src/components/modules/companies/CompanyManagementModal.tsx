'use client';

import React, { useState, useEffect } from 'react';
import {
  Building2,
  X,
  Plus,
  Edit2,
  Trash2,
  Globe,
  Mail,
  Phone,
  Layers,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  ExternalLink,
  ChevronRight
} from 'lucide-react';
import { apiClient } from '../../../lib/api';

interface CompanyManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCreateCompany: () => void;
  onOpenCreateCategory: (companyId: string, companyName: string) => void;
  onCompanySwitched: (companyCode: string) => void;
  activeCompanyCode: string;
}

export const CompanyManagementModal: React.FC<CompanyManagementModalProps> = ({
  isOpen,
  onClose,
  onOpenCreateCompany,
  onOpenCreateCategory,
  onCompanySwitched,
  activeCompanyCode,
}) => {
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(null);
  const [companyCategories, setCompanyCategories] = useState<any[]>([]);
  const [loadingCats, setLoadingCats] = useState(false);

  // Edit states
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editTaxId, setEditTaxId] = useState('');
  const [editWebsite, setEditWebsite] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadCompanies();
    }
  }, [isOpen]);

  const loadCompanies = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getCompanies();
      if (res.success && res.companies) {
        setCompanies(res.companies);
        const match = res.companies.find((c: any) => c.code === activeCompanyCode) || res.companies[0];
        if (match) {
          setSelectedCompanyId(match.id);
          loadCategories(match.id);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load enterprise companies.');
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async (companyId: string) => {
    setLoadingCats(true);
    try {
      const res = await apiClient.getCategories(companyId);
      if (res.success) {
        setCompanyCategories(res.categories || []);
      }
    } catch {
      setCompanyCategories([]);
    } finally {
      setLoadingCats(false);
    }
  };

  if (!isOpen) return null;

  const selectedCompany = companies.find((c) => c.id === selectedCompanyId);

  const startEdit = () => {
    if (!selectedCompany) return;
    setEditName(selectedCompany.name || '');
    setEditDisplayName(selectedCompany.metadata?.displayName || selectedCompany.name || '');
    setEditTaxId(selectedCompany.taxId || '');
    setEditWebsite(selectedCompany.metadata?.website || '');
    setIsEditing(true);
  };

  const saveEdit = async () => {
    if (!selectedCompanyId) return;
    setSavingEdit(true);
    try {
      const res = await apiClient.updateCompany(selectedCompanyId, {
        name: editName.trim(),
        displayName: editDisplayName.trim() || undefined,
        taxId: editTaxId.trim() || undefined,
        website: editWebsite.trim() || undefined,
      });
      if (res.success) {
        setIsEditing(false);
        await loadCompanies();
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update company.');
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleCompanyStatus = async (comp: any) => {
    const newStatus = comp.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await apiClient.updateCompany(comp.id, { status: newStatus });
      await loadCompanies();
    } catch (err: any) {
      alert(err.message || 'Failed to toggle company status.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-4xl bg-white rounded-3xl border border-[#e2e8f0] shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        {/* Top Header */}
        <div className="px-6 py-5 border-b border-[#e2e8f0] flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-[#7c3aed] flex items-center justify-center border border-purple-200">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#0f172a]">Enterprise Companies &amp; Category Hub</h2>
              <p className="text-xs font-semibold text-[#64748b]">Manage multiple companies, independent categories, and scope access</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                onOpenCreateCompany();
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#7c3aed] to-[#6366f1] shadow-xs hover:shadow-md transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Company</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body: Master / Detail Split */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Left Column: Companies List */}
          <div className="w-full md:w-80 border-r border-[#e2e8f0] p-4 overflow-y-auto space-y-2 bg-[#f8fafc]/50">
            <div className="text-[11px] font-black uppercase tracking-wider text-[#64748b] px-2 mb-2 flex items-center justify-between">
              <span>Operating Companies ({companies.length})</span>
            </div>

            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-[#7c3aed]" />
                <span className="text-xs font-semibold">Loading workspaces...</span>
              </div>
            ) : companies.length === 0 ? (
              <div className="p-6 text-center text-xs font-medium text-slate-400">
                No companies configured yet.
              </div>
            ) : (
              companies.map((c) => {
                const isSelected = c.id === selectedCompanyId;
                const isActiveWorkspace = c.code === activeCompanyCode;

                return (
                  <div
                    key={c.id}
                    onClick={() => {
                      setSelectedCompanyId(c.id);
                      setIsEditing(false);
                      loadCategories(c.id);
                    }}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-[#7c3aed] shadow-md ring-1 ring-purple-100'
                        : 'bg-white/80 border-[#e2e8f0] hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="font-bold text-xs text-[#0f172a] truncate pr-2">
                        {c.metadata?.displayName || c.name}
                      </div>
                      <span
                        className={`text-[9.5px] font-black uppercase px-2 py-0.5 rounded-full border ${
                          c.status === 'ACTIVE'
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            : 'text-rose-700 bg-rose-50 border-rose-200'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>

                    <div className="text-[11px] font-medium text-[#64748b] truncate mt-0.5">
                      {c.name}
                    </div>

                    <div className="flex items-center justify-between text-[10px] font-semibold text-[#64748b] mt-3 pt-2 border-t border-slate-100">
                      <span>Code: <strong className="text-slate-800">{c.code}</strong></span>
                      <span className="text-purple-600 font-bold">{c.categoryCount || 0} Categories</span>
                    </div>

                    {isActiveWorkspace && (
                      <div className="mt-2 text-[10px] font-black text-[#7c3aed] bg-purple-50 px-2 py-0.5 rounded-md flex items-center justify-center gap-1 border border-purple-200">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Current Active Workspace</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Right Column: Company Details & Categories */}
          <div className="flex-1 p-6 overflow-y-auto">
            {selectedCompany ? (
              <div className="space-y-6">
                {/* Company Banner & Switch Actions */}
                <div className="p-5 rounded-3xl bg-gradient-to-r from-purple-50/60 to-indigo-50/60 border border-purple-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-black text-[#0f172a]">
                        {selectedCompany.metadata?.displayName || selectedCompany.name}
                      </h3>
                      <span className="text-[10px] font-mono font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-slate-200">
                        {selectedCompany.code}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                      Legal Name: {selectedCompany.name}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {selectedCompany.code !== activeCompanyCode && (
                      <button
                        onClick={() => {
                          onCompanySwitched(selectedCompany.code);
                          onClose();
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#7c3aed] to-[#6366f1] shadow-xs hover:shadow-md transition-all flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Switch into Workspace</span>
                      </button>
                    )}

                    {!isEditing ? (
                      <button
                        onClick={startEdit}
                        className="p-2 rounded-xl text-slate-600 hover:text-purple-600 bg-white border border-slate-200 hover:border-purple-200 transition-colors"
                        title="Edit Company Details"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        onClick={() => setIsEditing(false)}
                        className="p-2 rounded-xl text-slate-500 hover:text-slate-700 bg-white border border-slate-200"
                        title="Cancel Editing"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Edit Form or Information Card */}
                {isEditing ? (
                  <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
                    <div className="text-xs font-black text-slate-900 border-b pb-2">
                      Edit Operating Company Details
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Company Legal Name</label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold outline-none focus:border-purple-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Display Name</label>
                        <input
                          type="text"
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold outline-none focus:border-purple-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">GSTIN / Tax ID</label>
                        <input
                          type="text"
                          value={editTaxId}
                          onChange={(e) => setEditTaxId(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-mono font-bold outline-none uppercase"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">Website</label>
                        <input
                          type="url"
                          value={editWebsite}
                          onChange={(e) => setEditWebsite(e.target.value)}
                          className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs outline-none"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2 border-t">
                      <button
                        onClick={() => setIsEditing(false)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={saveEdit}
                        disabled={savingEdit}
                        className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50"
                      >
                        {savingEdit ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Currency</div>
                      <div className="font-black text-slate-800 mt-0.5">{selectedCompany.currency || 'INR'}</div>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Tax ID / GSTIN</div>
                      <div className="font-mono font-bold text-slate-800 mt-0.5">{selectedCompany.taxId || 'Not Set'}</div>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Industry</div>
                      <div className="font-bold text-slate-800 mt-0.5 truncate">{selectedCompany.metadata?.industry || 'E-Commerce'}</div>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Business Type</div>
                      <div className="font-bold text-slate-800 mt-0.5 truncate">{selectedCompany.metadata?.businessType || 'Private Limited'}</div>
                    </div>
                  </div>
                )}

                {/* Categories Section under Selected Company */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-purple-600" />
                        <span>Categories &amp; Business Tracks</span>
                      </h4>
                      <p className="text-[11px] font-semibold text-slate-500">Every category operates with independent products, funnels and telemetry</p>
                    </div>

                    <button
                      onClick={() => {
                        onClose();
                        onOpenCreateCategory(selectedCompany.id, selectedCompany.metadata?.displayName || selectedCompany.name);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Category</span>
                    </button>
                  </div>

                  {loadingCats ? (
                    <div className="py-8 flex items-center justify-center text-slate-400 gap-2">
                      <Loader2 className="w-5 h-5 animate-spin text-purple-600" />
                      <span className="text-xs">Loading categories...</span>
                    </div>
                  ) : companyCategories.length === 0 ? (
                    <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 text-xs font-medium text-slate-400">
                      No categories added for this company yet. Click &quot;Add Category&quot; to configure your first business track.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {companyCategories.map((cat) => (
                        <div
                          key={cat.id}
                          className="p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-purple-200 hover:shadow-xs transition-all flex flex-col justify-between"
                        >
                          <div>
                            <div className="flex items-start justify-between">
                              <span className="font-black text-xs text-slate-900">{cat.name}</span>
                              <span className="text-[9.5px] font-mono text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">
                                {cat.code}
                              </span>
                            </div>
                            <p className="text-[11px] font-medium text-slate-500 mt-1 line-clamp-2">
                              {cat.description || 'Operational business track'}
                            </p>
                          </div>

                          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mt-3 pt-2 border-t border-slate-100">
                            <span>Type: <strong className="text-purple-600 font-bold">{cat.metadata?.categoryType || 'General'}</strong></span>
                            <span className="text-emerald-600 uppercase font-black">{cat.status || 'ACTIVE'}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="py-24 text-center text-xs font-semibold text-slate-400">
                Select an operating company on the left to review its details and categories.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
