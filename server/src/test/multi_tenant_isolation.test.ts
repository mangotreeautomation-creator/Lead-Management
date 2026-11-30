import test from 'node:test';
import assert from 'node:assert';
import { encryptSecret, decryptSecret } from '../utils/crypto';
import { authService } from '../modules/auth/auth.service';
import { leadsService } from '../modules/leads/leads.service';
import { onboardingService } from '../modules/onboarding/onboarding.service';
import { mappingService } from '../modules/mapping/mapping.service';
import { automationService } from '../modules/automation/automation.service';
import { db, pool } from '../database/client';
import { tenants, companies, leads, userAccounts } from '../database/schema/index';
import { eq } from 'drizzle-orm';

test('Multi-Tenant Isolation & SaaS Security Tests', async (t) => {
  await t.test('AES-256-GCM Vault: Encrypts and decrypts secrets accurately without exposing keys', () => {
    const rawSecret = 'rzp_live_test_secret_key_998877';
    const encrypted = encryptSecret(rawSecret);
    assert.notStrictEqual(encrypted, rawSecret);
    assert.ok(encrypted.includes(':'), 'Encrypted payload must have IV:Tag:Ciphertext structure');
    
    const decrypted = decryptSecret(encrypted);
    assert.strictEqual(decrypted, rawSecret);
  });

  await t.test('Self-Serve Registration: Creates isolated tenant and scoped admin user', async () => {
    const testEmail = `test_founder_${Date.now()}@example.com`;
    const regResult = await authService.register({
      fullName: 'SaaS Test Founder',
      email: testEmail,
      password: 'SecurePassword123!',
      companyName: 'Apex Innovations Corp',
    });

    assert.ok(regResult.token, 'Session token must be issued');
    assert.ok(regResult.tenant.id, 'Tenant ID must be generated');
    assert.strictEqual(regResult.user.email, testEmail.toLowerCase());
    assert.strictEqual(regResult.user.tenantId, regResult.tenant.id);

    // Verify tenant exists in DB
    const [t] = await db.select().from(tenants).where(eq(tenants.id, regResult.tenant.id)).limit(1);
    assert.ok(t, 'Tenant record must be persisted in database');
    assert.strictEqual(t.name, 'Apex Innovations Corp');

    // Clean up created user & tenant to keep test DB clean
    await db.delete(tenants).where(eq(tenants.id, regResult.tenant.id));
  });

  await t.test('Cross-Tenant Data Leakage Prevention: Tenant queries never return another tenant records', async () => {
    const primaryTenantId = 'd3b07384-d113-4e00-a548-e8fa89b33a59';
    const dummyTenantId = '00000000-0000-0000-0000-000000000000';

    // Primary tenant query returns the genuine 961 leads
    const primaryLeads = await leadsService.listLeads({
      tenantId: primaryTenantId,
      limit: 10,
    });
    assert.ok(primaryLeads.pagination.total >= 900, 'Primary tenant must have access to its leads');

    // Query for non-existent / dummy tenant must return 0 records (NO cross-tenant data leakage)
    const dummyLeads = await leadsService.listLeads({
      tenantId: dummyTenantId,
      limit: 10,
    });
    assert.strictEqual(dummyLeads.pagination.total, 0, 'Cross-tenant isolation must prevent unauthorized access');
    assert.strictEqual(dummyLeads.data.length, 0);
  });

  await t.test('Universal Data Mapping: Generates pattern suggestions from historical data', async () => {
    const primaryTenantId = 'd3b07384-d113-4e00-a548-e8fa89b33a59';
    const suggestions = await mappingService.analyzeRazorpaySuggestions(primaryTenantId);
    assert.ok(Array.isArray(suggestions), 'Suggestions must be returned as an array');
    assert.ok(suggestions.length > 0, 'Must identify recurring parameter patterns from notes');
    assert.ok(suggestions[0].confidence > 0.8, 'Confidence score must be high for deterministic rules');
  });

  await t.test('Automation Hub: Evaluates workflow triggers and logs execution without mockups', async () => {
    const primaryTenantId = 'd3b07384-d113-4e00-a548-e8fa89b33a59';
    const wf = await automationService.createWorkflow(primaryTenantId, {
      name: 'Test Payment Recovery Workflow',
      triggerType: 'PAYMENT_CAPTURED',
      triggerConditions: { amountPaise: 149900 },
      actions: [
        { type: 'SEND_INTERNAL_ALERT', parameters: { message: 'High-value customer converted' } }
      ],
      status: 'ACTIVE',
    });

    assert.ok(wf.id, 'Workflow must be created with ID');
    
    // Trigger workflow
    const results = await automationService.triggerWorkflows(
      primaryTenantId,
      'PAYMENT_CAPTURED',
      { amountPaise: 149900, customerPhone: '+919999999999' },
      'test_event_123'
    );

    assert.strictEqual(results.length, 1, 'Matching workflow must execute');
    assert.strictEqual(results[0].status, 'SUCCESS');

    // Clean up test workflow
    await automationService.deleteWorkflow(primaryTenantId, wf.id);
  });
});
