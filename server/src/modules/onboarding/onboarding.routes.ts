import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { onboardingService } from './onboarding.service';
import { requireAuth, requireTenant } from '../../middleware/auth.middleware';

const companyProfileSchema = z.object({
  companyName: z.string().min(2),
  website: z.string().url().optional().or(z.literal('')),
  industry: z.string().min(2),
  country: z.string().default('India'),
  currency: z.string().default('INR'),
  timezone: z.string().default('Asia/Kolkata'),
  businessType: z.string().optional(),
});

const businessTracksSchema = z.object({
  categories: z.array(
    z.object({
      name: z.string().min(2),
      code: z.string().optional(),
      description: z.string().optional(),
    })
  ).min(1),
  products: z.array(
    z.object({
      name: z.string().min(2),
      basePricePaise: z.number().default(0),
      categoryCode: z.string().optional(),
    })
  ).optional(),
});

const razorpayConnectSchema = z.object({
  keyId: z.string().min(5),
  keySecret: z.string().min(5),
  webhookSecret: z.string().optional(),
  name: z.string().optional(),
});

const metaAdsConnectSchema = z.object({
  adAccountId: z.string().min(5),
  accessToken: z.string().optional(),
  name: z.string().optional(),
});

export async function onboardingRoutes(app: FastifyInstance) {
  /**
   * GET /api/v1/onboarding/status
   */
  app.get('/api/v1/onboarding/status', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const status = await onboardingService.getStatus(request.tenantId!);
    return reply.status(200).send({ success: true, status });
  });

  /**
   * POST /api/v1/onboarding/company
   */
  app.post('/api/v1/onboarding/company', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const parse = companyProfileSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const result = await onboardingService.updateCompanyProfile(request.tenantId!, parse.data as any);
    return reply.status(200).send({ success: true, result });
  });

  /**
   * POST /api/v1/onboarding/business-tracks
   */
  app.post('/api/v1/onboarding/business-tracks', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const parse = businessTracksSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const result = await onboardingService.configureBusinessTracks(request.tenantId!, parse.data);
    return reply.status(200).send({ success: true, result });
  });

  /**
   * POST /api/v1/onboarding/integrations/razorpay
   */
  app.post('/api/v1/onboarding/integrations/razorpay', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const parse = razorpayConnectSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const result = await onboardingService.connectRazorpay(request.tenantId!, parse.data);
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/onboarding/integrations/meta
   */
  app.post('/api/v1/onboarding/integrations/meta', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const parse = metaAdsConnectSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({ error: 'Validation Error', details: parse.error.format() });
    }
    const result = await onboardingService.connectMetaAds(request.tenantId!, parse.data);
    return reply.status(200).send(result);
  });

  /**
   * GET /api/v1/onboarding/verify-connections
   */
  app.get('/api/v1/onboarding/verify-connections', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const result = await onboardingService.verifyConnections(request.tenantId!);
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/onboarding/complete
   */
  app.post('/api/v1/onboarding/complete', { preHandler: [requireAuth, requireTenant] }, async (request, reply) => {
    const result = await onboardingService.completeOnboarding(request.tenantId!);
    return reply.status(200).send({ success: true, result });
  });
}
