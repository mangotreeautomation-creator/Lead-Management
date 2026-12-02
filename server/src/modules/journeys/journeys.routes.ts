import { FastifyInstance } from 'fastify';
import { journeysService } from './journeys.service';
import { requireAuth } from '../../middleware/auth.middleware';

export async function journeysRoutes(app: FastifyInstance) {
  /**
   * GET /api/v1/journeys
   * Unified Customer Journeys combining Razorpay Notes/Payments + Meta Ads Insights
   */
  app.get('/api/v1/journeys', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as any;
    const result = await journeysService.listJourneys({
      page: q.page ? parseInt(q.page, 10) : 1,
      limit: q.limit ? parseInt(q.limit, 10) : 500,
      finalStatus: q.finalStatus,
      recoveredOnly: q.recoveredOnly === 'true',
      upgradeStatus: q.upgradeStatus,
      minFailedCount: q.minFailedCount ? parseInt(q.minFailedCount, 10) : undefined,
      landingFunnel: q.landingFunnel,
      reportLanguage: q.reportLanguage,
      metaCampaignId: q.metaCampaignId,
      metaAdsetId: q.metaAdsetId,
      metaAdId: q.metaAdId,
      placement: q.placement,
      attributionStatus: q.attributionStatus,
      paymentMethod: q.paymentMethod,
      propertyType: q.propertyType,
      aiCallStatus: q.aiCallStatus,
      aiCallOutcome: q.aiCallOutcome,
      excludeTests: q.excludeTests === 'true',
      search: q.search,
      startDate: q.startDate,
      endDate: q.endDate,
    });
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/journeys/rebuild
   * Re-correlate raw Razorpay & Meta tables into customer_journeys
   */
  app.post('/api/v1/journeys/rebuild', { preHandler: [requireAuth] }, async (_request, reply) => {
    const summary = await journeysService.rebuildJourneys();
    return reply.status(200).send({ success: true, ...summary });
  });

  /**
   * GET /api/v1/journeys/analytics
   * Multi-angle ROAS, Campaign, Ad, Funnel, Method, Language, Failure & Hourly analytics
   */
  app.get('/api/v1/journeys/analytics', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as any;
    const analytics = await journeysService.getAnalytics({
      excludeTests: q.excludeTests !== 'false',
      startDate: q.startDate,
      endDate: q.endDate,
    });
    return reply.status(200).send(analytics);
  });

  /**
   * GET /api/v1/journeys/raw-razorpay
   * All November raw Razorpay payments for Gateway Reconciliation module
   */
  app.get('/api/v1/journeys/raw-razorpay', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as any;
    const data = await journeysService.getRawRazorpay({
      status: q.status,
      method: q.method,
      search: q.search,
      excludeTests: q.excludeTests === 'true',
    });
    return reply.status(200).send(data);
  });

  /**
   * GET /api/v1/journeys/raw-meta
   * All November raw Meta Ads insights rows for Meta Ads module
   */
  app.get('/api/v1/journeys/raw-meta', { preHandler: [requireAuth] }, async (request, reply) => {
    const q = request.query as any;
    const data = await journeysService.getRawMeta({
      search: q.search,
    });
    return reply.status(200).send(data);
  });
}
