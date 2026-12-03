import { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { usersService } from './users.service';
import { requireAuth } from '../../middleware/auth.middleware';
import { ForbiddenError } from '../../utils/errors';

const scopeSchema = z.object({
  companyCode: z.string().min(2).max(60),
  categoryCodes: z.array(z.string().min(1).max(60)).optional(),
});

const createUserSchema = z.object({
  fullName: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  roleCode: z.string().min(2).max(50),
  scopes: z.array(scopeSchema).optional(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  password: z.string().min(6).max(100).optional(),
  roleCode: z.string().min(2).max(50).optional(),
  isActive: z.boolean().optional(),
  scopes: z.array(scopeSchema).optional(),
});

function assertTeamManager(request: FastifyRequest) {
  const roles = request.user?.roles || [];
  if (!roles.includes('SUPER_ADMIN') && !roles.includes('ADMIN')) {
    throw new ForbiddenError('Only Super Admin or Company Administrators can manage team access.');
  }
}

export async function usersRoutes(app: FastifyInstance) {
  app.get('/api/v1/users', { preHandler: [requireAuth] }, async (request) => {
    assertTeamManager(request);
    const data = await usersService.listUsersAndRoles();
    return { success: true, ...data };
  });

  app.post('/api/v1/users', { preHandler: [requireAuth] }, async (request, reply) => {
    assertTeamManager(request);
    const parsed = createUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: parsed.error.issues[0]?.message || 'Invalid user payload',
      });
    }
    const created = await usersService.createUser({
      ...parsed.data,
      tenantId: request.tenantId || null,
      assignedByUserId: request.user?.id || null,
    });
    return reply.status(201).send({ success: true, user: created });
  });

  app.patch('/api/v1/users/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    assertTeamManager(request);
    const { id } = request.params as { id: string };
    const parsed = updateUserSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: parsed.error.issues[0]?.message || 'Invalid update payload',
      });
    }
    const updated = await usersService.updateUser(id, request.user?.id || '', {
      ...parsed.data,
      assignedByUserId: request.user?.id || null,
    });
    return reply.status(200).send({ success: true, user: updated });
  });

  app.delete('/api/v1/users/:id', { preHandler: [requireAuth] }, async (request) => {
    assertTeamManager(request);
    const { id } = request.params as { id: string };
    return usersService.deleteUser(id, request.user?.id || '');
  });

  app.get('/api/v1/audit-logs', { preHandler: [requireAuth] }, async (request) => {
    assertTeamManager(request);
    const logs = await usersService.listAuditLogs();
    return { success: true, data: logs };
  });
}
