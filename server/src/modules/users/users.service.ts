import { pool } from '../../database/client';
import { hashPassword } from '../../utils/crypto';
import { AppError } from '../../utils/errors';

export interface CreateTeamUserInput {
  fullName: string;
  email: string;
  password: string;
  roleCode: string;
  tenantId?: string | null;
  assignedByUserId?: string | null;
}

export interface UpdateTeamUserInput {
  fullName?: string;
  roleCode?: string;
  isActive?: boolean;
  assignedByUserId?: string | null;
}

export class UsersService {
  /**
   * List all user accounts with assigned RBAC roles and full role catalog
   */
  async listUsersAndRoles() {
    const [usersRes, rolesRes] = await Promise.all([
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
    ]);

    return {
      users: usersRes.rows,
      roles: rolesRes.rows,
    };
  }

  /**
   * Create a new team member in PostgreSQL with hashed password & RBAC role assignment
   */
  async createUser(input: CreateTeamUserInput) {
    const email = input.email.toLowerCase().trim();
    const fullName = input.fullName.trim();
    const roleCode = input.roleCode.trim().toUpperCase();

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

      // Attach company scope automatically to GlobalInch - VastuWheel if exists
      const compRes = await client.query(`SELECT id FROM companies LIMIT 1`);
      if (compRes.rowCount && compRes.rowCount > 0) {
        const accessLevel =
          roleCode === 'SUPER_ADMIN' || roleCode === 'ADMIN'
            ? 'FULL'
            : roleCode === 'AUDITOR' || roleCode === 'READ_ONLY'
              ? 'READ_ONLY'
              : 'READ_WRITE';
        await client.query(
          `INSERT INTO user_scopes (user_id, company_id, access_level) VALUES ($1, $2, $3)`,
          [user.id, compRes.rows[0].id, accessLevel]
        );
      }

      await client.query('COMMIT');
      await pool.query(
        `INSERT INTO audit_logs (tenant_id, user_id, action, entity_name, entity_id, new_values)
         VALUES ($1, $2, 'USER_CREATED', 'user_accounts', $3, $4)`,
        [
          input.tenantId || null,
          input.assignedByUserId || null,
          user.id,
          JSON.stringify({ email, fullName, roleCode }),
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
   * Update a team member's name, active status, or RBAC role
   */
  async updateUser(userId: string, actorUserId: string, input: UpdateTeamUserInput) {
    if (userId === actorUserId && input.isActive === false) {
      throw new AppError(400, 'You cannot suspend your own active Super Admin session.', 'SELF_SUSPEND_BLOCKED');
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
      if (typeof input.isActive === 'boolean') {
        await client.query(
          `UPDATE user_accounts SET is_active = $1, updated_at = NOW() WHERE id = $2`,
          [input.isActive, userId]
        );
      }

      if (input.roleCode) {
        const roleRes = await client.query(`SELECT id FROM roles WHERE code = $1 LIMIT 1`, [
          input.roleCode.trim().toUpperCase(),
        ]);
        if (!roleRes.rowCount || roleRes.rowCount === 0) {
          throw new AppError(400, `Invalid role code "${input.roleCode}".`, 'INVALID_ROLE');
        }
        await client.query(`DELETE FROM user_role_assignments WHERE user_id = $1`, [userId]);
        await client.query(
          `INSERT INTO user_role_assignments (user_id, role_id, assigned_by_user_id) VALUES ($1, $2, $3)`,
          [userId, roleRes.rows[0].id, input.assignedByUserId || null]
        );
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
   * Remove a team member account cleanly (blocking self-delete)
   */
  async deleteUser(userId: string, actorUserId: string) {
    if (userId === actorUserId) {
      throw new AppError(400, 'You cannot delete your own active account.', 'SELF_DELETE_BLOCKED');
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
