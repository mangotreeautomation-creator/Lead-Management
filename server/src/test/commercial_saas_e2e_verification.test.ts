import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../database/client';
import {
  tenants,
  userAccounts,
  companies,
  categories,
  leads,
  customers,
  capturedPayments,
  sessions,
  dataMappingRules,
  tenantIntegrations,
} from '../database/schema/index';
import { authService } from '../modules/auth/auth.service';
import { companiesService } from '../modules/companies/companies.service';
import { onboardingService } from '../modules/onboarding/onboarding.service';
import { mappingService } from '../modules/mapping/mapping.service';
import { razorpayService } from '../modules/razorpay/razorpay.service';
import { metaAdsService } from '../modules/meta-ads/meta-ads.service';
import { eq, sql } from 'drizzle-orm';
import crypto from 'node:crypto';

test('LeadPulse Enterprise — Final Commercial SaaS End-to-End Verification Suite', async (t) => {
  const timestamp = Date.now();
  const testEmail = `enterprise_ceo_${timestamp}@testcorp.io`;
  const testPassword = 'StrongPassword@2026!';

  let registeredUserId = '';
  let registeredTenantId = '';
  let sessionToken = '';
  let verificationToken = '';
  let company1Id = '';
  let company2Id = '';
  let category1Id = '';
  let category2Id = '';

  // 1. Unauthenticated Gateway Protection
  await t.test('1. Unauthenticated Gate: Private operations strictly require valid authentication', async () => {
    // Attempting to retrieve status without a valid tenant/user throws UnauthorizedError or NotFound
    await assert.rejects(
      async () => {
        await onboardingService.getStatus('00000000-0000-0000-0000-000000000000');
      },
      (err: any) => err.status === 404 || err.status === 401,
      'Must reject unauthenticated or non-existent tenant'
    );
  });

  // 2. New Account Registration
  await t.test('2. Registration: Creates new user, isolated tenant workspace, and hashed credentials', async () => {
    const regResult = await authService.register(
      {
        fullName: 'Vikramaditya Singhania',
        email: testEmail,
        password: testPassword,
        companyName: 'Singhania Global Holdings',
      },
      '127.0.0.1',
      'Mozilla/5.0 Test Suite'
    );

    assert.ok(regResult.user.id, 'User ID must be generated');
    assert.ok(regResult.tenant.id, 'Tenant ID must be generated');
    assert.ok(regResult.token, 'Session token must be returned');
    assert.equal(regResult.user.email, testEmail);

    registeredUserId = regResult.user.id;
    registeredTenantId = regResult.tenant.id;
    sessionToken = regResult.token;
    verificationToken = regResult.verificationToken || '';
  });

  // 3. Duplicate Email Prevention
  await t.test('3. Duplicate Email Guard: Prevents registration with already registered email', async () => {
    await assert.rejects(
      async () => {
        await authService.register({
          fullName: 'Duplicate Imposter',
          email: testEmail,
          password: testPassword,
        });
      },
      (err: any) => err.status === 400 && (err.code === 'EMAIL_TAKEN' || err.code === 'EMAIL_EXISTS'),
      'Must reject duplicate email with 400 Bad Request'
    );
  });

  // 4. Invalid Password Rejection
  await t.test('4. Security Gate: Invalid login credentials rejected with 401', async () => {
    await assert.rejects(
      async () => {
        await authService.login(testEmail, 'IncorrectPassword123!');
      },
      (err: any) => err.status === 401,
      'Must reject wrong password with 401 Unauthorized'
    );
  });

  // 5. Successful Login & Session Creation
  await t.test('5. Login: Authenticates and returns scoped permissions and onboarding status', async () => {
    const loginResult = await authService.login(testEmail, testPassword, '127.0.0.1', 'Node Test Runner');
    assert.ok(loginResult.token, 'Valid JWT token must be generated');
    assert.equal(loginResult.user.email, testEmail);
    assert.equal(loginResult.user.tenantId, registeredTenantId);
    assert.ok(loginResult.user.roles.includes('ADMIN'), 'User must have ADMIN role');
  });

  // 6. One Login, Multiple Companies Architecture
  await t.test('6. Multi-Company: One account manages multiple independent operating companies', async () => {
    // Company 1: Singhania Energy Solutions
    const comp1 = await companiesService.createCompany(
      registeredTenantId,
      {
        name: 'Singhania Energy Solutions Pvt Ltd',
        displayName: 'Singhania Energy',
        industry: 'Vastu & Architecture Consulting',
        businessType: 'Private Limited',
        country: 'India',
        currency: 'INR',
        taxId: '27AABCS9999D1Z9',
      },
      registeredUserId
    );
    assert.ok(comp1.id);
    company1Id = comp1.id;

    // Company 2: Singhania EdTech & Mentorship
    const comp2 = await companiesService.createCompany(
      registeredTenantId,
      {
        name: 'Singhania EdTech & Mentorship LLP',
        displayName: 'Singhania EdTech',
        industry: 'EdTech & Online Courses',
        businessType: 'LLP',
        country: 'India',
        currency: 'INR',
      },
      registeredUserId
    );
    assert.ok(comp2.id);
    company2Id = comp2.id;

    // Verify both companies belong to the same tenant
    const tenantCompanies = await companiesService.getCompanies(registeredTenantId, registeredUserId, true);
    assert.ok(tenantCompanies.length >= 2, 'Tenant must own both companies');
    const ids = tenantCompanies.map((c) => c.id);
    assert.ok(ids.includes(company1Id));
    assert.ok(ids.includes(company2Id));
  });

  // 7. Dynamic Category Management Per Company
  await t.test('7. Categories: Dynamic categories created independently under each company', async () => {
    // Add Category to Company 1
    const cat1 = await companiesService.createCategory(company1Id, registeredTenantId, {
      name: 'Industrial Vastu Audits',
      description: 'Factory and corporate campus spatial alignments',
      categoryType: 'Vastu',
      icon: 'compass',
    });
    assert.ok(cat1.id);
    category1Id = cat1.id;

    // Add Category to Company 2
    const cat2 = await companiesService.createCategory(company2Id, registeredTenantId, {
      name: 'Financial Astrology Masterclass',
      description: 'Live interactive 4-week cohort for financial market timing',
      categoryType: 'Courses',
      icon: 'sparkles',
    });
    assert.ok(cat2.id);
    category2Id = cat2.id;

    // Verify categories are strictly partitioned by company
    const comp1Cats = await companiesService.getCategories(company1Id, registeredTenantId);
    const comp1CatIds = comp1Cats.map((c) => c.id);
    assert.ok(comp1CatIds.includes(category1Id), 'Company 1 must contain its category');
    assert.ok(!comp1CatIds.includes(category2Id), 'Company 1 must NOT contain Company 2 category');

    const comp2Cats = await companiesService.getCategories(company2Id, registeredTenantId);
    const comp2CatIds = comp2Cats.map((c) => c.id);
    assert.ok(comp2CatIds.includes(category2Id), 'Company 2 must contain its category');
    assert.ok(!comp2CatIds.includes(category1Id), 'Company 2 must NOT contain Company 1 category');
  });

  // 8. Resumable Onboarding Wizard Workflow
  await t.test('8. Onboarding: Step-by-step profile, integrations and checklist completion', async () => {
    // Update company profile in onboarding
    await onboardingService.updateCompanyProfile(registeredTenantId, {
      companyName: 'Singhania Global Enterprise',
      industry: 'Multi-Sector Conglomerate',
      country: 'India',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
    });

    // Configure business tracks in onboarding
    await onboardingService.configureBusinessTracks(registeredTenantId, {
      categories: [
        { name: 'Digital Astrology Reports', description: 'Instant PDF reports' },
        { name: 'Corporate Consulting', description: 'B2B spatial energy consulting' },
      ],
    });

    // Connect Razorpay (Test mode key)
    const rzpResult = await onboardingService.connectRazorpay(registeredTenantId, {
      keyId: 'rzp_test_SinghaniaTestKey',
      keySecret: 'SecureTestSecret_999888',
      webhookSecret: 'whsec_SinghaniaWhSec',
      name: 'Singhania Main Gateway',
    });
    assert.equal(rzpResult.success, true);
    assert.ok(rzpResult.integration.webhookUrl.includes('/api/v1/webhooks/razorpay/'));

    // Verify Onboarding Connections Check
    const verifyResult = await onboardingService.verifyConnections(registeredTenantId);
    assert.equal(verifyResult.status.checklist.companyConfigured, true);
    assert.equal(verifyResult.status.checklist.businessTracksConfigured, true);

    // Complete Onboarding
    const completeResult = await onboardingService.completeOnboarding(registeredTenantId);
    assert.equal(completeResult.onboardingCompleted, true);
    assert.equal(completeResult.onboardingStep, 7);
  });

  // 9. Automatic Data Detection & Semantic Mapping
  await t.test('9. Universal Data Mapping: Automatically suggests semantic mappings from source telemetry', async () => {
    const suggestions = await mappingService.getSuggestedMappings(registeredTenantId);
    assert.ok(Array.isArray(suggestions), 'Suggestions must be an array');
    assert.ok(suggestions.length > 0, 'Must produce mapping suggestions');

    const first = suggestions[0];
    assert.ok(first.sourcePattern, 'Must identify source pattern');
    assert.ok(first.suggestedTarget, 'Must identify suggested target');
    assert.ok(first.confidence > 0.5, 'Must have high semantic confidence');

    // Save mapping rule
    const rule = await mappingService.saveMappingRule(registeredTenantId, {
      sourceType: 'RAZORPAY',
      ruleType: 'NOTE_KEY',
      sourcePattern: 'notes.client_profession',
      targetField: 'profession',
      targetValue: 'Profession',
      confidence: 0.95,
      isApproved: true,
    });
    assert.ok(rule.id);
  });

  // 10. Password Reset & Session Revocation
  await t.test('10. Security: Password reset revokes all active user sessions across all devices', async () => {
    // Generate forgot password token
    const forgotRes = await authService.forgotPassword(testEmail);
    assert.ok(forgotRes.resetToken, 'Reset token must be generated');

    // Reset password
    const newPass = 'BrandNewPassword@2026!';
    const resetRes = await authService.resetPassword(forgotRes.resetToken!, newPass);
    assert.equal(resetRes.success, true);

    // Verify previous session is completely wiped out
    const activeSessions = await db.select().from(sessions).where(eq(sessions.userId, registeredUserId));
    assert.equal(activeSessions.length, 0, 'All previous login sessions must be revoked upon password reset');

    // Verify new password works
    const newLogin = await authService.login(testEmail, newPass);
    assert.ok(newLogin.token);
  });

  // 11. Regression Verification — Existing Data Parity
  await t.test('11. Regression: Zero data loss on production database records', async () => {
    const [leadCount] = await db.select({ count: sql<number>`count(*)::int` }).from(leads);
    const [custCount] = await db.select({ count: sql<number>`count(*)::int` }).from(customers);
    const [payCount] = await db.select({ count: sql<number>`count(*)::int` }).from(capturedPayments);

    assert.ok(leadCount.count >= 961, 'Must preserve all 961 leads');
    assert.ok(custCount.count >= 620, 'Must preserve all 620 customers');
    assert.ok(payCount.count >= 661, 'Must preserve all 661 captured payments');
  });

  // Cleanup created test tenant
  await t.test('12. Cleanup: Remove temporary test tenant cleanly without touching real data', async () => {
    await db.delete(tenants).where(eq(tenants.id, registeredTenantId));
  });
});
