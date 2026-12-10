'use client';

import React from 'react';
import { Loader2, ChevronLeft, ChevronRight } from 'lucide-react';

interface TableLoadingOverlayProps {
  isLoading: boolean;
  hasRows: boolean;
  page?: number;
  totalPages?: number;
  label?: string;
}

/**
 * Centered glassmorphic loading overlay rendered over blurred 10-row tables during DB pagination fetches.
 */
export const TableLoadingOverlay: React.FC<TableLoadingOverlayProps> = ({
  isLoading,
  hasRows,
  page,
  totalPages,
  label = 'Fetching records from database...',
}) => {
  if (!isLoading || !hasRows) return null;

  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-white/40 backdrop-blur-[2px] transition-opacity duration-200"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-white/95 border border-purple-200/90 shadow-lg shadow-purple-500/15">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#7c3aed] to-[#6d28d9] text-white flex items-center justify-center shadow-sm">
          <Loader2 className="w-4 h-4 animate-spin" />
        </div>
        <div className="text-left">
          <p className="text-xs font-bold text-[#0f172a] leading-tight">
            {page && totalPages ? `Loading Page ${page} of ${totalPages}` : 'Reloading Page'}
          </p>
          <p className="text-[11px] font-medium text-[#64748b] mt-0.5">{label}</p>
        </div>
      </div>
    </div>
  );
};

interface ServerPaginationFooterProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  noun: string;
  isLoading?: boolean;
  onPageChange: (nextPage: number) => void;
}

export const ServerPaginationFooter: React.FC<ServerPaginationFooterProps> = ({
  page,
  totalPages,
  total,
  pageSize,
  noun,
  isLoading = false,
  onPageChange,
}) => {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const safePage = Math.min(Math.max(1, page || 1), safeTotalPages);
  const startIdx = total > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const endIdx = Math.min(safePage * pageSize, total);

  return (
    <div className="p-3.5 sm:p-4 border-t border-[#e2e8f0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#0f172a] bg-[#f8fafc]">
      <div className="font-bold tabular-nums">
        Showing {startIdx.toLocaleString('en-IN')} to {endIdx.toLocaleString('en-IN')} of{' '}
        {total.toLocaleString('en-IN')} {noun}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={safePage <= 1 || isLoading}
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#cbd5e1] bg-white text-xs font-bold text-[#0f172a] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 shadow-xs transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>
        <span className="px-3 py-1 bg-white border border-[#cbd5e1] rounded-xl font-semibold text-[#0f172a] shadow-xs tabular-nums">
          {safePage} / {safeTotalPages}
        </span>
        <button
          type="button"
          disabled={safePage >= safeTotalPages || isLoading}
          onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#cbd5e1] bg-white text-xs font-bold text-[#0f172a] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 shadow-xs transition-colors"
        >
          <span>Next</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
