import { pool } from '../../database/client';
import { hashPassword } from '../../utils/crypto';
import { AppError, ForbiddenError } from '../../utils/errors';
import { toDbCategoryCode, toUiCategoryCode } from '../../utils/scope-access';

export interface ScopeSelectionInput {
  companyCode: string;
  categoryCodes?: string[];
}

export interface CreateTeamUserInput {
  fullName: string;
  email: string;
  password: string;
  roleCode: string;
  scopes?: ScopeSelectionInput[];
  tenantId?: string | null;
  assignedByUserId?: string | null;
}

export interface UpdateTeamUserInput {
  fullName?: string;
  password?: string;
  roleCode?: string;
  isActive?: boolean;
  scopes?: ScopeSelectionInput[];
  assignedByUserId?: string | null;
}

export class UsersService {
  private async isUserSuperAdmin(userId: string): Promise<boolean> {
    const r = await pool.query(
      `SELECT 1 FROM user_role_assignments ura
       JOIN roles ro ON ro.id = ura.role_id
       WHERE ura.user_id = $1 AND ro.code = 'SUPER_ADMIN' LIMIT 1`,
      [userId]
    );
    return (r.rowCount || 0) > 0;
  }

  private async replaceUserScopes(client: any, userId: string, roleCode: string, scopes?: ScopeSelectionInput[]) {
    if (roleCode === 'SUPER_ADMIN') return;
    await client.query(`DELETE FROM user_scopes WHERE user_id = $1`, [userId]);
    if (!scopes || scopes.length === 0) return;

    const accessLevel =
      roleCode === 'ADMIN' ? 'FULL' : roleCode === 'AUDITOR' || roleCode === 'READ_ONLY' ? 'READ_ONLY' : 'READ_WRITE';

    const compRows = (await client.query(`SELECT id, code FROM companies`)).rows;
    const catRows = (await client.query(`SELECT id, company_id, code FROM categories`)).rows;

    const compByCode = new Map<string, string>(compRows.map((c: any) => [String(c.code).toUpperCase(), c.id]));

    for (const s of scopes) {
      const compCode = String(s.companyCode || '').toUpperCase();
      if (compCode === 'ALL') {
        await client.query(
          `INSERT INTO user_scopes (user_id, company_id, category_id, access_level) VALUES ($1, NULL, NULL, $2)`,
          [userId, accessLevel]
        );
        continue;
      }

      const compId = compByCode.get(compCode);
      if (!compId) continue;

      const cats = Array.isArray(s.categoryCodes) ? s.categoryCodes.filter(Boolean) : [];
      if (cats.length === 0) {
        await client.query(
          `INSERT INTO user_scopes (user_id, company_id, category_id, access_level) VALUES ($1, $2, NULL, $3)`,
          [userId, compId, accessLevel]
        );
      } else {
        for (const rawCat of cats) {
          const dbCode = toDbCategoryCode(rawCat);
          const matchedCat = catRows.find(
            (c: any) =>
              c.company_id === compId &&
              (String(c.code).toLowerCase() === String(dbCode).toLowerCase() ||
                String(c.code).toLowerCase() === String(rawCat).toLowerCase())
          );
          if (matchedCat) {
            await client.query(
              `INSERT INTO user_scopes (user_id, company_id, category_id, access_level) VALUES ($1, $2, $3, $4)`,
              [userId, compId, matchedCat.id, accessLevel]
            );
          }
        }
      }
    }
  }

