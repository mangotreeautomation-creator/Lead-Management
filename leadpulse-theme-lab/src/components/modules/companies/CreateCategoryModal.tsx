'use client';

import React, { useState } from 'react';
import {
  Layers,
  X,
  Compass,
  Hand,
  Sparkles,
  ShoppingBag,
  BookOpen,
  Headphones,
  Briefcase,
  Folder,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { apiClient } from '../../../lib/api';

interface CreateCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  companyId: string;
  companyName: string;
  onCategoryCreated: (newCategory: any) => void;
}

const CATEGORY_TYPES = [
  { type: 'Vastu', label: 'Vastu Shastra & Space Energy', icon: Compass },
  { type: 'Astrology', label: 'Vedic Astrology & Horoscopes', icon: Sparkles },
  { type: 'Palmistry', label: 'Palmistry Analysis & Hand Prints', icon: Hand },
  { type: 'E-commerce', label: 'E-commerce & Physical Products', icon: ShoppingBag },
  { type: 'Digital Products', label: 'Digital Products & Reports', icon: FileTextIcon },
  { type: 'Courses', label: 'Courses, Masterclasses & Webinars', icon: BookOpen },
  { type: 'Consultancy', label: '1-on-1 Consultation & Advisory', icon: Headphones },
  { type: 'Services', label: 'Professional Services', icon: Briefcase },
  { type: 'Other', label: 'Custom Operations Track', icon: Folder },
];

function FileTextIcon(props: any) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}

export const CreateCategoryModal: React.FC<CreateCategoryModalProps> = ({
  isOpen,
  onClose,
  companyId,
  companyName,
  onCategoryCreated,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryType, setCategoryType] = useState('Digital Products');
  const [defaultCurrency, setDefaultCurrency] = useState('INR');
  const [status, setStatus] = useState('ACTIVE');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Category name is required.');
      return;
    }

    if (!companyId) {
      setError('A valid operating company must be selected.');
      return;
    }

    setLoading(true);

    try {
      const res = await apiClient.createCategory(companyId, {
        name: name.trim(),
        description: description.trim() || undefined,
        categoryType,
        defaultCurrency,
        status,
        icon: categoryType.toLowerCase(),
      });

      if (res.success && res.category) {
        onCategoryCreated(res.category);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create category.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-white rounded-3xl border border-[#e2e8f0] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#e2e8f0] flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-100 text-[#6366f1] flex items-center justify-center border border-indigo-200">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#0f172a]">Create Business Category</h2>
              <p className="text-xs font-semibold text-[#64748b]">Under: <span className="text-[#7c3aed] font-bold">{companyName}</span></p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">Category Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Vastu Wheel 16-Zone Energy Reports"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] focus:ring-2 focus:ring-purple-100 text-xs font-semibold text-[#0f172a] outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">Category Type / Vertical</label>
            <select
              value={categoryType}
              onChange={(e) => setCategoryType(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-semibold text-[#0f172a] outline-none bg-white"
            >
              {CATEGORY_TYPES.map((ct) => (
                <option key={ct.type} value={ct.type}>
                  {ct.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">Description (Optional)</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description of products and funnels under this category..."
              className="w-full px-3.5 py-2 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-medium text-[#0f172a] outline-none resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Default Currency</label>
              <select
                value={defaultCurrency}
                onChange={(e) => setDefaultCurrency(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#cbd5e1] text-xs font-bold text-[#0f172a] outline-none bg-white"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="AED">AED (د.إ)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#cbd5e1] text-xs font-bold text-[#0f172a] outline-none bg-white"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="INACTIVE">INACTIVE</option>
              </select>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-[#e2e8f0] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-[#64748b] hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#7c3aed] to-[#6366f1] hover:from-[#6d28d9] hover:to-[#4f46e5] shadow-md shadow-purple-500/20 flex items-center gap-2 transition-all disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Create Category</span>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
