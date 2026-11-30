import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { automationService } from './automation.service';
import { requireAuth, requireTenant, requirePermission } from '../../middleware/auth.middleware';

const workflowSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  triggerType: z.enum(['NEW_LEAD', 'PAYMENT_CAPTURED', 'PAYMENT_FAILED', 'REFUND_CREATED', 'STAGE_CHANGED', 'SCHEDULED']),
  triggerConditions: z.record(z.any()).optional(),
  actions: z.array(
    z.object({
      type: z.enum(['TAG_LEAD', 'UPDATE_STAGE', 'SEND_INTERNAL_ALERT', 'WEBHOOK_OUTBOUND']),
      parameters: z.record(z.any()),
    })
  ).min(1),
  status: z.enum(['ACTIVE', 'PAUSED', 'DRAFT']).default('ACTIVE'),
});

export async function automationRoutes(app: FastifyInstance) {
  /**
   * GET /api/v1/automations
   */
  app.get('/api/v1/automations', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const workflows = await automationService.listWorkflows(request.tenantId!);
    return reply.status(200).send({ data: workflows });
  });

  /**
   * POST /api/v1/automations
   */
  app.post('/api/v1/automations', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const parse = workflowSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }

    const created = await automationService.createWorkflow(request.tenantId!, parse.data as any);
    return reply.status(201).send({ success: true, data: created });
  });

  /**
   * GET /api/v1/automations/executions
   */
  app.get('/api/v1/automations/executions', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const query = request.query as { workflowId?: string };
    const logs = await automationService.listExecutions(request.tenantId!, query.workflowId);
    return reply.status(200).send({ data: logs });
  });

  /**
   * GET /api/v1/automations/:id
   */
  app.get('/api/v1/automations/:id', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const wf = await automationService.getWorkflow(request.tenantId!, id);
    return reply.status(200).send({ data: wf });
  });

  /**
   * PATCH /api/v1/automations/:id
   */
  app.patch('/api/v1/automations/:id', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const updated = await automationService.updateWorkflow(request.tenantId!, id, request.body as any);
    return reply.status(200).send({ success: true, data: updated });
  });

  /**
   * DELETE /api/v1/automations/:id
   */
  app.delete('/api/v1/automations/:id', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const result = await automationService.deleteWorkflow(request.tenantId!, id);
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/automations/:id/test-run
   */
  app.post('/api/v1/automations/:id/test-run', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const wf = await automationService.getWorkflow(request.tenantId!, id);
    const results = await automationService.triggerWorkflows(
      request.tenantId!,
      wf.triggerType as any,
      { testRun: true, triggeredBy: request.user?.email, timestamp: new Date().toISOString() },
      `test_run_${Date.now()}`
    );
    return reply.status(200).send({ success: true, results });
  });
}