  /**
   * List all user accounts with assigned RBAC roles, company/category scopes & role/workspace catalog
   */
  async listUsersAndRoles() {
    const [usersRes, rolesRes, scopesRes, catalogRes] = await Promise.all([
      pool.query(`
        SELECT
          u.id,
          u.full_name AS "fullName",
          u.email,
          u.is_active AS "isActive",
          u.last_login_at AS "lastLoginAt",
          u.created_at AS "createdAt",
          coalesce(r.code, 'READ_ONLY') AS "roleCode",
          coalesce(r.name, 'Read Only Viewer') AS "roleName"
        FROM user_accounts u
        LEFT JOIN LATERAL (
          SELECT r2.code, r2.name
          FROM user_role_assignments ura
          JOIN roles r2 ON r2.id = ura.role_id
          WHERE ura.user_id = u.id
          ORDER BY ura.assigned_at DESC
          LIMIT 1
        ) r ON TRUE
        ORDER BY
          CASE WHEN coalesce(r.code, '') = 'SUPER_ADMIN' THEN 0 ELSE 1 END,
          u.created_at ASC
      `),
      pool.query(`
        SELECT
          r.id,
          r.code,
          r.name,
          r.description,
          r.is_system_role AS "isSystemRole",
          count(DISTINCT ura.user_id)::int AS "memberCount"
        FROM roles r
        LEFT JOIN user_role_assignments ura ON ura.role_id = r.id
        GROUP BY r.id, r.code, r.name, r.description, r.is_system_role
        ORDER BY
          CASE r.code
            WHEN 'SUPER_ADMIN' THEN 1
            WHEN 'ADMIN' THEN 2
            WHEN 'MANAGER' THEN 3
            WHEN 'AGENT' THEN 4
            WHEN 'AUDITOR' THEN 5
            WHEN 'READ_ONLY' THEN 6
            ELSE 9
          END
      `),
      pool.query(`
        SELECT
          us.user_id AS "userId",
          us.company_id AS "companyId",
          c.code AS "companyCode",
          c.name AS "companyName",
          us.category_id AS "categoryId",
          cat.code AS "categoryCode",
          cat.name AS "categoryName",
          us.access_level AS "accessLevel"
        FROM user_scopes us
        LEFT JOIN companies c ON c.id = us.company_id
        LEFT JOIN categories cat ON cat.id = us.category_id
      `),
      pool.query(`
        SELECT
          c.id AS "companyId",
          c.code AS "companyCode",
          c.name AS "companyName",
          cat.id AS "categoryId",
          cat.code AS "categoryCode",
          cat.name AS "categoryName"
        FROM companies c
        LEFT JOIN categories cat ON cat.company_id = c.id
        ORDER BY c.name, cat.name
      `),
    ]);

    const scopesByUser = new Map<string, any[]>();
    for (const s of scopesRes.rows) {
      const list = scopesByUser.get(s.userId) || [];
      list.push({
        companyId: s.companyId,
        companyCode: s.companyCode || null,
        companyName: s.companyName || null,
        categoryId: s.categoryId,
        categoryCode: s.categoryCode || null,
        uiCategoryCode: toUiCategoryCode(s.categoryCode),
        categoryName: s.categoryName || null,
        accessLevel: s.accessLevel,
      });
      scopesByUser.set(s.userId, list);
    }

    const users = usersRes.rows.map((u) => ({
      ...u,
      isProtectedOwner: u.roleCode === 'SUPER_ADMIN',
      scopes: scopesByUser.get(u.id) || [],
    }));

    return {
      users,
      roles: rolesRes.rows,
      catalog: catalogRes.rows.map((r) => ({
        ...r,
        uiCategoryCode: toUiCategoryCode(r.categoryCode),
      })),
    };
  }

