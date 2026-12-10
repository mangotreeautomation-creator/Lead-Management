import { FastifyInstance } from 'fastify';
import { journeysService } from './journeys.service';
import { requireAuth } from '../../middleware/auth.middleware';
import { hasGlobalInchVastuAccess, isSuperAdminUser } from '../../utils/scope-access';
import { ForbiddenError } from '../../utils/errors';

const EMPTY_JOURNEYS_RESPONSE = {
  data: [],
  summary: {
    totalJourneys: 0,
    capturedJourneys: 0,
    failedOnlyJourneys: 0,
    recoveredJourneys: 0,
    upgradedJourneys: 0,
    testJourneys: 0,
    grossRevenueInr: 0,
    totalFeeInr: 0,
    totalTaxInr: 0,
    netRevenueInr: 0,
    refundInr: 0,
    totalFailedAttempts: 0,
    aiCalledJourneys: 0,
    aiRecoveredJourneys: 0,
    totalMetaSpendInr: 0,
  },
  dailyTrend: [],
  filterOptions: { funnels: [], languages: [], placements: [], methods: [], property_types: [], attribution_statuses: [], ai_call_statuses: [], ai_call_outcomes: [], campaigns: [], adsets: [], ads: [] },
  pagination: { page: 1, limit: 500, total: 0, totalPages: 1 },
};

const EMPTY_ANALYTICS_RESPONSE = {
  kpis: {
    totalJourneys: 0, capturedJourneys: 0, failedOnlyJourneys: 0, everFailedJourneys: 0,
    recoveredJourneys: 0, upgradedJourneys: 0, grossRevenueInr: 0, netRevenueInr: 0,
    totalFeeInr: 0, totalTaxInr: 0, upgradeRevenueInr: 0, recoveredRevenueInr: 0,
    attributedRevenueInr: 0, metaAttributedJourneys: 0, metaSpendInr: 0, blendedRoas: 0,
  },
  dailySeries: [], campaigns: [], adsets: [], topAds: [], placements: [], funnels: [],
  languages: [], propertyTypes: [], directions: [], methods: [], failureReasons: [],
  hourlyTrend: [], dowSummary: [], attributionMix: [], audienceCohorts: [],
};

export async function journeysRoutes(app: FastifyInstance) {
  /**
   * GET /api/v1/journeys
   * Unified Customer Journeys combining Razorpay Notes/Payments + Meta Ads Insights
   */
  app.get('/api/v1/journeys', { preHandler: [requireAuth] }, async (request, reply) => {
    if (!hasGlobalInchVastuAccess(request.user)) {
      return reply.status(200).send(EMPTY_JOURNEYS_RESPONSE);
    }
    const q = request.query as any;
    const result = await journeysService.listJourneys({
      page: q.page ? parseInt(q.page, 10) : 1,
      limit: q.limit ? parseInt(q.limit, 10) : 10,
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
      sortBy: q.sortBy,
      sortDir: q.sortDir === 'asc' ? 'asc' : 'desc',
    });
    return reply.status(200).send(result);
  });

  /**
   * POST /api/v1/journeys/rebuild
   * Re-correlate raw Razorpay & Meta tables into customer_journeys
   */
  app.post('/api/v1/journeys/rebuild', { preHandler: [requireAuth] }, async (request, reply) => {
    if (!isSuperAdminUser(request.user)) {
      throw new ForbiddenError('Only the Super Admin can trigger full journey rebuilds.');
    }
    const summary = await journeysService.rebuildJourneys();
    return reply.status(200).send({ success: true, ...summary });
  });

  /**
   * GET /api/v1/journeys/analytics
   * Multi-angle ROAS, Campaign, Ad, Funnel, Method, Language, Failure & Hourly analytics
   */
  app.get('/api/v1/journeys/analytics', { preHandler: [requireAuth] }, async (request, reply) => {
    if (!hasGlobalInchVastuAccess(request.user)) {
      return reply.status(200).send(EMPTY_ANALYTICS_RESPONSE);
    }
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
    if (!hasGlobalInchVastuAccess(request.user)) {
      return reply.status(200).send({
        data: [],
        summary: { total_payments: 0, captured_count: 0, failed_count: 0, distinct_orders: 0, gross_captured_inr: 0, total_fee_inr: 0, total_tax_inr: 0, refunded_inr: 0 },
      });
    }
    const q = request.query as any;
    const data = await journeysService.getRawRazorpay({
      status: q.status,
      method: q.method,
      search: q.search,
      excludeTests: q.excludeTests === 'true',
      startDate: q.startDate,
      endDate: q.endDate,
      page: q.page ? parseInt(q.page, 10) : 1,
      limit: q.limit ? parseInt(q.limit, 10) : 10,
    });
    return reply.status(200).send(data);
  });

  /**
   * GET /api/v1/journeys/campaign-overview/:campaignId
   * Full drilldown for a single Meta campaign (KPIs, daily series, adsets, ads, placements, customer journeys)
   */
  app.get('/api/v1/journeys/campaign-overview/:campaignId', { preHandler: [requireAuth] }, async (request, reply) => {
    if (!hasGlobalInchVastuAccess(request.user)) {
      return reply.status(200).send({ campaign: null, dailySeries: [], adsets: [], ads: [], placements: [], funnels: [], recentJourneys: [] });
    }
    const { campaignId } = request.params as { campaignId: string };
    const q = request.query as any;
    const overview = await journeysService.getCampaignOverview(campaignId, {
      excludeTests: q.excludeTests !== 'false',
      startDate: q.startDate,
      endDate: q.endDate,
    });
    return reply.status(200).send(overview);
  });

  /**
   * GET /api/v1/journeys/raw-meta
   * All November raw Meta Ads insights rows for Meta Ads module
   */
  app.get('/api/v1/journeys/raw-meta', { preHandler: [requireAuth] }, async (request, reply) => {
    if (!hasGlobalInchVastuAccess(request.user)) {
      return reply.status(200).send({
        data: [],
        summary: { total_rows: 0, distinct_campaigns: 0, distinct_adsets: 0, distinct_ads: 0, total_spend: 0, total_impressions: 0, total_clicks: 0, total_link_clicks: 0 },
      });
    }
    const q = request.query as any;
    const data = await journeysService.getRawMeta({
      search: q.search,
      startDate: q.startDate,
      endDate: q.endDate,
      page: q.page ? parseInt(q.page, 10) : 1,
      limit: q.limit ? parseInt(q.limit, 10) : 10,
    });
    return reply.status(200).send(data);
  });
}
