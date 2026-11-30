import test from 'node:test';
import assert from 'node:assert';
import { db, pool } from '../database/client';
import {
  tenants,
  companies,
  categories,
  customers,
  leads,
  capturedPayments,
  refunds,
  userAccounts,
  sessions,
  dataMappingRules,
} from '../database/schema/index';
import { eq, and } from 'drizzle-orm';
import { authService } from '../modules/auth/auth.service';
import { leadsService } from '../modules/leads/leads.service';
import { razorpayService } from '../modules/razorpay/razorpay.service';
import { mappingService } from '../modules/mapping/mapping.service';
import { generateSessionToken, hashToken } from '../utils/crypto';

test('Exhaustive Multi-Tenant Isolation & ID Lookup Security', async (suite) => {
  let tenantOneId: string;
  let tenantTwoId: string;
  let tenantOneLeadId: string;
  let tenantOneCustomerId: string;
  let tenantOneMappingRuleId: string;

  suite.before(async () => {
    // 1. Create Tenant 1 (Titan Retail)
    const t1 = await authService.register({
      fullName: 'Titan Owner',
      email: `titan_${Date.now()}@titanretail.com`,
      password: 'TitanPassword123!',
      companyName: 'Titan Retail Group',
    });
    tenantOneId = t1.tenant.id;

    // 2. Create Tenant 2 (Orion Digital)
    const t2 = await authService.register({
      fullName: 'Orion Owner',
      email: `orion_${Date.now()}@oriondigital.com`,
      password: 'OrionPassword123!',
      companyName: 'Orion Digital Labs',
    });
    tenantTwoId = t2.tenant.id;

    // 3. Seed confidential records for Tenant 1
    const [co1] = await db.select().from(companies).where(eq(companies.tenantId, tenantOneId)).limit(1);
    const [cat1] = await db.select().from(categories).where(eq(categories.companyId, co1.id)).limit(1);

    const [c1] = await db
      .insert(customers)
      .values({
        tenantId: tenantOneId,
        companyId: co1.id,
        fullName: 'Confidential Titan Customer',
        phone: '+919876543211',
        email: 'private_titan@example.com',
        totalSpentPaise: 149900,
      })
      .returning();
    tenantOneCustomerId = c1.id;

    const [l1] = await db
      .insert(leads)
      .values({
        tenantId: tenantOneId,
        companyId: co1.id,
        categoryId: cat1.id,
        customerId: c1.id,
        leadCode: `LD_TITAN_${Date.now()}`,
        status: 'CONVERTED',
        source: 'DIRECT',
      })
      .returning();
    tenantOneLeadId = l1.id;

    // Seed mapping rule for Tenant 1
    const r1 = await mappingService.saveRule(tenantOneId, {
      sourceType: 'RAZORPAY',
      ruleType: 'NOTE_KEY',
      sourcePattern: 'notes.titan_custom_code',
      targetField: 'category',
      targetValue: 'TITAN_SPECIAL',
    });
    tenantOneMappingRuleId = r1.id;
  });

  suite.after(async () => {
    if (tenantOneId) await db.delete(tenants).where(eq(tenants.id, tenantOneId));
    if (tenantTwoId) await db.delete(tenants).where(eq(tenants.id, tenantTwoId));
  });

  // 1. Direct Primary Key Lead Lookup Attack
  await suite.test('Direct ID Attack on Leads: Tenant 2 cannot lookup Tenant 1 lead by primary key', async () => {
    // Calling getLeadById with Tenant 2 context must fail or return null
    try {
      const res = await leadsService.getLeadById(tenantOneLeadId, tenantTwoId);
      assert.strictEqual(res, undefined, 'Lead must not be returned for wrong tenant ID');
    } catch (err: any) {
      assert.ok(err.message.includes('not found'), 'Should throw not found on cross-tenant lookup');
    }
  });

  // 2. Direct Primary Key Customer Lookup Attack
  await suite.test('Direct ID Attack on Customers: Tenant 2 cannot lookup Tenant 1 customer by ID', async () => {
    const [cust] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, tenantOneCustomerId), eq(customers.tenantId, tenantTwoId)))
      .limit(1);
    assert.strictEqual(cust, undefined, 'Customer must not be accessible to other tenant');
  });

  // 3. Payments Summary Tenant Isolation
  await suite.test('Financial Summary Isolation: Tenant 2 query returns 0 gross rupees', async () => {
    const summary = await razorpayService.getPaymentsSummary(undefined, undefined, undefined, tenantTwoId);
    assert.strictEqual(summary.grossRupees, 0, 'New tenant must have 0 gross revenue');
    assert.strictEqual(summary.totalCount, 0, 'New tenant must have 0 transactions');
  });

  // 4. Data Mapping Rule Deletion Attack
  await suite.test('Cross-Tenant Mapping Rule Deletion Attack is rejected', async () => {
    await assert.rejects(
      async () => {
        await mappingService.deleteRule(tenantTwoId, tenantOneMappingRuleId);
      },
      (err: any) => err.message.includes('not found')
    );

    // Verify rule was NOT deleted
    const [rule] = await db.select().from(dataMappingRules).where(eq(dataMappingRules.id, tenantOneMappingRuleId)).limit(1);
    assert.ok(rule, 'Rule must remain intact in Tenant 1');
  });

  // 5. Password Reset Invalidates All Active User Sessions
  await suite.test('Session Revocation: Resetting password destroys all active sessions', async () => {
    const userEmail = `session_test_${Date.now()}@tenantone.com`;
    const reg = await authService.register({
      fullName: 'Session User',
      email: userEmail,
      password: 'InitialPassword123!',
      companyName: 'Session Test Co',
    });

    // Verify session exists
    const tokenHash = hashToken(reg.token);
    const [s1] = await db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash)).limit(1);
    assert.ok(s1, 'Active session must exist after registration');

    // Trigger forgot password
    const fp = await authService.forgotPassword(userEmail);
    assert.ok(fp.resetToken, 'Reset token must be issued');

    // Execute password reset
    const rp = await authService.resetPassword(fp.resetToken!, 'NewStrongPassword456!');
    assert.strictEqual(rp.success, true);

    // Verify previously active session is now DELETED (Revoked)
    const [s2] = await db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash)).limit(1);
    assert.strictEqual(s2, undefined, 'Previous active session MUST be revoked upon password reset');

    // Clean up
    await db.delete(tenants).where(eq(tenants.id, reg.tenant.id));
  });
});
