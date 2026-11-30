'use client';

import React from 'react';
import { X, User, Phone, Mail, MapPin, CreditCard, Tag, Globe, CheckCircle2, AlertCircle } from 'lucide-react';
import { LeadItem } from '../../lib/types';

interface LeadDrawerProps {
  lead: LeadItem | null;
  onClose: () => void;
}

export const LeadDrawer: React.FC<LeadDrawerProps> = ({ lead, onClose }) => {
  if (!lead) return null;

  const isConverted = lead.leadStatus === 'CONVERTED';

  return (
    <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Canvas */}
      <div className="relative w-full max-w-md bg-white h-full shadow-2xl z-10 flex flex-col justify-between overflow-y-auto border-l border-[#eef0f6] animate-in slide-in-from-right duration-200">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-[#eef0f6]">
            <div>
              <div className="text-[11px] font-bold tracking-wider text-[#7c3aed] uppercase">
                Customer 360 • Lead Details
              </div>
              <h2 className="text-[18px] font-extrabold text-[#111827] mt-0.5">
                {lead.customerName}
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-[#64748b] hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Status Badge Strip */}
          <div className="p-6 bg-[#f8fafc] border-b border-[#eef0f6] flex items-center justify-between">
            <div className="flex items-center gap-2">
              {isConverted ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              ) : (
                <AlertCircle className="w-5 h-5 text-amber-500" />
              )}
              <span className="text-sm font-bold text-[#111827]">
                Status: {lead.leadStatus}
              </span>
            </div>
            <span
              className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                isConverted
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-amber-100 text-amber-700'
              }`}
            >
              {isConverted ? `₹${lead.capturedRevenue} Captured` : 'Pending'}
            </span>
          </div>

          {/* Customer Metadata */}
          <div className="p-6 space-y-5">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-3">
                Customer Profile
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2.5 text-[#475569]">
                  <User className="w-4 h-4 text-[#7c3aed]" />
                  <span className="font-semibold text-[#111827]">{lead.customerName}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[#475569]">
                  <Phone className="w-4 h-4 text-[#7c3aed]" />
                  <span>{lead.customerPhone || 'Not provided'}</span>
                </div>
                <div className="flex items-center gap-2.5 text-[#475569]">
                  <Mail className="w-4 h-4 text-[#7c3aed]" />
                  <span>{lead.customerEmail || 'Not provided'}</span>
                </div>
                {lead.entranceDirection && (
                  <div className="flex items-center gap-2.5 text-[#475569]">
                    <MapPin className="w-4 h-4 text-[#7c3aed]" />
                    <span>Entrance: {lead.entranceDirection}</span>
                  </div>
                )}
                {lead.propertyType && (
                  <div className="flex items-center gap-2.5 text-[#475569]">
                    <Tag className="w-4 h-4 text-[#7c3aed]" />
                    <span>Property: {lead.propertyType}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Business & Razorpay Attribution */}
            <div className="border-t border-[#f1f5f9] pt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-3">
                Product & Funnel Attribution
              </h4>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#64748b]">Product:</span>
                  <span className="font-semibold text-[#111827]">{lead.productName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748b]">Landing Page:</span>
                  <span className="font-semibold text-[#111827]">/{lead.landingPageSlug}</span>
                </div>
                {lead.reportLanguage && (
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Report Language:</span>
                    <span className="font-semibold text-[#111827]">{lead.reportLanguage}</span>
                  </div>
                )}
                {lead.uniqueCustomerId && (
                  <div className="flex justify-between">
                    <span className="text-[#64748b]">Unique Customer ID:</span>
                    <span className="font-mono text-[11px] font-bold text-[#7c3aed]">{lead.uniqueCustomerId}</span>
                  </div>
                )}
              </div>
            </div>

            {/* UTM Metadata */}
            <div className="border-t border-[#f1f5f9] pt-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#94a3b8] mb-3">
                UTM Parameters
              </h4>
              <div className="bg-[#f8fafc] rounded-xl p-3 space-y-1.5 text-[11px] font-mono">
                <div><span className="text-[#64748b]">utm_source:</span> <span className="text-[#111827]">{lead.utmSource}</span></div>
                <div><span className="text-[#64748b]">utm_medium:</span> <span className="text-[#111827]">{lead.utmMedium}</span></div>
                <div className="break-all"><span className="text-[#64748b]">utm_campaign:</span> <span className="text-[#111827]">{lead.utmCampaign}</span></div>
                {lead.utmContent && <div className="break-all"><span className="text-[#64748b]">utm_content:</span> <span className="text-[#111827]">{lead.utmContent}</span></div>}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-[#eef0f6] bg-[#f8fafc]">
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-[#7c3aed] text-white text-xs font-bold hover:bg-[#6d28d9] transition-colors"
          >
            Close Drawer
          </button>
        </div>
      </div>
    </div>
  );
};
