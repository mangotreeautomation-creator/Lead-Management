'use client';

import React, { useState } from 'react';
import {
  Building2,
  X,
  Globe,
  Mail,
  Phone,
  MapPin,
  Clock,
  Coins,
  Briefcase,
  FileText,
  Loader2,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { apiClient } from '../../../lib/api';

interface CreateCompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompanyCreated: (newCompany: any) => void;
}

export const CreateCompanyModal: React.FC<CreateCompanyModalProps> = ({
  isOpen,
  onClose,
  onCompanyCreated,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [website, setWebsite] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [country, setCountry] = useState('India');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [currency, setCurrency] = useState('INR');
  const [industry, setIndustry] = useState('E-Commerce & Digital Products');
  const [businessType, setBusinessType] = useState('Private Limited');
  const [taxId, setTaxId] = useState('');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Company legal name is required.');
      return;
    }

    setLoading(true);

    try {
      const res = await apiClient.createCompany({
        name: name.trim(),
        displayName: displayName.trim() || undefined,
        website: website.trim() || undefined,
        businessEmail: businessEmail.trim() || undefined,
        contactNumber: contactNumber.trim() || undefined,
        country,
        state: state.trim() || undefined,
        city: city.trim() || undefined,
        timezone,
        currency,
        industry,
        businessType,
        taxId: taxId.trim() || undefined,
        description: description.trim() || undefined,
      });

      if (res.success && res.company) {
        onCompanyCreated(res.company);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create company. Please check input parameters.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-2xl bg-white rounded-3xl border border-[#e2e8f0] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#e2e8f0] flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-purple-100 text-[#7c3aed] flex items-center justify-center border border-purple-200">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-[#0f172a]">Add Operating Company</h2>
              <p className="text-xs font-semibold text-[#64748b]">Configure a new independent enterprise under your account</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Company Legal Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!displayName) setDisplayName(e.target.value);
                }}
                placeholder="e.g. ABC Digital Solutions Pvt Ltd"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] focus:ring-2 focus:ring-purple-100 text-xs font-semibold text-[#0f172a] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Display Name (Brand Name)</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. ABC Digital"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] focus:ring-2 focus:ring-purple-100 text-xs font-semibold text-[#0f172a] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Website (Optional)</label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-semibold text-[#0f172a] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Business Email</label>
              <input
                type="email"
                value={businessEmail}
                onChange={(e) => setBusinessEmail(e.target.value)}
                placeholder="contact@company.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-semibold text-[#0f172a] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Contact Phone</label>
              <input
                type="tel"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="+91 9876543210"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-semibold text-[#0f172a] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Industry</label>
              <select
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-semibold text-[#0f172a] outline-none bg-white"
              >
                <option value="E-Commerce & Digital Products">E-Commerce &amp; Digital Products</option>
                <option value="Astrology & Spiritual Advisory">Astrology &amp; Spiritual Advisory</option>
                <option value="Vastu & Architecture Consulting">Vastu &amp; Architecture Consulting</option>
                <option value="EdTech & Online Courses">EdTech &amp; Online Courses</option>
                <option value="SaaS & Software Services">SaaS &amp; Software Services</option>
                <option value="Professional Services & Agency">Professional Services &amp; Agency</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Business Type</label>
              <select
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-semibold text-[#0f172a] outline-none bg-white"
              >
                <option value="Private Limited">Private Limited (Pvt Ltd)</option>
                <option value="LLP">Limited Liability Partnership (LLP)</option>
                <option value="Sole Proprietorship">Sole Proprietorship</option>
                <option value="Partnership">Partnership Firm</option>
                <option value="Public Limited">Public Limited</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">GSTIN / Tax ID</label>
              <input
                type="text"
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="e.g. 27AABCS1234D1Z2"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-mono font-bold text-[#0f172a] outline-none uppercase"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Country</label>
              <input
                type="text"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] text-xs font-semibold text-[#0f172a] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] text-xs font-bold text-[#0f172a] outline-none bg-white"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="AED">AED (د.إ)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#334155] mb-1">Timezone</label>
              <select
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] text-xs font-semibold text-[#0f172a] outline-none bg-white"
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST +5:30)</option>
                <option value="UTC">UTC (GMT +0:00)</option>
                <option value="America/New_York">America/New_York (EST)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST +4:00)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT +8:00)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#334155] mb-1">Company Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of the operating company..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#cbd5e1] focus:border-[#7c3aed] text-xs font-medium text-[#0f172a] outline-none resize-none"
            />
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-[#e2e8f0] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#64748b] hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#7c3aed] to-[#6366f1] hover:from-[#6d28d9] hover:to-[#4f46e5] shadow-md shadow-purple-500/20 flex items-center gap-2 transition-all disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <span>Save Company</span>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
