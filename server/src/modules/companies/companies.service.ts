import { eq, and, sql, desc } from 'drizzle-orm';
import { db } from '../../database/client';
import { companies, categories, userScopes, leads, capturedPayments } from '../../database/schema/index';
import { BadRequestError, NotFoundError, ForbiddenError } from '../../utils/errors';

export interface CreateCompanyInput {
  name: string;
  displayName?: string;
  code?: string;
  taxId?: string;
  currency?: string;
  website?: string;
  businessEmail?: string;
  contactNumber?: string;
  country?: string;
  state?: string;
  city?: string;
  timezone?: string;
  industry?: string;
  businessType?: string;
  logoUrl?: string;
  description?: string;
}

export interface UpdateCompanyInput {
  name?: string;
  displayName?: string;
  taxId?: string;
  currency?: string;
  website?: string;
  businessEmail?: string;
  contactNumber?: string;
  country?: string;
  state?: string;
  city?: string;
  timezone?: string;
  industry?: string;
  businessType?: string;
  logoUrl?: string;
  description?: string;
  status?: string;
}

export interface CreateCategoryInput {
  name: string;
  code?: string;
  description?: string;
  icon?: string;
  categoryType?: string;
  defaultCurrency?: string;
  status?: string;
  subCompanyId?: string;
  metadata?: Record<string, any>;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string;
  icon?: string;
  categoryType?: string;
  defaultCurrency?: string;
  status?: string;
}

export class CompaniesService {
  /**
   * List all companies accessible to the tenant
   */
  async getCompanies(tenantId: string, userId?: string, isSuperAdmin: boolean = false) {
    let allowedCompanyIds: string[] | null = null;

    if (!isSuperAdmin && userId) {
      // Check userScopes
      const scopes = await db
        .select({ companyId: userScopes.companyId })
        .from(userScopes)
        .where(eq(userScopes.userId, userId));
      
      const scopedIds = scopes.map((s) => s.companyId).filter((id): id is string => Boolean(id));
      if (scopedIds.length > 0) {
        allowedCompanyIds = scopedIds;
      }
    }

    const allCompanies = await db
      .select()
      .from(companies)
      .where(eq(companies.tenantId, tenantId))
      .orderBy(desc(companies.createdAt));

    const filtered = allowedCompanyIds
      ? allCompanies.filter((c) => allowedCompanyIds!.includes(c.id))
      : allCompanies;

    // Attach category counts and lead counts
    const enriched = await Promise.all(
      filtered.map(async (c) => {
        const cats = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(categories)
          .where(eq(categories.companyId, c.id));

        const leadCount = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(leads)
          .where(and(eq(leads.tenantId, tenantId), eq(leads.companyId, c.id)));

        return {
          ...c,
          categoryCount: cats[0]?.count || 0,
          leadCount: leadCount[0]?.count || 0,
        };
      })
    );

    return enriched;
  }

  /**
   * Get single company by ID
   */
  async getCompanyById(id: string, tenantId: string) {
    const [company] = await db
      .select()
      .from(companies)
      .where(and(eq(companies.id, id), eq(companies.tenantId, tenantId)))
      .limit(1);

    if (!company) {
      throw new NotFoundError('Company not found', 'COMPANY_NOT_FOUND');
    }

    const companyCategories = await db
      .select()
      .from(categories)
      .where(eq(categories.companyId, company.id))
      .orderBy(categories.name);

    return {
      ...company,
      categories: companyCategories,
    };
  }

  /**
   * Create a new company under tenant
   */
  async createCompany(tenantId: string, input: CreateCompanyInput, createdByUserId?: string) {
    if (!input.name || input.name.trim().length < 2) {
      throw new BadRequestError('Company legal name is required (min 2 characters)', 'INVALID_NAME');
    }

    const legalName = input.name.trim();
    const baseCode = input.code?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '_') ||
      legalName.toUpperCase().replace(/[^A-Z0-9]/g, '_').slice(0, 20);

    // Ensure unique code
    let uniqueCode = baseCode;
    let counter = 1;
    while (true) {
      const [existing] = await db.select({ id: companies.id }).from(companies).where(eq(companies.code, uniqueCode)).limit(1);
      if (!existing) break;
      uniqueCode = `${baseCode}_${counter++}`;
    }

