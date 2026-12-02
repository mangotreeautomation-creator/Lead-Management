import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { groqAgentService } from './groq-agent.service';
import { requireAuth } from '../../middleware/auth.middleware';

const PRIMARY_TENANT_ID = 'd3b07384-d113-4e00-a548-e8fa89b33a59';

const updateConfigSchema = z.object({
  apiKey: z.string().optional(),
  model: z.string().min(2).max(120).optional(),
  isEnabled: z.boolean().optional(),
  replyScope: z.enum(['AUTOMATION_RECIPIENTS_ONLY', 'ALL_INBOUND']).optional(),
  systemPrompt: z.string().min(5).max(4000).optional(),
  temperature: z.number().min(0).max(1.5).optional(),
  includeLiveTelemetry: z.boolean().optional(),
});

const testPromptSchema = z.object({
  apiKey: z.string().optional(),
  model: z.string().optional(),
  prompt: z.string().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']),
        content: z.string(),
      })
    )
    .optional(),
});

const dashboardChatSchema = z.object({
  prompt: z.string().min(1),
  history: z
    .array(
      z.object({
        role: z.enum(['system', 'user', 'assistant']),
        content: z.string(),
      })
    )
    .optional(),
  uiContext: z
    .object({
      companyCode: z.string().optional(),
      companyName: z.string().optional(),
      categories: z.array(z.string()).optional(),
      activeModuleId: z.string().optional(),
      activeModuleLabel: z.string().optional(),
      activeTab: z.string().optional(),
      dateRangeLabel: z.string().optional(),
      userName: z.string().optional(),
      userRole: z.string().optional(),
      isLiveDataWorkspace: z.boolean().optional(),
    })
    .optional(),
});

export async function groqAgentRoutes(app: FastifyInstance) {
  app.get('/api/v1/groq-agent/config', { preHandler: [requireAuth] }, async (request, reply) => {
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const config = await groqAgentService.getPublicConfig(tenantId);
    const configuredPhones = Array.from(await groqAgentService.getAutomationConfiguredPhones(tenantId));
    return reply.status(200).send({ success: true, data: config, automationPhonesCount: configuredPhones.length });
  });

  app.put('/api/v1/groq-agent/config', { preHandler: [requireAuth] }, async (request, reply) => {
    const parse = updateConfigSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const updated = await groqAgentService.upsertConfig(tenantId, parse.data);
    return reply.status(200).send({ success: true, data: updated });
  });

  app.post('/api/v1/groq-agent/test', { preHandler: [requireAuth] }, async (request, reply) => {
    const parse = testPromptSchema.safeParse(request.body || {});
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const result = await groqAgentService.testConnection(tenantId, parse.data);
    return reply.status(200).send(result);
  });

  app.post('/api/v1/groq-agent/dashboard-chat', { preHandler: [requireAuth] }, async (request, reply) => {
    const parse = dashboardChatSchema.safeParse(request.body || {});
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const result = await groqAgentService.dashboardCopilotChat(tenantId, parse.data);
    return reply.status(200).send(result);
  });
}
