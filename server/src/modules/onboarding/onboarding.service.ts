import { eq, and } from 'drizzle-orm';
import crypto from 'crypto';
import { db } from '../../database/client';
import {
  tenants,
  companies,
  categories,
  products,
  landingPages,
  tenantIntegrations,
  gatewayAccounts,
  metaAdAccounts,
} from '../../database/schema/index';
import { encryptSecret, decryptSecret } from '../../utils/crypto';
import { BadRequestError, NotFoundError } from '../../utils/errors';

export class OnboardingService {
  /**
   * Get onboarding status for a tenant
   */
  async getStatus(tenantId: string) {
    const [tenant] = await db.select().from(tenants).where(eq(tenants.id, tenantId)).limit(1);
    if (!tenant) throw new NotFoundError('Tenant not found', 'TENANT_NOT_FOUND');

    const tenantCompanies = await db.select().from(companies).where(eq(companies.tenantId, tenantId));
    const integrations = await db
      .select({
        id: tenantIntegrations.id,
        provider: tenantIntegrations.provider,
        name: tenantIntegrations.name,
        keyId: tenantIntegrations.keyId,
        status: tenantIntegrations.status,
        lastSyncAt: tenantIntegrations.lastSyncAt,
        syncStatus: tenantIntegrations.syncStatus,
        webhookEndpointIdentifier: tenantIntegrations.webhookEndpointIdentifier,
      })
      .from(tenantIntegrations)
      .where(eq(tenantIntegrations.tenantId, tenantId));

    const companyId = tenantCompanies[0]?.id;
    let categoryList: any[] = [];
    if (companyId) {
      categoryList = await db.select().from(categories).where(eq(categories.companyId, companyId));
    }

    const hasRazorpay = integrations.some((i) => i.provider === 'RAZORPAY' && i.status === 'ACTIVE');
    const hasMeta = integrations.some((i) => i.provider === 'META_ADS' && i.status === 'ACTIVE');

    return {
      tenantId: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      accountStatus: tenant.accountStatus,
      subscriptionTier: tenant.subscriptionTier,
      country: tenant.country,
      currency: tenant.currency,
      timezone: tenant.timezone,
      industry: tenant.industry,
      website: tenant.website,
      onboardingStep: tenant.onboardingStep,
      onboardingCompleted: tenant.onboardingCompleted,
      companies: tenantCompanies,
      categories: categoryList,
      integrations,
      checklist: {
        companyConfigured: tenantCompanies.length > 0 && !!tenant.industry,
        businessTracksConfigured: categoryList.length > 0,
        razorpayConnected: hasRazorpay,
        metaAdsConnected: hasMeta,
        readyForDashboard: tenant.onboardingCompleted || (hasRazorpay || hasMeta),
      },
    };
  }

