import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { automationService } from './automation.service';
import { requireAuth } from '../../middleware/auth.middleware';

const PRIMARY_TENANT_ID = 'd3b07384-d113-4e00-a548-e8fa89b33a59';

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
  companyCode: z.string().optional(),
  categoryCode: z.string().optional(),
});

export async function automationRoutes(app: FastifyInstance) {
  /**
   * GET /api/v1/automations
   */
  app.get('/api/v1/automations', { preHandler: [requireAuth] }, async (request, reply) => {
    const query = (request.query as any) || {};
    const workflows = await automationService.listWorkflows(
      request.tenantId || PRIMARY_TENANT_ID,
      query.companyCode,
      query.categoryCode
    );
    return reply.status(200).send({ data: workflows });
  });

  /**
   * POST /api/v1/automations
   */
  app.post('/api/v1/automations', { preHandler: [requireAuth] }, async (request, reply) => {
    const parse = workflowSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const query = (request.query as any) || {};
    const created = await automationService.createWorkflow(request.tenantId || PRIMARY_TENANT_ID, {
      ...(parse.data as any),
      companyCode: parse.data.companyCode || query.companyCode,
      categoryCode: parse.data.categoryCode || query.categoryCode,
    });
    return reply.status(201).send({ success: true, data: created });
  });

  /**
   * GET /api/v1/automations/executions
   */
  app.get('/api/v1/automations/executions', { preHandler: [requireAuth] }, async (request, reply) => {
    const query = request.query as { workflowId?: string; companyCode?: string; categoryCode?: string };
    const logs = await automationService.listExecutions(
      request.tenantId || PRIMARY_TENANT_ID,
      query.workflowId,
      query.companyCode,
      query.categoryCode
    );
    return reply.status(200).send({ data: logs });
  });

  /**
   * GET /api/v1/automations/:id
   */
  app.get('/api/v1/automations/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const wf = await automationService.getWorkflow(request.tenantId || PRIMARY_TENANT_ID, id);
    return reply.status(200).send({ data: wf });
  });

  /**
   * PATCH /api/v1/automations/:id
   */
  app.patch('/api/v1/automations/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const updated = await automationService.updateWorkflow(request.tenantId || PRIMARY_TENANT_ID, id, request.body as any);
    return reply.status(200).send({ success: true, data: updated });
  });

  /**
   * DELETE /api/v1/automations/:id
   */
  app.delete('/api/v1/automations/:id', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const result = await automationService.deleteWorkflow(request.tenantId || PRIMARY_TENANT_ID, id);
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/automations/:id/test-run
   */
  app.post('/api/v1/automations/:id/test-run', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const execution = await automationService.runWorkflowTest(tenantId, id, request.user?.email);
    return reply.status(200).send({ success: true, data: execution });
  });

  /**
   * POST /api/v1/automations/:id/send-whatsapp
   * Sends the automation workflow template + PDF to WhatsApp numbers via Baileys QR session
   */
  app.post('/api/v1/automations/:id/send-whatsapp', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const body = (request.body || {}) as { customerPhone?: string; customerName?: string; paymentLink?: string };
    const result = await automationService.dispatchWorkflowWhatsApp(tenantId, id, request.user?.email, body);
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/automations/:id/dispatch
   * Unified multi-channel dispatch (Email + PDF via Alfaz@mangotreetech.com + WhatsApp QR + PDF)
   */
  app.post('/api/v1/automations/:id/dispatch', { preHandler: [requireAuth] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const body = (request.body || {}) as { customerPhone?: string; customerName?: string; paymentLink?: string };
    const result = await automationService.dispatchWorkflowChannels(tenantId, id, request.user?.email, body);
    return reply.status(200).send(result);
  });

  /**
   * GET /api/v1/automations/smtp-config & POST /api/v1/automations/smtp-config
   */
  app.get('/api/v1/automations/smtp-config', { preHandler: [requireAuth] }, async (_req, reply) => {
    return reply.status(200).send(automationService.getSmtpPublicStatus());
  });

  app.post('/api/v1/automations/smtp-config', { preHandler: [requireAuth] }, async (request, reply) => {
    const body = (request.body || {}) as { host?: string; port?: number; user?: string; pass?: string };
    const res = await automationService.updateAndVerifySmtp(body);
    return reply.status(200).send(res);
  });
}
