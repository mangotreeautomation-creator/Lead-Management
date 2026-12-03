'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../../../context/AppContext';
import { themeLabApi } from '../../../lib/api';
import { Modal } from '../../ui/Modal';
import { formatDate } from '../../../utils/formatters';
import {
  Users,
  ShieldCheck,
  UserPlus,
  CheckCircle2,
  XCircle,
  Shield,
  RefreshCw,
  Search,
  Trash2,
  KeyRound,
  Lock,
} from 'lucide-react';

interface UserScopeItem {
  companyId?: string | null;
  companyCode?: string | null;
  companyName?: string | null;
  categoryId?: string | null;
  categoryCode?: string | null;
  uiCategoryCode?: string | null;
  categoryName?: string | null;
  accessLevel?: string;
}

interface TeamUser {
  id: string;
  fullName: string;
  email: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roleCode: string;
  roleName: string;
  isProtectedOwner?: boolean;
  scopes?: UserScopeItem[];
}

const SCOPE_TREE: Array<{
  companyCode: string;
  companyName: string;
  categories: Array<{ uiCode: string; label: string }>;
}> = [
  {
    companyCode: 'GLOBALINCH',
    companyName: 'GlobalInch',
    categories: [
      { uiCode: 'VASTU_REPORT', label: 'Vastu Wheel Report' },
      { uiCode: 'PALMISTRY', label: 'Palmistry' },
    ],
  },
  {
    companyCode: 'VASTU_SHIKHAR',
    companyName: 'Vastu Shikhar',
    categories: [
      { uiCode: 'ASTROLOGY', label: 'Astrology' },
      { uiCode: 'VASTU', label: 'Vastu' },
      { uiCode: 'CONSULTANCY', label: 'Consultancy' },
    ],
  },
  {
    companyCode: 'MANGO_TREE',
    companyName: 'Mango Tree Technology',
    categories: [
      { uiCode: 'ASTROSHI', label: 'Astroshi' },
    ],
  },
];

function scopesToMap(scopes?: UserScopeItem[]): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const s of scopes || []) {
    const comp = String(s.companyCode || '').toUpperCase();
    if (!comp) continue;
    const cat = String(s.uiCategoryCode || s.categoryCode || '').toUpperCase();
    if (!cat) {
      const def = SCOPE_TREE.find((c) => c.companyCode === comp);
      map[comp] = def ? def.categories.map((x) => x.uiCode) : [];
    } else {
      map[comp] = Array.from(new Set([...(map[comp] || []), cat]));
    }
  }
  return map;
}

function mapToScopesPayload(map: Record<string, string[]>): Array<{ companyCode: string; categoryCodes: string[] }> {
  return Object.entries(map)
    .filter(([, cats]) => Array.isArray(cats) && cats.length > 0)
    .map(([companyCode, categoryCodes]) => ({ companyCode, categoryCodes }));
}