    const metadata: Record<string, any> = {
      displayName: input.displayName?.trim() || legalName,
      website: input.website?.trim() || null,
      businessEmail: input.businessEmail?.trim() || null,
      contactNumber: input.contactNumber?.trim() || null,
      country: input.country?.trim() || 'India',
      state: input.state?.trim() || null,
      city: input.city?.trim() || null,
      timezone: input.timezone?.trim() || 'Asia/Kolkata',
      industry: input.industry?.trim() || 'E-Commerce & Digital Products',
      businessType: input.businessType?.trim() || 'Private Limited',
      logoUrl: input.logoUrl?.trim() || null,
      description: input.description?.trim() || null,
    };

    const [newCompany] = await db
      .insert(companies)
      .values({
        tenantId,
        code: uniqueCode,
        name: legalName,
        taxId: input.taxId?.trim() || null,
        currency: input.currency?.trim() || 'INR',
        status: 'ACTIVE',
        metadata,
      })
      .returning();

    // Grant user scope to creator
    if (createdByUserId) {
      await db.insert(userScopes).values({
        userId: createdByUserId,
        companyId: newCompany.id,
        accessLevel: 'FULL',
      });
    }

    // Auto-create a primary category for this company
    const categoryCode = `cat_${Math.random().toString(36).slice(2, 6)}`;
    await db.insert(categories).values({
      companyId: newCompany.id,
      code: categoryCode,
      name: 'General Business Operations',
      description: 'Default operational category for ' + legalName,
      status: 'ACTIVE',
      metadata: { categoryType: 'General', isDefault: true },
    });

