import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { mappingService } from './mapping.service';
import { requireAuth, requireTenant } from '../../middleware/auth.middleware';

const createRuleSchema = z.object({
  sourceType: z.enum(['RAZORPAY', 'META_ADS']),
  ruleType: z.enum(['NOTE_KEY', 'DESCRIPTION_MATCH', 'CAMPAIGN_REGEX', 'UTM_MATCH']),
  sourcePattern: z.string().min(1),
  targetField: z.string().min(1),
  targetValue: z.string().min(1),
  confidence: z.number().optional(),
  isApproved: z.boolean().default(true),
});

export async function mappingRoutes(app: FastifyInstance) {
  /**
   * GET /api/v1/mapping/rules
   */
  app.get('/api/v1/mapping/rules', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const rules = await mappingService.listRules(request.tenantId!);
    return reply.status(200).send({ data: rules });
  });

  /**
   * GET /api/v1/mapping/suggestions
   */
  app.get('/api/v1/mapping/suggestions', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const [razorpay, meta] = await Promise.all([
      mappingService.analyzeRazorpaySuggestions(request.tenantId!),
      mappingService.analyzeMetaSuggestions(request.tenantId!),
    ]);

    return reply.status(200).send({
      success: true,
      data: {
        razorpay,
        meta,
        totalSuggestions: razorpay.length + meta.length,
      },
    });
  });

  /**
   * POST /api/v1/mapping/rules
   */
  app.post('/api/v1/mapping/rules', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const parse = createRuleSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }

    const saved = await mappingService.saveRule(request.tenantId!, parse.data);
    return reply.status(201).send({ success: true, data: saved });
  });

  /**
   * DELETE /api/v1/mapping/rules/:id
   */
  app.delete('/api/v1/mapping/rules/:id', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const result = await mappingService.deleteRule(request.tenantId!, id);
    return reply.status(200).send(result);
  });
}
