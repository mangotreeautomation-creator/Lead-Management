import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { baileysService } from './baileys.service';
import { requireAuth } from '../../middleware/auth.middleware';

const PRIMARY_TENANT_ID = 'd3b07384-d113-4e00-a548-e8fa89b33a59';

const sendTestSchema = z.object({
  phone: z.string().min(8),
  message: z.string().min(1).max(4000),
});

export async function baileysRoutes(app: FastifyInstance) {
  app.get('/api/v1/whatsapp-baileys/status', { preHandler: [requireAuth] }, async (request, reply) => {
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const status = await baileysService.getStatus(tenantId);
    return reply.status(200).send({ success: true, data: status });
  });

  app.post('/api/v1/whatsapp-baileys/connect', { preHandler: [requireAuth] }, async (request, reply) => {
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const status = await baileysService.connect(tenantId);
    return reply.status(200).send({ success: true, data: status });
  });

  app.post('/api/v1/whatsapp-baileys/disconnect', { preHandler: [requireAuth] }, async (request, reply) => {
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const status = await baileysService.disconnect(tenantId);
    return reply.status(200).send({ success: true, data: status });
  });

  app.post('/api/v1/whatsapp-baileys/send-test', { preHandler: [requireAuth] }, async (request, reply) => {
    const parse = sendTestSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const tenantId = request.tenantId || PRIMARY_TENANT_ID;
    const res = await baileysService.sendTextMessage(
      tenantId,
      parse.data.phone,
      parse.data.message,
      { senderType: 'HUMAN_AGENT' }
    );
    return reply.status(200).send(res);
  });
}