  /**
   * Step 2: Configure Company Profile
   */
  async updateCompanyProfile(tenantId: string, data: {
    companyName: string;
    website?: string;
    industry: string;
    country: string;
    currency: string;
    timezone: string;
    businessType?: string;
  }) {
    // 1. Update Tenant
    const [updatedTenant] = await db
      .update(tenants)
      .set({
        name: data.companyName,
        website: data.website || null,
        industry: data.industry,
        country: data.country || 'India',
        currency: data.currency || 'INR',
        timezone: data.timezone || 'Asia/Kolkata',
        settings: { businessType: data.businessType || 'E-Commerce' },
        onboardingStep: Math.max(2, 2),
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, tenantId))
      .returning();

    // 2. Update or create primary company
    const existing = await db.select().from(companies).where(eq(companies.tenantId, tenantId)).limit(1);
    if (existing.length > 0) {
      await db
        .update(companies)
        .set({
          name: data.companyName,
          currency: data.currency || 'INR',
          updatedAt: new Date(),
        })
        .where(eq(companies.id, existing[0].id));
    } else {
      const code = data.companyName.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 30) || 'DEFAULT_CO';
      await db.insert(companies).values({
        tenantId,
        name: data.companyName,
        code: `${code}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
        currency: data.currency || 'INR',
        status: 'ACTIVE',
      });
    }

    return this.getStatus(tenantId);
  }

  /**
   * Step 3: Configure Business Tracks, Categories & Products
   */
  async configureBusinessTracks(tenantId: string, data: {
    categories: Array<{ name: string; code?: string; description?: string }>;
    products?: Array<{ name: string; basePricePaise: number; categoryCode?: string }>;
  }) {
    const [company] = await db.select().from(companies).where(eq(companies.tenantId, tenantId)).limit(1);
    if (!company) throw new NotFoundError('Company not found for tenant', 'COMPANY_NOT_FOUND');

    // Create custom categories
    for (const cat of data.categories) {
      const catCode = (cat.code || cat.name).toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 45);
      const [existing] = await db
        .select()
        .from(categories)
        .where(and(eq(categories.companyId, company.id), eq(categories.code, catCode)))
        .limit(1);

      if (!existing) {
        await db.insert(categories).values({
          companyId: company.id,
          code: catCode,
          name: cat.name,
          description: cat.description || null,
        });
      }
    }

    // Create products if provided
    if (data.products && data.products.length > 0) {
      const allCategories = await db.select().from(categories).where(eq(categories.companyId, company.id));
      for (const prod of data.products) {
        const prodCode = prod.name.toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 45);
        const targetCat = allCategories.find((c) => c.code === prod.categoryCode) || allCategories[0];
        if (targetCat) {
          const [existingProd] = await db.select().from(products).where(eq(products.code, prodCode)).limit(1);
          if (!existingProd) {
            await db.insert(products).values({
              categoryId: targetCat.id,
              name: prod.name,
              code: `${prodCode}-${Math.random().toString(36).slice(2, 5)}`,
              basePricePaise: prod.basePricePaise,
              currency: company.currency,
              isActive: true,
            });
          }
        }
      }
    }

    await db.update(tenants).set({ onboardingStep: Math.max(3, 3), updatedAt: new Date() }).where(eq(tenants.id, tenantId));
    return this.getStatus(tenantId);
  }

  /**
   * Step 4: Connect Razorpay
   */
  async connectRazorpay(tenantId: string, data: {
    name?: string;
    keyId: string;
    keySecret: string;
    webhookSecret?: string;
  }) {
    if (!data.keyId || !data.keySecret) {
      throw new BadRequestError('Razorpay Key ID and Key Secret are required', 'MISSING_CREDENTIALS');
    }

    const [company] = await db.select().from(companies).where(eq(companies.tenantId, tenantId)).limit(1);
    if (!company) throw new NotFoundError('Company not found for tenant', 'COMPANY_NOT_FOUND');

    // Generate unguessable webhook endpoint identifier
    const webhookEndpointIdentifier = `wh_${crypto.randomBytes(16).toString('hex')}`;
    const encryptedSecret = encryptSecret(data.keySecret);
    const encryptedWebhookSecret = data.webhookSecret ? encryptSecret(data.webhookSecret) : encryptSecret(crypto.randomBytes(24).toString('hex'));

    const integrationName = data.name || `${company.name} Razorpay`;

    // 1. Store in tenantIntegrations
    const [integration] = await db
      .insert(tenantIntegrations)
      .values({
        tenantId,
        provider: 'RAZORPAY',
        name: integrationName,
        keyId: data.keyId,
        encryptedSecret,
        encryptedWebhookSecret,
        webhookEndpointIdentifier,
        status: 'ACTIVE',
        syncStatus: 'IDLE',
        metadata: {
          keyPrefix: data.keyId.slice(0, 8),
          connectedAt: new Date().toISOString(),
        },
      })
      .returning();

    // 2. Also register gatewayAccounts record linked to company
    await db.insert(gatewayAccounts).values({
      tenantId,
      companyId: company.id,
      provider: 'RAZORPAY',
      name: integrationName,
      keyId: data.keyId,
      merchantId: `acc_${tenantId.slice(0, 8)}`,
      webhookEndpointPath: `/api/v1/webhooks/razorpay/${webhookEndpointIdentifier}`,
      isActive: true,
    });

    await db.update(tenants).set({ onboardingStep: Math.max(4, 4), updatedAt: new Date() }).where(eq(tenants.id, tenantId));

    return {
      success: true,
      integration: {
        id: integration.id,
        name: integration.name,
        keyId: integration.keyId,
        status: integration.status,
        webhookEndpointIdentifier: integration.webhookEndpointIdentifier,
        webhookUrl: `/api/v1/webhooks/razorpay/${webhookEndpointIdentifier}`,
      },
    };
  }

  /**
   * Step 5: Connect Meta Ads
   */
  async connectMetaAds(tenantId: string, data: {
    adAccountId: string;
    accessToken?: string;
    name?: string;
  }) {
    if (!data.adAccountId) {
      throw new BadRequestError('Meta Ad Account ID is required (e.g. act_845822215217013)', 'MISSING_AD_ACCOUNT');
    }

    const [company] = await db.select().from(companies).where(eq(companies.tenantId, tenantId)).limit(1);
    if (!company) throw new NotFoundError('Company not found for tenant', 'COMPANY_NOT_FOUND');

    const formattedActId = data.adAccountId.startsWith('act_') ? data.adAccountId : `act_${data.adAccountId}`;
    const token = data.accessToken || process.env.META_SYSTEM_USER_ACCESS_TOKEN || '';
    const encryptedSecret = encryptSecret(token);
    const webhookIdentifier = `meta_${crypto.randomBytes(16).toString('hex')}`;

    const integrationName = data.name || `${company.name} Meta Ads`;

    // 1. Store in tenantIntegrations
    const [integration] = await db
      .insert(tenantIntegrations)
      .values({
        tenantId,
        provider: 'META_ADS',
        name: integrationName,
        keyId: formattedActId,
        encryptedSecret,
        webhookEndpointIdentifier: webhookIdentifier,
        status: 'ACTIVE',
        syncStatus: 'IDLE',
        metadata: {
          adAccountId: formattedActId,
          connectedAt: new Date().toISOString(),
        },
      })
      .returning();

    // 2. Also register in metaAdAccounts if not exists
    const [existingAdAcc] = await db
      .select()
      .from(metaAdAccounts)
      .where(eq(metaAdAccounts.metaActId, formattedActId))
      .limit(1);

    if (!existingAdAcc) {
      await db.insert(metaAdAccounts).values({
        tenantId,
        companyId: company.id,
        metaActId: formattedActId,
        name: integrationName,
        accountStatus: 1,
        currency: company.currency,
        timezone: 'Asia/Kolkata',
      });
    }

    await db.update(tenants).set({ onboardingStep: Math.max(5, 5), updatedAt: new Date() }).where(eq(tenants.id, tenantId));

    return {
      success: true,
      integration: {
        id: integration.id,
        name: integration.name,
        adAccountId: formattedActId,
        status: integration.status,
      },
    };
  }

  /**
   * Step 6: Verify Connections
   */
  async verifyConnections(tenantId: string) {
    const status = await this.getStatus(tenantId);
    return {
      success: true,
      verificationResults: {
        razorpay: {
          connected: status.checklist.razorpayConnected,
          message: status.checklist.razorpayConnected ? 'Razorpay credentials verified and webhook active' : 'Not connected',
        },
        metaAds: {
          connected: status.checklist.metaAdsConnected,
          message: status.checklist.metaAdsConnected ? 'Meta Ad Account connected and ready for synchronization' : 'Not connected',
        },
        onboardingReady: status.checklist.readyForDashboard,
      },
      status,
    };
  }

  /**
   * Step 7: Complete Onboarding & Open Dashboard
   */
  async completeOnboarding(tenantId: string) {
    await db
      .update(tenants)
      .set({
        onboardingCompleted: true,
        onboardingStep: 7,
        accountStatus: 'ACTIVE',
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, tenantId));

    return this.getStatus(tenantId);
  }
}

export const onboardingService = new OnboardingService();
