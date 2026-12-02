'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { themeLabApi } from '../../../lib/api';
import { formatDate } from '../../../utils/formatters';
import { exportToXLSX } from '../../../utils/exportUtils';
import {
  ShieldAlert,
  Search,
  Download,
  RefreshCw,
  Code,
  ShieldCheck,
  Activity,
  Lock,
} from 'lucide-react';

interface AuditEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  performedBy: string;
  ipAddress: string;
  payload: any;
  createdAt: string;
}

export const AuditLogsView: React.FC = () => {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [entityFilter, setEntityFilter] = useState('ALL');
  const [selectedLog, setSelectedLog] = useState<AuditEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await themeLabApi.getAuditLogs();
      setLogs(Array.isArray(res?.data) ? res.data : []);
    } catch {
      setLogs([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const filtered = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return logs.filter((l) => {
      if (entityFilter !== 'ALL' && l.entityType !== entityFilter) return false;
      if (!q) return true;
      return (
        (l.action || '').toLowerCase().includes(q) ||
        (l.entityType || '').toLowerCase().includes(q) ||
        (l.entityId || '').toLowerCase().includes(q) ||
        (l.performedBy || '').toLowerCase().includes(q)
      );
    });
  }, [logs, entityFilter, searchTerm]);

  const entityTypes = Array.from(new Set(logs.map((l) => l.entityType).filter(Boolean)));
  const automationRuns = logs.filter((l) => l.entityType === 'automation_executions').length;
  const sessionEvents = logs.filter((l) => l.entityType === 'sessions').length;

  const handleExport = () => {
    exportToXLSX(
      filtered.map((l) => ({
        'Log ID': l.id,
        Action: l.action,
        Entity: l.entityType,
        'Entity ID': l.entityId,
        'Performed By': l.performedBy,
        'IP Address': l.ipAddress,
        'Timestamp (IST)': l.createdAt ? new Date(l.createdAt).toLocaleString('en-IN') : '',
      })),
      `LeadPulse_Audit_Trail_${new Date().toISOString().slice(0, 10)}`,
    );
  };

  return (
    <div className="space-y-6 min-w-0 w-full">
      {/* Row 1: 3-Card Governance KPI Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl border border-indigo-100/90 border-t-[3px] border-t-[#4f46e5] p-5 shadow-theme-card">
          <div className="flex items-center justify-between text-[13px] font-semibold text-[#334155]">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#4f46e5]" />
              Total Governance Events
            </span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#4338ca] text-[11px] font-semibold">
              Immutable
            </span>
          </div>
          <div className="mt-3 text-[28px] font-bold tabular-nums text-[#3730a3]">{logs.length}</div>
          <div className="mt-2 text-[11.5px] text-[#475569]">PostgreSQL security &amp; ops log</div>
        </div>

        <div className="bg-white rounded-2xl border border-violet-100/90 border-t-[3px] border-t-[#7c3aed] p-5 shadow-theme-card">
          <div className="flex items-center justify-between text-[13px] font-semibold text-[#334155]">
            <span className="inline-flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#7c3aed]" />
              Automation Executions
            </span>
            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] text-[11px] font-semibold">
              Tracked
            </span>
          </div>
          <div className="mt-3 text-[28px] font-bold tabular-nums text-[#6d28d9]">{automationRuns}</div>
          <div className="mt-2 text-[11.5px] text-[#475569]">Recorded workflow &amp; test runs</div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-100/90 border-t-[3px] border-t-[#10b981] p-5 shadow-theme-card">
          <div className="flex items-center justify-between text-[13px] font-semibold text-[#334155]">
            <span className="inline-flex items-center gap-2">
              <Lock className="w-4 h-4 text-emerald-600" />
              Active Auth Sessions
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
              Verified
            </span>
          </div>
          <div className="mt-3 text-[28px] font-bold tabular-nums text-emerald-700">{sessionEvents}</div>
          <div className="mt-2 text-[11.5px] text-[#475569]">Authenticated sign-in trails</div>
        </div>
      </div>

      {/* Controls */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] p-4 shadow-theme-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search action, operator, or entity..."
              className="pl-8 pr-3 py-1.5 w-64 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-medium text-[#0f172a]"
            />
          </div>

          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-semibold text-[#1e1b4b]"
          >
            <option value="ALL">All Event Sources</option>
            {entityTypes.map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-semibold text-[#1e1b4b] hover:bg-slate-100"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#7c3aed]' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1e1b4b] text-white text-xs font-semibold hover:bg-[#312e81]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Audit XLSX</span>
          </button>
        </div>
      </div>

      {/* Audit Table */}
      <div className="w-full min-w-0 bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card overflow-hidden">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Timestamp (IST)</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Source / Entity</th>
                <th className="py-3 px-4">Operator</th>
                <th className="py-3 px-4">IP</th>
                <th className="py-3 px-4 text-right">Payload</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center font-semibold text-[#475569]">
                    Loading live PostgreSQL audit records...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center font-semibold text-[#475569]">
                    No audit records found for your query.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => (
                  <tr key={l.id} className="hover:bg-[#f5f3ff]/35">
                    <td className="py-2.5 px-4 whitespace-nowrap text-[#475569] tabular-nums">
                      {formatDate(l.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] border border-violet-200 text-[10.5px] font-bold">
                        {l.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 max-w-[260px] truncate">
                      <span className="font-semibold text-[#1e1b4b]">{l.entityType}</span>
                      <span className="text-[#475569] ml-1.5 font-mono text-[11px]">{l.entityId}</span>
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap font-semibold text-[#0f172a]">
                      {l.performedBy}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap font-mono text-[#475569]">
                      {l.ipAddress}
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedLog(selectedLog?.id === l.id ? null : l)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f8fafc] border border-slate-200 text-[11px] font-semibold text-[#1e1b4b] hover:border-[#7c3aed]"
                      >
                        <Code className="w-3 h-3 text-[#7c3aed]" />
                        <span>{selectedLog?.id === l.id ? 'Hide JSON' : 'Inspect'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {selectedLog && (
          <div className="p-4 border-t border-slate-200 bg-[#0f172a] text-slate-100 text-xs font-mono overflow-x-auto">
            <div className="flex items-center justify-between mb-2 text-[11px] text-slate-400">
              <span>Audit Payload: {selectedLog.action} · {selectedLog.entityId}</span>
              <button type="button" onClick={() => setSelectedLog(null)} className="text-white hover:underline">
                Close
              </button>
            </div>
            <pre className="whitespace-pre-wrap break-all">
              {JSON.stringify(selectedLog.payload || {}, null, 2)}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
