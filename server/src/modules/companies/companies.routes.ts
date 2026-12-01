import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { companiesService } from './companies.service';
import { requireAuth, requireTenant } from '../../middleware/auth.middleware';

const createCompanySchema = z.object({
  name: z.string().min(2),
  displayName: z.string().optional(),
  code: z.string().optional(),
  taxId: z.string().optional(),
  currency: z.string().default('INR'),
  website: z.string().optional(),
  businessEmail: z.string().email().optional().or(z.literal('')),
  contactNumber: z.string().optional(),
  country: z.string().default('India'),
  state: z.string().optional(),
  city: z.string().optional(),
  timezone: z.string().default('Asia/Kolkata'),
  industry: z.string().optional(),
  businessType: z.string().optional(),
  logoUrl: z.string().optional(),
  description: z.string().optional(),
});

const updateCompanySchema = createCompanySchema.partial().extend({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
});

const createCategorySchema = z.object({
  name: z.string().min(2),
  code: z.string().optional(),
  description: z.string().optional(),
  icon: z.string().optional(),
  categoryType: z.string().optional(),
  defaultCurrency: z.string().default('INR'),
  status: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
  subCompanyId: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

const updateCategorySchema = createCategorySchema.partial();

export async function companiesRoutes(app: FastifyInstance) {
  /**
   * GET /api/v1/companies
   * List all companies accessible to the authenticated tenant/user
   */
  app.get('/api/v1/companies', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const isSuperAdmin = request.user?.roles.includes('SUPER_ADMIN') || false;
    const items = await companiesService.getCompanies(request.tenantId!, request.user?.id, isSuperAdmin);
    return reply.status(200).send({
      success: true,
      companies: items,
      totalCount: items.length,
    });
  });

  /**
   * POST /api/v1/companies
   * Create a new company under the authenticated account
   */
  app.post('/api/v1/companies', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const parse = createCompanySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: 'Invalid company details',
        details: parse.error.format(),
      });
    }

    const created = await companiesService.createCompany(request.tenantId!, parse.data, request.user?.id);
    return reply.status(201).send({
      success: true,
      company: created,
      message: 'Company created successfully.',
    });
  });

  /**
   * GET /api/v1/companies/:id
   */
  app.get('/api/v1/companies/:id', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as any;
    const item = await companiesService.getCompanyById(id, request.tenantId!);
    return reply.status(200).send({
      success: true,
      company: item,
    });
  });

  /**
   * PUT /api/v1/companies/:id
   */
  app.put('/api/v1/companies/:id', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as any;
    const parse = updateCompanySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: parse.error.format(),
      });
    }

    const updated = await companiesService.updateCompany(id, request.tenantId!, parse.data);
    return reply.status(200).send({
      success: true,
      company: updated,
      message: 'Company updated successfully.',
    });
  });

  /**
   * DELETE /api/v1/companies/:id
   */
  app.delete('/api/v1/companies/:id', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as any;
    const result = await companiesService.deleteCompany(id, request.tenantId!);
    return reply.status(200).send(result);
  });

  /**
   * GET /api/v1/companies/:companyId/categories
   */
  app.get('/api/v1/companies/:companyId/categories', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { companyId } = request.params as any;
    const cats = await companiesService.getCategories(companyId, request.tenantId!);
    return reply.status(200).send({
      success: true,
      categories: cats,
    });
  });

  /**
   * POST /api/v1/companies/:companyId/categories
   */
  app.post('/api/v1/companies/:companyId/categories', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { companyId } = request.params as any;
    const parse = createCategorySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: parse.error.format(),
      });
    }

    const created = await companiesService.createCategory(companyId, request.tenantId!, parse.data);
    return reply.status(201).send({
      success: true,
      category: created,
      message: 'Category created successfully.',
    });
  });

  /**
   * PUT /api/v1/categories/:id
   */
  app.put('/api/v1/categories/:id', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as any;
    const parse = updateCategorySchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: parse.error.format(),
      });
    }

    const updated = await companiesService.updateCategory(id, request.tenantId!, parse.data);
    return reply.status(200).send({
      success: true,
      category: updated,
      message: 'Category updated successfully.',
    });
  });

  /**
   * DELETE /api/v1/categories/:id
   */
  app.delete('/api/v1/categories/:id', { preHandler: [requireAuth, requireTenant] }, async (request: FastifyRequest, reply: FastifyReply) => {
    const { id } = request.params as any;
    const result = await companiesService.deleteCategory(id, request.tenantId!);
    return reply.status(200).send(result);
  });
}