    return newCompany;
  }

  /**
   * Update existing company
   */
  async updateCompany(id: string, tenantId: string, input: UpdateCompanyInput) {
    const existing = await this.getCompanyById(id, tenantId);

    const existingMeta = (existing.metadata as Record<string, any>) || {};
    const updatedMeta = {
      ...existingMeta,
      ...(input.displayName !== undefined && { displayName: input.displayName }),
      ...(input.website !== undefined && { website: input.website }),
      ...(input.businessEmail !== undefined && { businessEmail: input.businessEmail }),
      ...(input.contactNumber !== undefined && { contactNumber: input.contactNumber }),
      ...(input.country !== undefined && { country: input.country }),
      ...(input.state !== undefined && { state: input.state }),
      ...(input.city !== undefined && { city: input.city }),
      ...(input.timezone !== undefined && { timezone: input.timezone }),
      ...(input.industry !== undefined && { industry: input.industry }),
      ...(input.businessType !== undefined && { businessType: input.businessType }),
      ...(input.logoUrl !== undefined && { logoUrl: input.logoUrl }),
      ...(input.description !== undefined && { description: input.description }),
    };

    const [updated] = await db
      .update(companies)
      .set({
        ...(input.name && { name: input.name.trim() }),
        ...(input.taxId !== undefined && { taxId: input.taxId }),
        ...(input.currency && { currency: input.currency }),
        ...(input.status && { status: input.status }),
        metadata: updatedMeta,
        updatedAt: new Date(),
      })
      .where(and(eq(companies.id, id), eq(companies.tenantId, tenantId)))
      .returning();

    return updated;
  }

  /**
   * Deactivate or delete company with strict data preservation
   */
  async deleteCompany(id: string, tenantId: string) {
    const company = await this.getCompanyById(id, tenantId);

    // Check if company has leads or payments
    const [leadCheck] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(leads)
      .where(eq(leads.companyId, id));

    const [paymentCheck] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(capturedPayments)
      .where(eq(capturedPayments.companyId, id));

    const hasData = (leadCheck?.count || 0) > 0 || (paymentCheck?.count || 0) > 0;

    if (hasData) {
      // Soft deactivate to strictly prevent business data corruption
      await db
        .update(companies)
        .set({ status: 'DEACTIVATED', updatedAt: new Date() })
        .where(eq(companies.id, id));

      return {
        success: true,
        action: 'DEACTIVATED',
        message: 'Company has associated business records. It has been deactivated to preserve financial integrity.',
      };
    }

    // Hard delete only if zero business records exist
    await db.delete(companies).where(eq(companies.id, id));
    return {
      success: true,
      action: 'DELETED',
      message: 'Company deleted successfully.',
    };
  }

  /**
   * Get categories for a specific company
   */
  async getCategories(companyId: string, tenantId: string) {
    // Validate company belongs to tenant
    await this.getCompanyById(companyId, tenantId);

    return db
      .select()
      .from(categories)
      .where(eq(categories.companyId, companyId))
      .orderBy(categories.name);
  }

  /**
   * Create category under company
   */
  async createCategory(companyId: string, tenantId: string, input: CreateCategoryInput) {
    await this.getCompanyById(companyId, tenantId);

    if (!input.name || input.name.trim().length < 2) {
      throw new BadRequestError('Category name is required', 'INVALID_NAME');
    }

    const name = input.name.trim();
    const baseCode = input.code?.trim().toLowerCase().replace(/[^a-z0-9]/g, '_') ||
      name.toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 25);

    let uniqueCode = baseCode;
    let counter = 1;
    while (true) {
      const [existing] = await db
        .select({ id: categories.id })
        .from(categories)
        .where(eq(categories.code, uniqueCode))
        .limit(1);
      if (!existing) break;
      uniqueCode = `${baseCode}_${counter++}`;
    }

    const [newCat] = await db
      .insert(categories)
      .values({
        companyId,
        name,
        code: uniqueCode,
        description: input.description?.trim() || null,
        icon: input.icon?.trim() || 'folder',
        status: input.status || 'ACTIVE',
        metadata: {
          categoryType: input.categoryType || 'General',
          defaultCurrency: input.defaultCurrency || 'INR',
          ...(input.subCompanyId && { subCompanyId: input.subCompanyId }),
          ...(input.metadata || {}),
        },
      })
      .returning();

    return newCat;
  }

  /**
   * Update category
   */
  async updateCategory(categoryId: string, tenantId: string, input: UpdateCategoryInput) {
    // Find category and ensure company belongs to tenant
    const [cat] = await db
      .select({
        id: categories.id,
        companyId: categories.companyId,
        metadata: categories.metadata,
      })
      .from(categories)
      .innerJoin(companies, eq(categories.companyId, companies.id))
      .where(and(eq(categories.id, categoryId), eq(companies.tenantId, tenantId)))
      .limit(1);

    if (!cat) {
      throw new NotFoundError('Category not found under your account', 'CATEGORY_NOT_FOUND');
    }

    const existingMeta = (cat.metadata as Record<string, any>) || {};
    const updatedMeta = {
      ...existingMeta,
      ...(input.categoryType && { categoryType: input.categoryType }),
      ...(input.defaultCurrency && { defaultCurrency: input.defaultCurrency }),
    };

    const [updated] = await db
      .update(categories)
      .set({
        ...(input.name && { name: input.name.trim() }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.icon && { icon: input.icon }),
        ...(input.status && { status: input.status }),
        metadata: updatedMeta,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, categoryId))
      .returning();

    return updated;
  }

  /**
   * Delete category with validation
   */
  async deleteCategory(categoryId: string, tenantId: string) {
    const [cat] = await db
      .select({
        id: categories.id,
        companyId: categories.companyId,
      })
      .from(categories)
      .innerJoin(companies, eq(categories.companyId, companies.id))
      .where(and(eq(categories.id, categoryId), eq(companies.tenantId, tenantId)))
      .limit(1);

    if (!cat) {
      throw new NotFoundError('Category not found', 'CATEGORY_NOT_FOUND');
    }

    // Check leads or payments under this category
    const [leadCheck] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(leads)
      .where(eq(leads.categoryId, categoryId));

    if ((leadCheck?.count || 0) > 0) {
      // Soft deactivate
      await db.update(categories).set({ status: 'INACTIVE', updatedAt: new Date() }).where(eq(categories.id, categoryId));
      return {
        success: true,
        action: 'DEACTIVATED',
        message: 'Category has associated leads. It has been deactivated to preserve historical telemetry.',
      };
    }

    await db.delete(categories).where(eq(categories.id, categoryId));
    return {
      success: true,
      action: 'DELETED',
      message: 'Category deleted successfully.',
    };
  }
}

export const companiesService = new CompaniesService();