const ScopeCheckboxTree: React.FC<{
  value: Record<string, string[]>;
  onChange: (next: Record<string, string[]>) => void;
}> = ({ value, onChange }) => {
  const toggleCompany = (compCode: string, allCats: string[]) => {
    const current = value[compCode] || [];
    const next = { ...value };
    if (current.length > 0) {
      delete next[compCode];
    } else {
      next[compCode] = [...allCats];
    }
    onChange(next);
  };

  const toggleCategory = (compCode: string, uiCode: string) => {
    const current = value[compCode] || [];
    const exists = current.includes(uiCode);
    const updated = exists ? current.filter((c) => c !== uiCode) : [...current, uiCode];
    const next = { ...value };
    if (updated.length === 0) {
      delete next[compCode];
    } else {
      next[compCode] = updated;
    }
    onChange(next);
  };

  return (
    <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
      {SCOPE_TREE.map((comp) => {
        const selectedCats = value[comp.companyCode] || [];
        const allCatCodes = comp.categories.map((c) => c.uiCode);
        const isCompChecked = selectedCats.length > 0;
        const isPartial = selectedCats.length > 0 && selectedCats.length < allCatCodes.length;

        return (
          <div
            key={comp.companyCode}
            className={`rounded-xl border p-3 transition-colors ${
              isCompChecked ? 'border-violet-300 bg-violet-50/40' : 'border-slate-200 bg-[#f8fafc]'
            }`}
          >
            <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
              <span className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={isCompChecked}
                  ref={(el) => {
                    if (el) el.indeterminate = isPartial;
                  }}
                  onChange={() => toggleCompany(comp.companyCode, allCatCodes)}
                  className="h-4 w-4 rounded border-slate-300 text-[#6d28d9] focus:ring-[#6d28d9]"
                />
                <span className="text-xs font-bold text-[#1e1b4b]">{comp.companyName}</span>
              </span>
              <span className="text-[10px] font-bold text-[#6d28d9]">
                {selectedCats.length}/{allCatCodes.length} Categories
              </span>
            </label>

            <div className="mt-2.5 pl-6 flex flex-wrap gap-2">
              {comp.categories.map((cat) => {
                const isCatChecked = selectedCats.includes(cat.uiCode);
                return (
                  <label
                    key={cat.uiCode}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer select-none transition-all ${
                      isCatChecked
                        ? 'border-[#6d28d9] bg-white text-[#5b21b6] shadow-2xs'
                        : 'border-slate-200 bg-white/70 text-[#475569] hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isCatChecked}
                      onChange={() => toggleCategory(comp.companyCode, cat.uiCode)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-[#6d28d9] focus:ring-[#6d28d9]"
                    />
                    <span>{cat.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface RbacRole {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  memberCount: number;
}

const ROLE_STYLES: Record<
  string,
  { border: string; badge: string; iconBg: string; scope: string; capabilities: string[] }
> = {
  SUPER_ADMIN: {
    border: 'border-violet-200 border-t-[3px] border-t-[#7c3aed]',
    badge: 'bg-violet-50 text-[#6d28d9] border-violet-200',
    iconBg: 'bg-violet-50 text-[#7c3aed]',
    scope: 'Full Read, Write & Billing Control',
    capabilities: ['All Dashboards', 'Meta API & Spend', 'Razorpay Settlements', 'Team RBAC', 'API Keys'],
  },
  ADMIN: {
    border: 'border-indigo-200 border-t-[3px] border-t-[#4f46e5]',
    badge: 'bg-indigo-50 text-[#4338ca] border-indigo-200',
    iconBg: 'bg-indigo-50 text-[#4f46e5]',
    scope: 'GlobalInch · VastuWheel Operations',
    capabilities: ['Analytics & War Room', 'Lead Management', 'CRM & Exports', 'Meta & Funnels'],
  },
  MANAGER: {
    border: 'border-emerald-200 border-t-[3px] border-t-[#10b981]',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBg: 'bg-emerald-50 text-emerald-600',
    scope: 'Growth, Pipeline & Team Oversight',
    capabilities: ['Lead Management', 'Customer 360', 'Meta Video Ads', 'AI Recovery Hub'],
  },
  AGENT: {
    border: 'border-amber-200 border-t-[3px] border-t-[#f59e0b]',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    iconBg: 'bg-amber-50 text-amber-700',
    scope: 'Lead Calling & Recovery Follow-ups',
    capabilities: ['Lead Recovery Queue', 'AI Telemate Logs', 'WATI WhatsApp', '360° Timeline'],
  },
  AUDITOR: {
    border: 'border-teal-200 border-t-[3px] border-t-[#0d9488]',
    badge: 'bg-teal-50 text-teal-700 border-teal-200',
    iconBg: 'bg-teal-50 text-teal-700',
    scope: 'Financial & Gateway Reconciliation',
    capabilities: ['Razorpay Ledger', 'Fee & GST Audit', 'Revenue Exports', 'Read-Only Analytics'],
  },
  READ_ONLY: {
    border: 'border-slate-200 border-t-[3px] border-t-slate-400',
    badge: 'bg-slate-100 text-[#334155] border-slate-200',
    iconBg: 'bg-slate-100 text-[#475569]',
    scope: 'Executive View-Only Access',
    capabilities: ['Dashboard Overview', 'Analytics View', 'No Exports / Edits'],
  },
};

export const UserManagementView: React.FC = () => {
  const { currentUser } = useApp();
  const [users, setUsers] = useState<TeamUser[]>([]);
  const [roles, setRoles] = useState<RbacRole[]>([]);
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Add Member Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRoleCode, setNewRoleCode] = useState('MANAGER');
  const [newScopesMap, setNewScopesMap] = useState<Record<string, string[]>>({
    GLOBALINCH: ['VASTU_REPORT'],
  });
  const [isCreating, setIsCreating] = useState(false);

  // Edit Scopes & Access Modal State
  const [editingUser, setEditingUser] = useState<TeamUser | null>(null);
  const [editRoleCode, setEditRoleCode] = useState('MANAGER');
  const [editPassword, setEditPassword] = useState('');
  const [editScopesMap, setEditScopesMap] = useState<Record<string, string[]>>({});
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await themeLabApi.getTeamUsers();
      setUsers(Array.isArray(res?.users) ? res.users : []);
      setRoles(Array.isArray(res?.roles) ? res.roles : []);
    } catch (err: any) {
      setBanner({
        type: 'error',
        text: err?.message || 'Unable to load team members from PostgreSQL.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFullName.trim() || !newEmail.trim() || newPassword.length < 6) {
      showToast('error', 'Please fill full name, valid email, and password (min 6 chars).');
      return;
    }
    const scopesPayload = mapToScopesPayload(newScopesMap);
    if (scopesPayload.length === 0) {
      showToast('error', 'Please tick at least 1 Company and Category access for this member.');
      return;
    }
    setIsCreating(true);
    try {
      await themeLabApi.createTeamUser({
        fullName: newFullName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        roleCode: newRoleCode,
        scopes: scopesPayload,
      });
      setIsAddModalOpen(false);
      setNewFullName('');
      setNewEmail('');
      setNewPassword('');
      setNewScopesMap({ GLOBALINCH: ['VASTU_REPORT'] });
      showToast('success', `Team account created with scoped access & saved to Supabase.`);
      await loadUsers();
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to create team member.');
    } finally {
      setIsCreating(false);
    }
  };

  const openEditUserModal = (u: TeamUser) => {
    setEditingUser(u);
    setEditRoleCode(u.roleCode || 'MANAGER');
    setEditPassword('');
    setEditScopesMap(scopesToMap(u.scopes));
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const scopesPayload = mapToScopesPayload(editScopesMap);
    if (scopesPayload.length === 0) {
      showToast('error', 'Select at least 1 Company and Category access for this user.');
      return;
    }
    setIsSavingEdit(true);
    try {
      await themeLabApi.updateTeamUser(editingUser.id, {
        roleCode: editRoleCode,
        ...(editPassword.trim().length >= 6 ? { password: editPassword.trim() } : {}),
        scopes: scopesPayload,
      });
      setEditingUser(null);
      setEditPassword('');
      showToast('success', `Updated company/category access for ${editingUser.fullName}.`);
      await loadUsers();
    } catch (err: any) {
      showToast('error', err?.message || 'Could not update member access.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleRoleChange = async (userId: string, roleCode: string) => {
    setBusyUserId(userId);
    try {
      await themeLabApi.updateTeamUser(userId, { roleCode });
      showToast('success', `Updated role to ${roleCode.replace(/_/g, ' ')}.`);
      await loadUsers();
    } catch (err: any) {
      showToast('error', err?.message || 'Could not update role.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleToggleActive = async (u: TeamUser) => {
    setBusyUserId(u.id);
    try {
      await themeLabApi.updateTeamUser(u.id, { isActive: !u.isActive });
      showToast(
        'success',
        `${u.fullName} is now ${!u.isActive ? 'Active' : 'Suspended'}.`,
      );
      await loadUsers();
    } catch (err: any) {
      showToast('error', err?.message || 'Could not change account status.');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteUser = async (u: TeamUser) => {
    setBusyUserId(u.id);
    try {
      await themeLabApi.deleteTeamUser(u.id);
      setConfirmDeleteId(null);
      showToast('success', `Removed ${u.fullName} (${u.email}).`);
      await loadUsers();
    } catch (err: any) {
      showToast('error', err?.message || 'Could not remove team member.');
    } finally {
      setBusyUserId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return users.filter((u) => {
      if (selectedRoleFilter !== 'ALL' && u.roleCode !== selectedRoleFilter) return false;
      if (!q) return true;
      return (
        (u.fullName || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.roleCode || '').toLowerCase().includes(q)
      );
    });
  }, [users, selectedRoleFilter, searchTerm]);

  const activeCount = users.filter((u) => u.isActive).length;
  const suspendedCount = users.length - activeCount;

  return (
    <div className="space-y-6 min-w-0 w-full">
      {/* Live Feedback Banner */}
      {banner && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center justify-between ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <span>{banner.text}</span>
          <button type="button" onClick={() => setBanner(null)} className="font-bold opacity-70 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Row 1: 4-Card Color-Coded Team & RBAC KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-indigo-100/90 border-t-[3px] border-t-[#4f46e5] p-5 shadow-theme-card">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-indigo-50 text-[#4f46e5] flex items-center justify-center">
                <Users className="w-3.5 h-3.5" />
              </span>
              Team Directory
            </span>
            <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#4338ca] text-[11px] font-semibold">
              PostgreSQL
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none font-bold tabular-nums text-[#3730a3]">
            {users.length}
          </div>
          <div className="mt-3 text-[11.5px] text-[#475569]">
            Scoped to GlobalInch · VastuWheel
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-100/90 border-t-[3px] border-t-[#10b981] p-5 shadow-theme-card">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="w-3.5 h-3.5" />
              </span>
              Active Seats
            </span>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold tabular-nums">
              {suspendedCount} Suspended
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none font-bold tabular-nums text-emerald-700">
            {activeCount}
          </div>
          <div className="mt-3 text-[11.5px] text-[#475569]">
            Verified login sessions enabled
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-violet-100/90 border-t-[3px] border-t-[#7c3aed] p-5 shadow-theme-card">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
              <span className="w-6 h-6 rounded-lg bg-violet-50 text-[#7c3aed] flex items-center justify-center">
                <ShieldCheck className="w-3.5 h-3.5" />
              </span>
              RBAC Roles
            </span>
            <span className="px-2 py-0.5 rounded-full bg-violet-50 text-[#6d28d9] text-[11px] font-semibold">
              System Enforced
            </span>
          </div>
          <div className="mt-3 text-[28px] leading-none font-bold tabular-nums text-[#6d28d9]">
            {roles.length}
          </div>
          <div className="mt-3 text-[11.5px] text-[#475569]">
            Click any role below to filter
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-100/90 border-t-[3px] border-t-[#f59e0b] p-5 shadow-theme-card flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#334155]">
                <span className="w-6 h-6 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                  <Lock className="w-3.5 h-3.5" />
                </span>
                Your Access Level
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-semibold">
                {currentUser?.role || 'SUPER_ADMIN'}
              </span>
            </div>
            <div className="mt-3 text-sm font-bold text-[#0f172a] truncate">
              {currentUser?.email || 'admin@leadpulse.io'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsAddModalOpen(true)}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-semibold shadow-xs transition-colors"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite Team Member</span>
          </button>
        </div>
      </div>

      {/* Row 2: Live RBAC Role Architecture Grid (High Contrast, Click to Filter) */}
      <div className="bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold text-[#1e1b4b]">
              RBAC Roles &amp; Module Permissions
            </h2>
            <p className="text-xs font-medium text-[#475569] mt-0.5">
              Live database roles scoped to GlobalInch · VastuWheel — click any role card to filter members below
            </p>
          </div>
          {selectedRoleFilter !== 'ALL' && (
            <button
              type="button"
              onClick={() => setSelectedRoleFilter('ALL')}
              className="px-3 py-1 rounded-lg bg-violet-50 text-[#6d28d9] text-xs font-semibold hover:bg-violet-100"
            >
              Show All Roles
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((r) => {
            const st = ROLE_STYLES[r.code] || ROLE_STYLES.READ_ONLY;
            const isSelected = selectedRoleFilter === r.code;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoleFilter(isSelected ? 'ALL' : r.code)}
                className={`text-left bg-white rounded-2xl border p-4 shadow-xs hover:shadow-md transition-all flex flex-col justify-between ${st.border} ${
                  isSelected ? 'ring-2 ring-[#7c3aed]/35 bg-violet-50/20' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${st.iconBg}`}>
                        <Shield className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold text-[#1e1b4b] truncate">
                          {r.name}
                        </div>
                        <div className="text-[10.5px] font-mono text-[#475569]">{r.code}</div>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-bold shrink-0 tabular-nums ${st.badge}`}>
                      {r.memberCount} {r.memberCount === 1 ? 'User' : 'Users'}
                    </span>
                  </div>

                  <p className="mt-2.5 text-xs text-[#334155] leading-relaxed">
                    {r.description || st.scope}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {st.capabilities.map((cap) => (
                      <span
                        key={cap}
                        className="px-2 py-0.5 rounded-md bg-[#f8fafc] border border-slate-200/80 text-[10.5px] font-medium text-[#334155]"
                      >
                        {cap}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-[#475569]">Scope</span>
                  <span className="font-semibold text-[#1e1b4b]">{st.scope}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 3: Live Team Accounts Table with Inline Role Edit, Status Toggle & Remove */}
      <div className="w-full min-w-0 bg-white rounded-2xl border border-[#eef0f6] shadow-theme-card overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-bold text-[#1e1b4b]">
              Active Team Members ({filteredUsers.length})
            </h3>
            <p className="text-xs text-[#475569] mt-0.5">
              Changes persist live in PostgreSQL (`user_accounts` &amp; `user_role_assignments`)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#475569] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, email, role..."
                className="pl-8 pr-3 py-1.5 w-56 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-medium text-[#0f172a] focus:outline-none focus:border-[#7c3aed]"
              />
            </div>

            <button
              type="button"
              onClick={loadUsers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#f8fafc] border border-slate-200 text-xs font-semibold text-[#1e1b4b] hover:bg-slate-100"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#7c3aed]' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-semibold shadow-xs"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ Invite Member</span>
            </button>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#f8fafc] text-[#1e1b4b] uppercase text-[10.5px] font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-5">Member</th>
                <th className="py-3 px-4">Assigned Role</th>
                <th className="py-3 px-4">Company &amp; Category Access</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Last Login</th>
                <th className="py-3 px-5 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center font-semibold text-[#475569]">
                    Loading live Supabase team accounts...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center font-semibold text-[#475569]">
                    No team accounts match the selected role or search.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isOwner = u.roleCode === 'SUPER_ADMIN' || Boolean(u.isProtectedOwner);
                  const isSelf =
                    currentUser?.email?.toLowerCase() === u.email?.toLowerCase();
                  const isBusy = busyUserId === u.id;
                  const roleStyle = ROLE_STYLES[u.roleCode] || ROLE_STYLES.READ_ONLY;
                  const userScopes = u.scopes || [];
                  return (
                    <tr key={u.id} className="hover:bg-[#f5f3ff]/35 transition-colors">
                      <td className="py-3 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#4f46e5] to-[#7c3aed] text-white font-semibold text-xs flex items-center justify-center shrink-0">
                            {(u.fullName || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-[#1e1b4b] flex items-center gap-1.5">
                              <span>{u.fullName}</span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-violet-100 text-[#6d28d9] text-[10px] font-bold">
                                  YOU
                                </span>
                              )}
                              {isOwner && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                  PROTECTED
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#475569]">{u.email}</div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {isOwner ? (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${roleStyle.badge}`}>
                            <Lock className="w-3 h-3" />
                            Super Administrator
                          </span>
                        ) : (
                          <select
                            disabled={isBusy}
                            value={u.roleCode}
                            onChange={(e) => handleRoleChange(u.id, e.target.value)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer focus:outline-none ${roleStyle.badge}`}
                          >
                            {roles
                              .filter((r) => r.code !== 'SUPER_ADMIN')
                              .map((r) => (
                                <option key={r.code} value={r.code}>
                                  {r.name} ({r.code})
                                </option>
                              ))}
                          </select>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {isOwner ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold">
                            All Companies · All Categories
                          </span>
                        ) : userScopes.length === 0 ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10.5px] font-semibold">
                            No Access Assigned
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {userScopes.map((s, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center px-2 py-0.5 rounded-md bg-violet-50 border border-violet-200 text-[#5b21b6] text-[10.5px] font-semibold"
                              >
                                {s.companyCode || 'ALL'} → {s.uiCategoryCode || s.categoryCode || 'ALL'}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isBusy || isSelf || isOwner}
                          onClick={() => handleToggleActive(u)}
                          title={isOwner || isSelf ? 'Protected account status' : 'Click to toggle Active/Suspended'}
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold transition-all ${
                            u.isActive
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                          } disabled:opacity-60 disabled:cursor-not-allowed`}
                        >
                          {u.isActive ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                          <span>{u.isActive ? 'ACTIVE' : 'SUSPENDED'}</span>
                        </button>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-[#334155] font-medium tabular-nums">
                        {u.lastLoginAt ? formatDate(u.lastLoginAt) : 'Never'}
                      </td>

                      <td className="py-3 px-5 whitespace-nowrap text-right">
                        {isOwner ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-[#6d28d9] font-bold">
                            <Lock className="w-3 h-3" />
                            Protected Owner
                          </span>
                        ) : confirmDeleteId === u.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteUser(u)}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg bg-slate-100 text-[#334155] text-[11px] font-semibold"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditUserModal(u)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-50 hover:bg-[#6d28d9] text-[#6d28d9] hover:text-white text-[11px] font-semibold transition-colors"
                            >
                              <ShieldCheck className="w-3 h-3" />
                              <span>Access</span>
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(u.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[11px] font-semibold transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Remove</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invite Team Member Modal (Saves Directly to PostgreSQL) */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Invite Team Member"
        subtitle="Create a real GlobalInch · VastuWheel workspace account with hashed password & RBAC role"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#1e1b4b]">
              Full Name
            </label>
            <input
              type="text"
              required
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              placeholder="e.g. Rahul Verma"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2 text-xs font-medium text-[#0f172a] focus:border-[#7c3aed] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1e1b4b]">
              Work Email Address
            </label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="e.g. rahul@vastuwheel.com"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2 text-xs font-medium text-[#0f172a] focus:border-[#7c3aed] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1e1b4b] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#7c3aed]" />
              <span>Initial Password (min 6 characters)</span>
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Set secure login password"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2 text-xs font-medium text-[#0f172a] focus:border-[#7c3aed] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1e1b4b]">
              Assign RBAC Role
            </label>
            <select
              value={newRoleCode}
              onChange={(e) => setNewRoleCode(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2 text-xs font-semibold text-[#1e1b4b] focus:border-[#7c3aed] focus:outline-none"
            >
              {roles
                .filter((r) => r.code !== 'SUPER_ADMIN')
                .map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1e1b4b] mb-2">
              Company &amp; Category Access (Tick allowed views only)
            </label>
            <ScopeCheckboxTree value={newScopesMap} onChange={setNewScopesMap} />
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#334155] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="px-4 py-2 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-semibold shadow-xs disabled:opacity-60"
            >
              {isCreating ? 'Creating...' : 'Create Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Existing Member Scopes, Role & Password */}
      <Modal
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title={`Manage Access · ${editingUser?.fullName || ''}`}
        subtitle={editingUser?.email || 'Update company & category access checkboxes'}
      >
        <form onSubmit={handleSaveUserEdit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#1e1b4b]">
              Assigned Role
            </label>
            <select
              value={editRoleCode}
              onChange={(e) => setEditRoleCode(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2 text-xs font-semibold text-[#1e1b4b] focus:border-[#7c3aed] focus:outline-none"
            >
              {roles
                .filter((r) => r.code !== 'SUPER_ADMIN')
                .map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.code})
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1e1b4b] mb-2">
              Allowed Companies &amp; Categories
            </label>
            <ScopeCheckboxTree value={editScopesMap} onChange={setEditScopesMap} />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1e1b4b]">
              Reset Password (Optional · leave blank to keep existing)
            </label>
            <input
              type="password"
              minLength={6}
              value={editPassword}
              onChange={(e) => setEditPassword(e.target.value)}
              placeholder="Enter new password (min 6 chars) if changing"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-[#f8fafc] px-3.5 py-2 text-xs font-medium text-[#0f172a] focus:border-[#7c3aed] focus:outline-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingUser(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#334155] hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingEdit}
              className="px-4 py-2 rounded-xl bg-[#6d28d9] hover:bg-[#5b21b6] text-white text-xs font-semibold shadow-xs disabled:opacity-60"
            >
              {isSavingEdit ? 'Saving...' : 'Save Access'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
