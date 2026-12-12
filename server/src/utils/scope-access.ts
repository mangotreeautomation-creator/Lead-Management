/**
 * Workspace company/category normalization and scope authorization helpers.
 */

export const DB_TO_UI_CATEGORY: Record<string, string> = {
  vastuwheel: 'VASTU_REPORT',
  vastu_report: 'VASTU_REPORT',
  palmistry: 'PALMISTRY',
  astrology: 'ASTROLOGY',
  vastu: 'VASTU',
  consultancy: 'CONSULTANCY',
  'vastu-webinar': 'ASTROSHI',
  astroshi: 'ASTROSHI',
};

export const UI_TO_DB_CATEGORY: Record<string, string> = {
  VASTU_REPORT: 'vastuwheel',
  PALMISTRY: 'palmistry',
  ASTROLOGY: 'astrology',
  VASTU: 'vastu',
  CONSULTANCY: 'consultancy',
  ASTROSHI: 'vastu-webinar',
};

export function toUiCategoryCode(dbOrUiCode?: string | null): string | null {
  if (!dbOrUiCode) return null;
  const trimmed = String(dbOrUiCode).trim();
  if (!trimmed) return null;
  return DB_TO_UI_CATEGORY[trimmed.toLowerCase()] || trimmed.toUpperCase();
}

export function toDbCategoryCode(uiOrDbCode?: string | null): string | null {
  if (!uiOrDbCode) return null;
  const trimmed = String(uiOrDbCode).trim();
  if (!trimmed) return null;
  return UI_TO_DB_CATEGORY[trimmed.toUpperCase()] || trimmed.toLowerCase();
}

export interface ScopeEntryLike {
  companyId?: string | null;
  companyCode?: string | null;
  categoryId?: string | null;
  categoryCode?: string | null;
  uiCategoryCode?: string | null;
  accessLevel?: string;
}

export interface ScopedUserLike {
  roles?: string[];
  permissions?: string[];
  scopes?: ScopeEntryLike[];
}

export function isSuperAdminUser(user?: ScopedUserLike | null): boolean {
  if (!user) return false;
  if (user.roles?.includes('SUPER_ADMIN') || user.permissions?.includes('*')) {
    return true;
  }
  return Boolean(user.scopes?.some((s) => !s.companyId && !s.companyCode));
}

export function hasGlobalInchVastuAccess(user?: ScopedUserLike | null): boolean {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  const scopes = user.scopes || [];
  return scopes.some((s) => {
    const comp = String(s.companyCode || '').toUpperCase();
    if (comp !== 'GLOBALINCH') return false;
    const cat = s.uiCategoryCode || toUiCategoryCode(s.categoryCode);
    return !cat || cat === 'VASTU_REPORT';
  });
}

export function hasWorkspaceDataAccess(
  user?: ScopedUserLike | null,
  companyCode?: string | null,
  categoryCode?: string | null
): boolean {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  const targetComp = String(companyCode || 'GLOBALINCH').toUpperCase();
  const targetCat = String(categoryCode || '').toUpperCase();
  const scopes = user.scopes || [];
  return scopes.some((s) => {
    const comp = String(s.companyCode || '').toUpperCase();
    if (comp !== targetComp && targetComp !== 'ALL') return false;
    const cat = s.uiCategoryCode || toUiCategoryCode(s.categoryCode);
    if (!cat || !targetCat || targetCat === 'ALL') return true;
    if (targetComp === 'VASTU_SHIKHAR') {
      return cat === 'VASTU' || cat === targetCat;
    }
    if (targetComp === 'GLOBALINCH') {
      return cat === 'VASTU_REPORT' || cat === targetCat;
    }
    return cat === targetCat;
  });
}
