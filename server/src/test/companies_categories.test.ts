import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../database/client';
import { tenants, companies, categories, userAccounts, roles, userRoleAssignments } from '../database/schema/index';
import { companiesService } from '../modules/companies/companies.service';
import { eq } from 'drizzle-orm';

test('Multi-Company & Category Management Integration Suite', async (t) => {
  // 1. Primary Tenant Verification
  const [primaryTenant] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.id, 'd3b07384-d113-4e00-a548-e8fa89b33a59'))
    .limit(1);

  assert.ok(primaryTenant, 'Primary tenant must exist in database');

  await t.test('1. List existing companies for primary tenant', async () => {
    const list = await companiesService.getCompanies(primaryTenant.id);
    assert.ok(list.length >= 3, 'Must have at least 3 companies');
    const codes = list.map((c) => c.code);
    assert.ok(codes.includes('GLOBALINCH'), 'GLOBALINCH must exist');
    assert.ok(codes.includes('MANGO_TREE'), 'MANGO_TREE must exist');
    assert.ok(codes.includes('VASTU_SHIKHAR'), 'VASTU_SHIKHAR must exist');
  });

  let createdCompanyId: string = '';
  await t.test('2. Create a new company under the same account with rich metadata', async () => {
    const newComp = await companiesService.createCompany(primaryTenant.id, {
      name: 'Titan Strategic Ventures LLP',
      displayName: 'Titan Ventures',
      industry: 'Enterprise Software',
      businessType: 'LLP',
      website: 'https://titanventures.example.com',
      businessEmail: 'contact@titanventures.example.com',
      contactNumber: '+919876543210',
      country: 'India',
      state: 'Maharashtra',
      city: 'Mumbai',
      currency: 'INR',
      description: 'Strategic SaaS enterprise testing company',
    });

    assert.ok(newComp.id, 'Created company must have UUID');
    assert.equal(newComp.name, 'Titan Strategic Ventures LLP');
    assert.equal(newComp.tenantId, primaryTenant.id);
    assert.equal((newComp.metadata as any)?.displayName, 'Titan Ventures');
    createdCompanyId = newComp.id;
  });

  let createdCategoryId: string = '';
  await t.test('3. Create and list custom categories under newly created company', async () => {
    assert.ok(createdCompanyId, 'Must have created company ID');

    const cat = await companiesService.createCategory(createdCompanyId, primaryTenant.id, {
      name: 'Vedic Astrology Consultation',
      description: 'Personalized Kundali and chart reading services',
      categoryType: 'Consultancy',
      icon: 'sparkles',
    });

    assert.ok(cat.id, 'Category must have UUID');
    assert.equal(cat.companyId, createdCompanyId);
    assert.equal(cat.name, 'Vedic Astrology Consultation');
    assert.equal((cat.metadata as any)?.categoryType, 'Consultancy');
    createdCategoryId = cat.id;

    const allCats = await companiesService.getCategories(createdCompanyId, primaryTenant.id);
    assert.ok(allCats.length >= 2, 'Must have default operational category plus newly added category');
  });

  await t.test('4. Update company and category details', async () => {
    assert.ok(createdCompanyId);
    assert.ok(createdCategoryId);

    const updatedComp = await companiesService.updateCompany(createdCompanyId, primaryTenant.id, {
      displayName: 'Titan Ventures Global',
      taxId: '27AABCT1234F1Z5',
    });
    assert.equal((updatedComp.metadata as any)?.displayName, 'Titan Ventures Global');
    assert.equal(updatedComp.taxId, '27AABCT1234F1Z5');

    const updatedCat = await companiesService.updateCategory(createdCategoryId, primaryTenant.id, {
      description: 'Updated comprehensive astrological consultation',
    });
    assert.equal(updatedCat.description, 'Updated comprehensive astrological consultation');
  });

  await t.test('5. Strict Tenant Isolation on Companies and Categories', async () => {
    // Create an independent Tenant 2
    const [tenant2] = await db
      .insert(tenants)
      .values({
        name: 'Isolated Corporation Inc',
        slug: `iso_corp_${Date.now()}`,
        currency: 'USD',
      })
      .returning();

    // Tenant 2 must NOT be able to view Tenant 1's company
    await assert.rejects(
      async () => {
        await companiesService.getCompanyById(createdCompanyId, tenant2.id);
      },
      (err: any) => err.status === 404,
      'Tenant 2 must be rejected with 404 when querying Tenant 1 company'
    );

    // Tenant 2 must NOT be able to create a category under Tenant 1's company
    await assert.rejects(
      async () => {
        await companiesService.createCategory(createdCompanyId, tenant2.id, {
          name: 'Malicious Category Infiltration',
        });
      },
      (err: any) => err.status === 404,
      'Tenant 2 must not be able to insert categories into Tenant 1 company'
    );

    // Cleanup Tenant 2
    await db.delete(tenants).where(eq(tenants.id, tenant2.id));
  });

  // Cleanup created test company (it has 0 leads, so clean deletion works)
  await t.test('6. Clean deletion of test company with zero records', async () => {
    const delResult = await companiesService.deleteCompany(createdCompanyId, primaryTenant.id);
    assert.equal(delResult.action, 'DELETED');
  });
});
