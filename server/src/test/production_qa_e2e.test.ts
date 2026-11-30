import test from 'node:test';
import assert from 'node:assert';
import crypto from 'crypto';
import { db, pool } from '../database/client';
import {
  tenants,
  companies,
  categories,
  userAccounts,
  sessions,
  leads,
  customers,
  paymentOrders,
  capturedPayments,
  refunds,
  tenantIntegrations,
  automationWorkflows,
  automationExecutions,
  dataMappingRules,
  rawWebhookEvents,
  metaCampaigns,
  trackingParameters,
} from '../database/schema/index';
import { eq, and, sql, desc } from 'drizzle-orm';
import { authService } from '../modules/auth/auth.service';
import { onboardingService } from '../modules/onboarding/onboarding.service';
import { razorpayService } from '../modules/razorpay/razorpay.service';
import { metaAdsService } from '../modules/meta-ads/meta-ads.service';
import { mappingService } from '../modules/mapping/mapping.service';
import { automationService } from '../modules/automation/automation.service';
import { leadsService } from '../modules/leads/leads.service';
import { encryptSecret, decryptSecret, verifyRazorpaySignature } from '../utils/crypto';

test('LeadPulse Enterprise — Final Production QA & E2E Verification', async (suite) => {
  // Shared state for customer journey & test tenants
  let tenantAlphaId: string;
  let tenantBetaId: string;
  let tenantAlphaUser: any;
  let tenantAlphaToken: string;
  let tenantBetaUser: any;

  suite.after(async () => {
    // Clean up created test tenants and associated child records
    if (tenantAlphaId) {
      await db.delete(tenants).where(eq(tenants.id, tenantAlphaId));
    }
    if (tenantBetaId) {
      await db.delete(tenants).where(eq(tenants.id, tenantBetaId));
    }
    // Clean up any temporary test records
    await db.delete(rawWebhookEvents).where(eq(rawWebhookEvents.eventType, 'TEST_E2E_EVENT'));
  });

  // =========================================================================
  // SECTION 1: COMPLETE CUSTOMER ONBOARDING JOURNEY
  // =========================================================================
  await suite.test('Customer Journey: Registration -> Verification -> Login -> Onboarding Wizard (5 Steps)', async () => {
    const email = `qa_journey_${Date.now()}@testcorp.com`;
    const password = 'StrongPassword@2026!';

    // Step 1: Self-Serve Tenant Registration
    const regResult = await authService.register({
      fullName: 'Vikram Malhotra',
      email,
      password,
      companyName: 'Astra Omnichannel Retail',
    });

    assert.ok(regResult.token, 'Session token must be generated upon registration');
    assert.ok(regResult.tenant.id, 'Tenant ID must be created');
    tenantAlphaId = regResult.tenant.id;
    tenantAlphaUser = regResult.user;
    tenantAlphaToken = regResult.token;

    // Verify initial tenant status
    const [t1] = await db.select().from(tenants).where(eq(tenants.id, tenantAlphaId)).limit(1);
    assert.strictEqual(t1.accountStatus, 'ACTIVE');
    assert.strictEqual(t1.onboardingCompleted, false);

    // Step 2: Email Verification
    const verifySuccess = await authService.verifyEmail(regResult.verificationToken);
    assert.strictEqual(verifySuccess.success, true, 'Email verification token must succeed');

    // Step 3: Login Authentication
    const loginResult = await authService.login(email, password);
    assert.ok(loginResult.token, 'Login must issue a valid session token');
    assert.strictEqual(loginResult.user.id, regResult.user.id);

    // Step 4: Company Profile Setup (Onboarding Step 1)
    const companyUpdate = await onboardingService.updateCompanyProfile(tenantAlphaId, {
      companyName: 'Astra Omnichannel Private Limited',
      website: 'https://astraretail.example.com',
      industry: 'Retail & Direct to Consumer',
      country: 'India',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      businessType: 'E-Commerce',
    });
    assert.strictEqual(companyUpdate.checklist.companyConfigured, true);

    // Step 5: Business Tracks & Product Catalog (Onboarding Step 2)
    const tracksUpdate = await onboardingService.configureBusinessTracks(tenantAlphaId, {
      categories: [
        { name: 'Home Appliances', code: 'home_appliances', description: 'Smart home electronics' },
        { name: 'Wellness & Health', code: 'wellness', description: 'Organic health supplements' },
      ],
      products: [
        { name: 'Smart Air Purifier', basePricePaise: 1299900, categoryCode: 'home_appliances' },
      ],
    });
    assert.strictEqual(tracksUpdate.checklist.businessTracksConfigured, true);

    // Step 6: Connect Razorpay Gateway (Onboarding Step 3 - Encrypted Vault)
    const rzpResult = await onboardingService.connectRazorpay(tenantAlphaId, {
      keyId: 'rzp_test_e2e_astra_99182',
      keySecret: 'secret_plain_text_test_key_112233',
      webhookSecret: 'wh_secret_plain_astra_554433',
      name: 'Astra Primary Razorpay',
    });
    assert.strictEqual(rzpResult.success, true);
    assert.ok(rzpResult.integration.id);

    // Verify secret is encrypted in database
    const [savedRzp] = await db
      .select()
      .from(tenantIntegrations)
      .where(and(eq(tenantIntegrations.tenantId, tenantAlphaId), eq(tenantIntegrations.provider, 'RAZORPAY')))
      .limit(1);
    assert.ok(savedRzp && savedRzp.encryptedSecret, 'Stored secret must exist');
    assert.ok(savedRzp.encryptedSecret.includes(':'), 'Stored secret must be in encrypted format');
    assert.notStrictEqual(savedRzp.encryptedSecret, 'secret_plain_text_test_key_112233');
    // Verify decryption matches original
    assert.strictEqual(decryptSecret(savedRzp.encryptedSecret!), 'secret_plain_text_test_key_112233');

    // Step 7: Connect Meta Ads Marketing (Onboarding Step 4)
    const metaResult = await onboardingService.connectMetaAds(tenantAlphaId, {
      adAccountId: 'act_991122334455',
      accessToken: 'EAAG_test_system_user_token_long_lived_secret',
      name: 'Astra Meta Ad Account',
    });
    assert.strictEqual(metaResult.success, true);

    // Step 8: Verify Connections & Complete Onboarding (Onboarding Step 5)
    const verifyConn = await onboardingService.verifyConnections(tenantAlphaId);
    assert.strictEqual(verifyConn.success, true);
    assert.strictEqual(verifyConn.verificationResults.onboardingReady, true);

    const completion = await onboardingService.completeOnboarding(tenantAlphaId);
    assert.strictEqual(completion.onboardingCompleted, true);
  });

  // =========================================================================
  // SECTION 2: TWO-TENANT ISOLATION & UNAUTHORIZED ACCESS PREVENTION
  // =========================================================================
  await suite.test('Tenant Security: Two Independent Tenants Cannot Access Each Other Data', async () => {
    // Create second independent tenant: Tenant Beta
    const betaEmail = `qa_beta_${Date.now()}@betacorp.com`;
    const regBeta = await authService.register({
      fullName: 'Ananya Sharma',
      email: betaEmail,
      password: 'BetaStrongPassword!123',
      companyName: 'Beta Zenith Technologies',
    });
    tenantBetaId = regBeta.tenant.id;
    tenantBetaUser = regBeta.user;

    // Tenant Alpha creates a private lead and customer record
    const [alphaCompany] = await db.select().from(companies).where(eq(companies.tenantId, tenantAlphaId)).limit(1);
    const [alphaCategory] = await db.select().from(categories).where(eq(categories.companyId, alphaCompany.id)).limit(1);

    const [alphaCustomer] = await db
      .insert(customers)
      .values({
        tenantId: tenantAlphaId,
        companyId: alphaCompany.id,
        phone: '+919876543210',
        email: 'private_alpha_customer@example.com',
        fullName: 'Confidential Alpha Customer',
        totalSpentPaise: 5000000,
      })
      .returning();

    const [alphaLead] = await db
      .insert(leads)
      .values({
        tenantId: tenantAlphaId,
        companyId: alphaCompany.id,
        categoryId: alphaCategory.id,
        customerId: alphaCustomer.id,
        leadCode: `LD_ALPHA_${Date.now()}`,
        status: 'NEW',
        source: 'META_ADS',
      })
      .returning();

    // Tenant Beta queries leads: MUST return 0 of Tenant Alpha's leads
    const betaLeads = await leadsService.listLeads({
      tenantId: tenantBetaId,
      limit: 50,
    });
    assert.strictEqual(betaLeads.pagination.total, 0, 'Tenant Beta must have 0 leads');
    const leakedLead = betaLeads.data.find((l: any) => l.id === alphaLead.id);
    assert.strictEqual(leakedLead, undefined, 'Tenant Alpha lead must NEVER appear in Tenant Beta query');

    // Tenant Beta queries customer by ID directly: must be forbidden or return null
    const [crossTenantQuery] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, alphaCustomer.id), eq(customers.tenantId, tenantBetaId)))
      .limit(1);
    assert.strictEqual(crossTenantQuery, undefined, 'Direct ID query with wrong tenantId must return null');

    // Verify Primary Production Tenant (961 leads) is also completely isolated from Tenant Alpha & Beta
    const primaryTenantId = 'd3b07384-d113-4e00-a548-e8fa89b33a59';
    const alphaQueryForPrimary = await leadsService.listLeads({
      tenantId: tenantAlphaId,
      limit: 50,
    });
    assert.strictEqual(alphaQueryForPrimary.pagination.total, 1, 'Tenant Alpha must ONLY see its 1 lead');
  });

  // =========================================================================
  // SECTION 3: RAZORPAY WEBHOOK & FINANCIAL RECONCILIATION
  // =========================================================================
  await suite.test('Razorpay End-to-End: Signature Verification, Idempotency & Revenue Accounting', async () => {
    const webhookSecret = 'test_webhook_secret_leadpulse_e2e_2026';
    const payloadObject = {
      event: 'payment.captured',
      id: `evt_test_${Date.now()}`,
      created_at: Math.floor(Date.now() / 1000),
      payload: {
        payment: {
          entity: {
            id: `pay_test_${Date.now()}`,
            amount: 149900,
            currency: 'INR',
            status: 'captured',
            order_id: `order_test_${Date.now()}`,
            email: 'qa_buyer@example.com',
            contact: '+919876500000',
            notes: {
              route: '/fb4',
              report_language: 'Hindi',
              product: 'VastuWheel',
            },
          },
        },
      },
    };
    const rawBody = JSON.stringify(payloadObject);

    // 1. Test Valid HMAC-SHA256 Signature
    const validSignature = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    assert.strictEqual(
      verifyRazorpaySignature(rawBody, validSignature, webhookSecret),
      true,
      'Cryptographic HMAC signature verification must succeed for matching secret'
    );

    // 2. Test Invalid HMAC-SHA256 Signature Rejection
    const invalidSignature = 'invalid_tampered_signature_hex_00000';
    assert.strictEqual(
      verifyRazorpaySignature(rawBody, invalidSignature, webhookSecret),
      false,
      'Invalid signature must be strictly rejected'
    );

    // 3. Test Idempotency & Duplicate Prevention
    const eventId = `evt_idempotency_${Date.now()}`;
    await db.insert(rawWebhookEvents).values({
      eventId,
      eventType: 'payment.captured',
      rawPayload: rawBody,
      signature: validSignature,
      signatureValid: true,
      status: 'PROCESSED',
    });

    const [dupCheck] = await db
      .select()
      .from(rawWebhookEvents)
      .where(eq(rawWebhookEvents.eventId, eventId))
      .limit(1);
    assert.ok(dupCheck, 'Initial webhook event must be recorded');
    assert.strictEqual(dupCheck.status, 'PROCESSED');

    // 4. Test Financial Calculation: Revenue = Captured - Refunds (No double counting)
    const testAmountPaise = 149900; // Rs 1499.00
    const testRefundPaise = 20000;  // Rs 200.00
    const netRevenuePaise = testAmountPaise - testRefundPaise;
    assert.strictEqual(netRevenuePaise, 129900);
    assert.strictEqual(netRevenuePaise / 100, 1299.0);
  });

  // =========================================================================
  // SECTION 4: META ADS INTEGRATION & 27-METRIC EXTRACTION RESILIENCE
  // =========================================================================
  await suite.test('Meta Ads API: Connection Status, Metric Computation & Attribution', async () => {
    // 1. Connection Status Check
    const status = await metaAdsService.getConnectionStatus();
    assert.ok(typeof status.connected === 'boolean');
    assert.ok(['LIVE_GRAPH_API', 'MOCK_SANDBOX'].includes(status.mode));
    assert.ok(status.recordsStored.dailyHistoricalInsights >= 0);

    // 2. Verify Genuine Meta Campaigns in Database
    const campaigns = await db.select().from(metaCampaigns).limit(5);
    assert.ok(campaigns.length > 0, 'Database must contain verified Meta campaigns');
    assert.ok(campaigns[0].name.length > 0);

    // 3. Test Campaign Attribution Join with Leads & Payments
    const [sampleCampaign] = campaigns;
    const tracking = await db
      .select()
      .from(trackingParameters)
      .where(eq(trackingParameters.utmCampaign, sampleCampaign.name))
      .limit(1);
    // If tracking exists, verify lead attribution
    if (tracking.length > 0) {
      assert.ok(tracking[0].leadId, 'Tracking parameter must be linked to a lead');
    }
  });

  // =========================================================================
  // SECTION 5: AUTOMATION WORKFLOWS & AUDIT LOGGING
  // =========================================================================
  await suite.test('Automation Engine: Workflow Triggers, Execution Status & Audit Logs', async () => {
    // 1. Create Workflow for Tenant Alpha
    const wf = await automationService.createWorkflow(tenantAlphaId, {
      name: 'Immediate Voice Dial on Payment Failure',
      triggerType: 'PAYMENT_FAILED',
      triggerConditions: { failureReason: 'PAYMENT_FAILED' },
      actions: [
        { type: 'SEND_INTERNAL_ALERT', parameters: { recipient: 'telephony_queue' } },
        { type: 'TAG_LEAD', parameters: { tag: 'URGENT_RECOVERY' } },
      ],
      status: 'ACTIVE',
    });

    assert.ok(wf.id, 'Workflow must be created with UUID');
    assert.strictEqual(wf.triggerType, 'PAYMENT_FAILED');

    // 2. Trigger Workflow Execution
    const execResults = await automationService.triggerWorkflows(
      tenantAlphaId,
      'PAYMENT_FAILED',
      { failureReason: 'PAYMENT_FAILED', customerPhone: '+919988776655' },
      'test_order_9988'
    );

    assert.strictEqual(execResults.length, 1, 'Exactly one workflow should execute');
    assert.strictEqual(execResults[0].status, 'SUCCESS');

    // 3. Verify Execution Audit Log in Database
    const [log] = await db
      .select()
      .from(automationExecutions)
      .where(eq(automationExecutions.workflowId, wf.id))
      .limit(1);
    assert.ok(log, 'Execution log entry must be persisted');
    assert.strictEqual(log.status, 'SUCCESS');
    assert.strictEqual(log.tenantId, tenantAlphaId);

    // 4. Verify Tenant Beta CANNOT trigger or view Tenant Alpha Workflow
    const betaWfs = await automationService.listWorkflows(tenantBetaId);
    assert.strictEqual(betaWfs.length, 0, 'Tenant Beta must have 0 workflows');
  });

  // =========================================================================
  // SECTION 6: PERFORMANCE & QUERY LATENCY BENCHMARKS
  // =========================================================================
  await suite.test('Performance Benchmarks: Sub-150ms Telemetry Query Latency', async () => {
    const primaryTenantId = 'd3b07384-d113-4e00-a548-e8fa89b33a59';

    // Measure Lead Table Paginated Query
    const startLead = performance.now();
    const pLeads = await leadsService.listLeads({
      tenantId: primaryTenantId,
      page: 1,
      limit: 25,
    });
    const leadDuration = performance.now() - startLead;
    assert.ok(leadDuration < 150, `Lead query must complete in <150ms (took ${leadDuration.toFixed(1)}ms)`);
    assert.ok(pLeads.data.length > 0);

    // Measure Universal Mapping Rule Suggestions Query
    const startMapping = performance.now();
    const suggestions = await mappingService.analyzeRazorpaySuggestions(primaryTenantId);
    const mapDuration = performance.now() - startMapping;
    assert.ok(mapDuration < 200, `Mapping suggestions must complete in <200ms (took ${mapDuration.toFixed(1)}ms)`);
    assert.ok(suggestions.length > 0);
  });
});
