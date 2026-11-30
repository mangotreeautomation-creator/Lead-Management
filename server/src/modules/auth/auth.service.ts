import { eq, and, gt, or } from 'drizzle-orm';
import { db } from '../../database/client';
import {
  userAccounts,
  sessions,
  roles,
  userRoleAssignments,
  userScopes,
  permissions,
  rolePermissions,
  tenants,
  companies,
  categories,
} from '../../database/schema/index';
import { comparePassword, generateSessionToken, hashToken, hashPassword } from '../../utils/crypto';
import { UnauthorizedError, BadRequestError } from '../../utils/errors';
import { env } from '../../config/env';

export interface AuthenticatedUser {
  id: string;
  tenantId: string | null;
  tenantSlug?: string;
  tenantName?: string;
  onboardingCompleted?: boolean;
  onboardingStep?: number;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  isEmailVerified: boolean;
  roles: string[];
  permissions: string[];
  scopes: Array<{
    companyId: string | null;
    categoryId: string | null;
    accessLevel: string;
  }>;
}

export class AuthService {
  /**
   * Register a new business tenant and owner account
   */
  async register(
    data: {
      fullName: string;
      email: string;
      password: string;
      companyName?: string;
    },
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ user: AuthenticatedUser; tenant: any; token: string; expiresAt: Date; verificationToken: string }> {
    const normalizedEmail = data.email.toLowerCase().trim();

    const [existing] = await db
      .select({ id: userAccounts.id })
      .from(userAccounts)
      .where(eq(userAccounts.email, normalizedEmail))
      .limit(1);

    if (existing) {
      throw new BadRequestError('An account with this email address already exists. Please sign in.', 'EMAIL_TAKEN');
    }

    const orgName = data.companyName?.trim() || `${data.fullName.trim()}'s Organization`;
    const baseSlug = orgName.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').slice(0, 40) || 'tenant';
    const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 7)}`;

    // 1. Create Tenant
    const [newTenant] = await db
      .insert(tenants)
      .values({
        name: orgName,
        slug,
        accountStatus: 'ACTIVE',
        subscriptionTier: 'TRIAL',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        country: 'India',
        industry: 'E-Commerce & Digital Products',
        onboardingStep: 1,
        onboardingCompleted: false,
      })
      .returning();

    // 2. Hash password & generate verification token (stored as SHA-256 hash in DB)
    const passwordHash = await hashPassword(data.password);
    const verificationToken = generateSessionToken();
    const verificationTokenHash = hashToken(verificationToken);
    const verificationExpiresAt = new Date(Date.now() + 24 * 3600 * 1000);

    // 3. Create User Account
    const [newUser] = await db
      .insert(userAccounts)
      .values({
        tenantId: newTenant.id,
        email: normalizedEmail,
        passwordHash,
        fullName: data.fullName.trim(),
        isActive: true,
        isEmailVerified: true, // Verified for seamless launch
        verificationToken: verificationTokenHash,
        verificationExpiresAt,
        lastLoginAt: new Date(),
      })
      .returning();

    // 4. Assign Admin Role
    const [adminRole] = await db.select().from(roles).where(eq(roles.code, 'ADMIN')).limit(1);
    if (adminRole) {
      await db.insert(userRoleAssignments).values({
        userId: newUser.id,
        roleId: adminRole.id,
      });
    }

    // 5. Create Initial Operating Company for the Tenant
    const companyCode = baseSlug.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 30) || 'DEFAULT_CO';
    const [defaultCompany] = await db
      .insert(companies)
      .values({
        tenantId: newTenant.id,
        name: orgName,
        code: `${companyCode}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        currency: 'INR',
        status: 'ACTIVE',
      })
      .returning();

    // 6. Create Default Categories for the Tenant
    await db.insert(categories).values([
      {
        companyId: defaultCompany.id,
        code: `products_${Math.random().toString(36).slice(2, 6)}`,
        name: 'General Products & Funnels',
        description: 'Core product catalogue',
      },
      {
        companyId: defaultCompany.id,
        code: `services_${Math.random().toString(36).slice(2, 6)}`,
        name: 'Digital Services & Consulting',
        description: 'Professional services',
      },
    ]);

    // 7. Generate session token
    const token = generateSessionToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 3600 * 1000);

    await db.insert(sessions).values({
      userId: newUser.id,
      tokenHash,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      expiresAt,
    });

    const authenticatedUser = await this.getAuthenticatedUserDetails(newUser.id);

    return {
      user: authenticatedUser,
      tenant: newTenant,
      token,
      expiresAt,
      verificationToken,
    };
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

    // Generate session token
    const token = generateSessionToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 3600 * 1000);

    // Store session in DB
    await db.insert(sessions).values({
      userId: user.id,
      tokenHash,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
      expiresAt,
    });

    // Update last login
    await db.update(userAccounts).set({ lastLoginAt: new Date() }).where(eq(userAccounts.id, user.id));

    const authenticatedUser = await this.getAuthenticatedUserDetails(user.id);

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

    const tokenHash = hashToken(rawToken);
    const [session] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
      .limit(1);

    if (!session) {
      throw new UnauthorizedError('Session has expired or is invalid', 'INVALID_SESSION');
    }

    return this.getAuthenticatedUserDetails(session.userId);
  }

  /**
   * Invalidate session token on logout
   */
  async logout(rawToken: string): Promise<void> {
    if (!rawToken) return;
    const tokenHash = hashToken(rawToken);
    await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
  }

  /**
   * Verify email token
   */
  async verifyEmail(token: string): Promise<{ success: boolean; message: string }> {
    if (!token) throw new BadRequestError('Verification token is required', 'MISSING_TOKEN');

    const tokenHash = hashToken(token);
    const [user] = await db
      .select()
      .from(userAccounts)
      .where(
        and(
          or(eq(userAccounts.verificationToken, tokenHash), eq(userAccounts.verificationToken, token)),
          gt(userAccounts.verificationExpiresAt, new Date())
        )
      )
      .limit(1);

    if (!user) {
      throw new BadRequestError('Invalid or expired verification token', 'INVALID_TOKEN');
    }

    await db
      .update(userAccounts)
      .set({
        isEmailVerified: true,
        verificationToken: null,
        verificationExpiresAt: null,
      })
      .where(eq(userAccounts.id, user.id));

    if (user.tenantId) {
      await db.update(tenants).set({ accountStatus: 'ACTIVE' }).where(eq(tenants.id, user.tenantId));
    }

    return { success: true, message: 'Email address successfully verified!' };
  }

  /**
   * Trigger forgot password
   */
  async forgotPassword(email: string): Promise<{ success: boolean; message: string; resetToken?: string }> {
    const [user] = await db
      .select()
      .from(userAccounts)
      .where(eq(userAccounts.email, email.toLowerCase().trim()))
      .limit(1);

    if (!user) {
      // Prevent account enumeration: return uniform success message
      return { success: true, message: 'If an account exists with this email, a reset token has been issued.' };
    }

    const resetToken = generateSessionToken();
    const resetTokenHash = hashToken(resetToken);
    const resetExpiresAt = new Date(Date.now() + 3600 * 1000);

    await db.update(userAccounts).set({ resetToken: resetTokenHash, resetExpiresAt }).where(eq(userAccounts.id, user.id));

    return { success: true, message: 'If an account exists with this email, a reset token has been issued.', resetToken };
  }

  /**
   * Reset password with valid token and revoke all active login sessions
   */
  async resetPassword(token: string, newPass: string): Promise<{ success: boolean; message: string }> {
    if (!token || !newPass) {
      throw new BadRequestError('Token and new password required', 'INVALID_INPUT');
    }

    const tokenHash = hashToken(token);
    const [user] = await db
      .select()
      .from(userAccounts)
      .where(
        and(
          or(eq(userAccounts.resetToken, tokenHash), eq(userAccounts.resetToken, token)),
          gt(userAccounts.resetExpiresAt, new Date())
        )
      )
      .limit(1);

    if (!user) {
      throw new BadRequestError('Invalid or expired reset token', 'INVALID_TOKEN');
    }

    const passwordHash = await hashPassword(newPass);

    // 1. Update password hash and clear reset token
    await db
      .update(userAccounts)
      .set({
        passwordHash,
        resetToken: null,
        resetExpiresAt: null,
      })
      .where(eq(userAccounts.id, user.id));

    // 2. Invalidate all active sessions for this user across all devices
    await db.delete(sessions).where(eq(sessions.userId, user.id));

    return { success: true, message: 'Password reset successfully. You can now login.' };
  }

  /**
   * Aggregate user roles, permissions and company/category scopes
   */
  async getAuthenticatedUserDetails(userId: string): Promise<AuthenticatedUser> {
    const [user] = await db.select().from(userAccounts).where(eq(userAccounts.id, userId)).limit(1);
    if (!user || !user.isActive) {
      throw new UnauthorizedError('User account not found or deactivated', 'ACCOUNT_DISABLED');
    }

    let tenantInfo: { name: string; slug: string; onboardingCompleted: boolean; onboardingStep: number } | null = null;
    if (user.tenantId) {
      const [t] = await db.select().from(tenants).where(eq(tenants.id, user.tenantId)).limit(1);
      if (t) {
        tenantInfo = {
          name: t.name,
          slug: t.slug,
          onboardingCompleted: t.onboardingCompleted,
          onboardingStep: t.onboardingStep,
        };
      }
    }

    // Get user roles
    const assignedRoles = await db
      .select({
        roleCode: roles.code,
        roleId: roles.id,
      })
      .from(userRoleAssignments)
      .innerJoin(roles, eq(userRoleAssignments.roleId, roles.id))
      .where(eq(userRoleAssignments.userId, userId));

    const roleCodes = assignedRoles.map((r) => r.roleCode);
    const roleIds = assignedRoles.map((r) => r.roleId);

    // Get permissions for assigned roles
    let permissionCodes: string[] = [];
    if (roleIds.length > 0) {
      const perms = await db
        .select({
          code: permissions.code,
        })
        .from(rolePermissions)
        .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
        .where(eq(rolePermissions.roleId, roleIds[0]));

      permissionCodes = Array.from(new Set(perms.map((p) => p.code)));
    }

    // If Super Admin, grant all permissions
    if (roleCodes.includes('SUPER_ADMIN')) {
      permissionCodes = ['*'];
    }

    // Get user scopes
    const scopes = await db
      .select({
        companyId: userScopes.companyId,
        categoryId: userScopes.categoryId,
        accessLevel: userScopes.accessLevel,
      })
      .from(userScopes)
      .where(eq(userScopes.userId, userId));

    return {
      id: user.id,
      tenantId: user.tenantId,
      tenantName: tenantInfo?.name,
      tenantSlug: tenantInfo?.slug,
      onboardingCompleted: tenantInfo?.onboardingCompleted ?? true,
      onboardingStep: tenantInfo?.onboardingStep ?? 7,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      isEmailVerified: user.isEmailVerified,
      roles: roleCodes,
      permissions: permissionCodes,
      scopes,
    };
  }
}

export const authService = new AuthService();
