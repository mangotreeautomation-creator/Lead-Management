import { eq, and, gt } from 'drizzle-orm';
import { db } from '../../database/client';
import {
  userAccounts,
  sessions,
  roles,
  userRoleAssignments,
  userScopes,
  permissions,
  rolePermissions,
  companies,
  categories,
} from '../../database/schema/index';
import {
  comparePassword,
  generateSessionToken,
  hashToken,
  signStatelessToken,
  verifyStatelessToken,
} from '../../utils/crypto';
import { toUiCategoryCode } from '../../utils/scope-access';
import { UnauthorizedError } from '../../utils/errors';
import { env } from '../../config/env';

export interface AuthenticatedScope {
  companyId: string | null;
  companyCode: string | null;
  companyName: string | null;
  categoryId: string | null;
  categoryCode: string | null;
  uiCategoryCode: string | null;
  accessLevel: string;
}

export interface AuthenticatedUser {
  id: string;
  tenantId: string | null;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roles: string[];
  permissions: string[];
  scopes: AuthenticatedScope[];
}

const SESSION_CACHE_TTL_MS = 60_000;
const SESSION_CACHE_MAX_SIZE = 500;

interface CachedSession {
  user: AuthenticatedUser;
  expiresAtMs: number;
  cachedAt: number;
}

export class AuthService {
  private sessionCache = new Map<string, CachedSession>();

  private setSessionCache(tokenHash: string, user: AuthenticatedUser, expiresAtMs: number) {
    if (this.sessionCache.size >= SESSION_CACHE_MAX_SIZE) {
      const oldestKey = this.sessionCache.keys().next().value;
      if (oldestKey) this.sessionCache.delete(oldestKey);
    }
    this.sessionCache.set(tokenHash, { user, expiresAtMs, cachedAt: Date.now() });
  }

  /**
   * Authenticate user with email and password, creating a persistent session
   */
  async login(
    email: string,
    plaintextPass: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ user: AuthenticatedUser; token: string; expiresAt: Date }> {
    const [user] = await db
      .select()
      .from(userAccounts)
      .where(eq(userAccounts.email, email.toLowerCase().trim()))
      .limit(1);

    if (!user || !user.isActive) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const passwordMatch = await comparePassword(plaintextPass, user.passwordHash);
    if (!passwordMatch) {
      throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 3600 * 1000);

    // Fetch user details & update lastLoginAt concurrently
    const [, authenticatedUser] = await Promise.all([
      db.update(userAccounts).set({ lastLoginAt: new Date() }).where(eq(userAccounts.id, user.id)),
      this.getAuthenticatedUserDetails(user.id),
    ]);

    // Sign stateless zero-DB verified session token (lp2) + persist hash in sessions table
    const token = signStatelessToken(
      { user: authenticatedUser, exp: expiresAt.getTime(), nonce: generateSessionToken().slice(0, 16) },
      env.COOKIE_SECRET
    );
    const tokenHash = hashToken(token);
    await db
      .insert(sessions)
      .values({
        userId: user.id,
        tokenHash,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
        expiresAt,
      })
      .catch(() => {});

    this.setSessionCache(tokenHash, authenticatedUser, expiresAt.getTime());

    return {
      user: authenticatedUser,
      token,
      expiresAt,
    };
  }

  /**
   * Validate session token from cookie/header and return authenticated user
   */
  async validateSession(rawToken: string): Promise<AuthenticatedUser> {
    if (!rawToken) {
      throw new UnauthorizedError('No authentication token provided', 'MISSING_TOKEN');
    }

    // Fast path: verify stateless HMAC token in 0.05ms without any DB round trip
    if (rawToken.startsWith('lp2.')) {
      const verified = verifyStatelessToken<{ user: AuthenticatedUser; exp: number }>(
        rawToken,
        env.COOKIE_SECRET
      );
      if (verified?.user?.id) {
        return verified.user;
      }
      throw new UnauthorizedError('Session has expired or is invalid', 'INVALID_SESSION');
    }

    const tokenHash = hashToken(rawToken);
    const now = Date.now();
    const cached = this.sessionCache.get(tokenHash);
    if (cached && now - cached.cachedAt < SESSION_CACHE_TTL_MS && now < cached.expiresAtMs) {
      return cached.user;
    }

    const [session] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
      .limit(1);

    if (!session) {
      this.sessionCache.delete(tokenHash);
      throw new UnauthorizedError('Session has expired or is invalid', 'INVALID_SESSION');
    }

    const user = await this.getAuthenticatedUserDetails(session.userId);
    this.setSessionCache(tokenHash, user, session.expiresAt.getTime());
    return user;
  }

  /**
   * Invalidate session token on logout
   */
  async logout(rawToken: string): Promise<void> {
    if (!rawToken) return;
    const tokenHash = hashToken(rawToken);
    this.sessionCache.delete(tokenHash);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  /**
   * Aggregate user roles, permissions and company/category scopes
   */
  async getAuthenticatedUserDetails(userId: string): Promise<AuthenticatedUser> {
    const [[user], assignedRoles, scopes] = await Promise.all([
      db.select().from(userAccounts).where(eq(userAccounts.id, userId)).limit(1),
      db
        .select({
          roleCode: roles.code,
          roleId: roles.id,
        })
        .from(userRoleAssignments)
        .innerJoin(roles, eq(userRoleAssignments.roleId, roles.id))
        .where(eq(userRoleAssignments.userId, userId)),
      db
        .select({
          companyId: userScopes.companyId,
          companyCode: companies.code,
          companyName: companies.name,
          categoryId: userScopes.categoryId,
          categoryCode: categories.code,
          accessLevel: userScopes.accessLevel,
        })
        .from(userScopes)
        .leftJoin(companies, eq(userScopes.companyId, companies.id))
        .leftJoin(categories, eq(userScopes.categoryId, categories.id))
        .where(eq(userScopes.userId, userId)),
    ]);

    if (!user || !user.isActive) {
      throw new UnauthorizedError('User account not found or deactivated', 'ACCOUNT_DISABLED');
    }

    const roleCodes = assignedRoles.map((r) => r.roleCode);
    const roleIds = assignedRoles.map((r) => r.roleId);

    // If Super Admin, grant all permissions immediately without extra query
    let permissionCodes: string[] = [];
    if (roleCodes.includes('SUPER_ADMIN')) {
      permissionCodes = ['*'];
    } else if (roleIds.length > 0) {
      const perms = await db
        .select({
          code: permissions.code,
        })
        .from(rolePermissions)
        .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
        .where(eq(rolePermissions.roleId, roleIds[0]));

      permissionCodes = Array.from(new Set(perms.map((p) => p.code)));
    }

    const enrichedScopes: AuthenticatedScope[] = scopes.map((s) => ({
      companyId: s.companyId,
      companyCode: s.companyCode || null,
      companyName: s.companyName || null,
      categoryId: s.categoryId,
      categoryCode: s.categoryCode || null,
      uiCategoryCode: toUiCategoryCode(s.categoryCode),
      accessLevel: s.accessLevel,
    }));

    return {
      id: user.id,
      tenantId: user.tenantId,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      roles: roleCodes,
      permissions: permissionCodes,
      scopes: enrichedScopes,
    };
  }
}

export const authService = new AuthService();