  /**
   * Create a new team member in PostgreSQL with hashed password, RBAC role & company/category scopes
   */
  async createUser(input: CreateTeamUserInput) {
    const email = input.email.toLowerCase().trim();
    const fullName = input.fullName.trim();
    const roleCode = input.roleCode.trim().toUpperCase();

    if (roleCode === 'SUPER_ADMIN') {
      throw new ForbiddenError('Only one protected Super Admin account is allowed in the workspace.', 'SUPER_ADMIN_SINGLETON');
    }

    const existing = await pool.query(`SELECT id FROM user_accounts WHERE email = $1 LIMIT 1`, [email]);
    if (existing.rowCount && existing.rowCount > 0) {
      throw new AppError(409, `An account with email "${email}" already exists.`, 'DUPLICATE_EMAIL');
    }

    const roleRes = await pool.query(`SELECT id, code, name FROM roles WHERE code = $1 LIMIT 1`, [roleCode]);
    if (!roleRes.rowCount || roleRes.rowCount === 0) {
      throw new AppError(400, `Role "${roleCode}" does not exist.`, 'INVALID_ROLE');
    }
    const roleRow = roleRes.rows[0];
    const passwordHash = await hashPassword(input.password);

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const insertUser = await client.query(
        `INSERT INTO user_accounts (tenant_id, email, password_hash, full_name, is_active, is_email_verified)
         VALUES ($1, $2, $3, $4, TRUE, TRUE)
         RETURNING id, full_name AS "fullName", email, is_active AS "isActive", last_login_at AS "lastLoginAt", created_at AS "createdAt"`,
        [input.tenantId || null, email, passwordHash, fullName]
      );
      const user = insertUser.rows[0];

      await client.query(
        `INSERT INTO user_role_assignments (user_id, role_id, assigned_by_user_id)
         VALUES ($1, $2, $3)`,
        [user.id, roleRow.id, input.assignedByUserId || null]
      );

      await this.replaceUserScopes(client, user.id, roleCode, input.scopes);

      await client.query('COMMIT');
      await pool.query(
        `INSERT INTO audit_logs (tenant_id, user_id, action, entity_name, entity_id, new_values)
         VALUES ($1, $2, 'USER_CREATED', 'user_accounts', $3, $4)`,
        [
          input.tenantId || null,
          input.assignedByUserId || null,
          user.id,
          JSON.stringify({ email, fullName, roleCode, scopes: input.scopes || [] }),
        ]
      ).catch(() => null);

      return {
        ...user,
        roleCode: roleRow.code,
        roleName: roleRow.name,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Update a team member's name, password, active status, RBAC role, or company/category scopes
   */
  async updateUser(userId: string, actorUserId: string, input: UpdateTeamUserInput) {
    const isTargetOwner = await this.isUserSuperAdmin(userId);
    if (isTargetOwner) {
      if (input.isActive === false) {
        throw new ForbiddenError('The primary Super Admin account cannot be suspended.', 'OWNER_PROTECTED');
      }
      if (input.roleCode && input.roleCode.trim().toUpperCase() !== 'SUPER_ADMIN') {
        throw new ForbiddenError('The primary Super Admin role cannot be downgraded.', 'OWNER_PROTECTED');
      }
      if (input.scopes) {
        throw new ForbiddenError('The primary Super Admin always retains full access to all companies and categories.', 'OWNER_PROTECTED');
      }
    } else if (input.roleCode && input.roleCode.trim().toUpperCase() === 'SUPER_ADMIN') {
      throw new ForbiddenError('Only one protected Super Admin account is allowed in the workspace.', 'SUPER_ADMIN_SINGLETON');
    }

    if (userId === actorUserId && input.isActive === false) {
      throw new AppError(400, 'You cannot suspend your own active session.', 'SELF_SUSPEND_BLOCKED');
    }

    const existing = await pool.query(`SELECT id FROM user_accounts WHERE id = $1 LIMIT 1`, [userId]);
    if (!existing.rowCount || existing.rowCount === 0) {
      throw new AppError(404, 'Team member not found.', 'USER_NOT_FOUND');
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      if (typeof input.fullName === 'string' && input.fullName.trim()) {
        await client.query(
          `UPDATE user_accounts SET full_name = $1, updated_at = NOW() WHERE id = $2`,
          [input.fullName.trim(), userId]
        );
      }
      if (typeof input.password === 'string' && input.password.length >= 6) {
        const newHash = await hashPassword(input.password);
        await client.query(
          `UPDATE user_accounts SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
          [newHash, userId]
        );
      }
      if (typeof input.isActive === 'boolean') {
        await client.query(
          `UPDATE user_accounts SET is_active = $1, updated_at = NOW() WHERE id = $2`,
          [input.isActive, userId]
        );
      }

      let effectiveRole = input.roleCode ? input.roleCode.trim().toUpperCase() : '';
      if (!effectiveRole) {
        const curRoleRes = await client.query(
          `SELECT ro.code FROM user_role_assignments ura JOIN roles ro ON ro.id = ura.role_id WHERE ura.user_id = $1 LIMIT 1`,
          [userId]
        );
        effectiveRole = curRoleRes.rows[0]?.code || 'READ_ONLY';
      }

      if (input.roleCode) {
        const roleRes = await client.query(`SELECT id FROM roles WHERE code = $1 LIMIT 1`, [effectiveRole]);
        if (!roleRes.rowCount || roleRes.rowCount === 0) {
          throw new AppError(400, `Invalid role code "${input.roleCode}".`, 'INVALID_ROLE');
        }
        await client.query(`DELETE FROM user_role_assignments WHERE user_id = $1`, [userId]);
        await client.query(
          `INSERT INTO user_role_assignments (user_id, role_id, assigned_by_user_id) VALUES ($1, $2, $3)`,
          [userId, roleRes.rows[0].id, input.assignedByUserId || null]
        );
      }

      if (input.scopes && !isTargetOwner) {
        await this.replaceUserScopes(client, userId, effectiveRole, input.scopes);
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    const updated = await this.listUsersAndRoles();
    return updated.users.find((u) => u.id === userId) || null;
  }

  /**
   * Remove a team member account cleanly (blocking self-delete & protected Super Admin delete)
   */
  async deleteUser(userId: string, actorUserId: string) {
    if (userId === actorUserId) {
      throw new AppError(400, 'You cannot delete your own active account.', 'SELF_DELETE_BLOCKED');
    }
    if (await this.isUserSuperAdmin(userId)) {
      throw new ForbiddenError('The primary Super Admin account is permanently protected and cannot be deleted.', 'OWNER_PROTECTED');
    }
    const del = await pool.query(`DELETE FROM user_accounts WHERE id = $1 RETURNING id, email`, [userId]);
    if (!del.rowCount || del.rowCount === 0) {
      throw new AppError(404, 'Team member not found.', 'USER_NOT_FOUND');
    }
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, entity_name, entity_id, old_values)
       VALUES ($1, 'USER_DELETED', 'user_accounts', $2, $3)`,
      [actorUserId || null, userId, JSON.stringify({ email: del.rows[0].email })]
    ).catch(() => null);
    return { deleted: true, id: userId };
  }

  /**
   * Unified live governance audit logs from audit_logs + recent sessions + automation executions
   */
  async listAuditLogs() {
    const [auditRes, execRes, sessRes] = await Promise.all([
      pool.query(`
        SELECT
          a.id::text AS id,
          a.action,
          a.entity_name AS "entityType",
          coalesce(a.entity_id, '—') AS "entityId",
          coalesce(u.email, u.full_name, 'SYSTEM') AS "performedBy",
          coalesce(a.ip_address, '127.0.0.1') AS "ipAddress",
          a.new_values AS payload,
          a.created_at AS "createdAt"
        FROM audit_logs a
        LEFT JOIN user_accounts u ON u.id = a.user_id
        ORDER BY a.created_at DESC
        LIMIT 80
      `),
      pool.query(`
        SELECT
          e.id::text AS id,
          'AUTOMATION_' || upper(e.status) AS action,
          'automation_executions' AS "entityType",
          coalesce(w.name, e.workflow_id::text) AS "entityId",
          coalesce(e.input_payload->>'triggeredBy', 'AUTOMATION_ENGINE') AS "performedBy",
          '127.0.0.1' AS "ipAddress",
          jsonb_build_object('triggerEventId', e.trigger_event_id, 'logs', e.execution_logs) AS payload,
          e.started_at AS "createdAt"
        FROM automation_executions e
        LEFT JOIN automation_workflows w ON w.id = e.workflow_id
        ORDER BY e.started_at DESC
        LIMIT 40
      `),
      pool.query(`
        SELECT
          s.id::text AS id,
          'USER_SESSION_ACTIVE' AS action,
          'sessions' AS "entityType",
          coalesce(u.email, s.user_id::text) AS "entityId",
          coalesce(u.email, 'USER') AS "performedBy",
          coalesce(s.ip_address, '127.0.0.1') AS "ipAddress",
          jsonb_build_object('userAgent', s.user_agent, 'expiresAt', s.expires_at) AS payload,
          s.created_at AS "createdAt"
        FROM sessions s
        LEFT JOIN user_accounts u ON u.id = s.user_id
        ORDER BY s.created_at DESC
        LIMIT 25
      `),
    ]);

    const combined = [...auditRes.rows, ...execRes.rows, ...sessRes.rows].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return combined.slice(0, 100);
  }
}

export const usersService = new UsersService();
