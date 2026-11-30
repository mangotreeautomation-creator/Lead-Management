# LeadPulse Enterprise — Database Migrations Guide

## 1. Migration Architecture
LeadPulse Enterprise uses **Drizzle ORM** and **Drizzle Kit** for database migrations.
Migration definitions are stored in:
`server/src/database/migrations/`

Schema definitions live in:
`server/src/database/schema/`
- `tenants.ts`: Multi-tenant subscribers, integrations, workflows, and mapping rules.
- `auth.ts`: Users, roles, credentials, verification and reset tokens.
- `companies.ts`: Operating companies and business domains.
- `customers.ts`: Customer master profiles.
- `leads.ts`: Inquiries, touchpoints, and landing pages.
- `payments.ts`: Gateways, orders, captured payments, and refunds.
- `meta.ts`: Business accounts, ad accounts, campaigns, adsets, and creatives.

---

## 2. Migration History

### Migration `0000_numerous_vector.sql`
- Baseline schema creation (50 core tables).
- Established primary models for leads, payments, refunds, meta advertising, and accounts.

### Migration `0001_organic_leader.sql`
- Index optimization on leads and payment touchpoints.
- Added composite indexes on `captured_at`, `status`, and `phone`.

### Migration `0002_sad_infant_terrible.sql` (Multi-Tenant SaaS Expansion)
- Created `tenants` table with subscription tiers and status flags.
- Created `tenant_integrations` table for encrypted credentials.
- Created `automation_workflows` and `automation_executions` tables.
- Created `data_mapping_rules` table.
- Added `tenant_id` column to:
  `companies`, `customers`, `leads`, `user_accounts`, `gateway_accounts`, `payment_orders`, `captured_payments`, `refunds`, `meta_ad_accounts`, `meta_business_accounts`, `raw_webhook_events`, `audit_logs`.
- Added `company_id` column to `payment_orders`, `captured_payments`, `refunds` to eliminate indirect JOIN lookups.
- Added user security columns: `is_email_verified`, `verification_token`, `verification_expires_at`, `reset_token`, `reset_expires_at`.

---

## 3. How to Run Migrations

### Generate a New Migration
When modifying schema definitions in `server/src/database/schema/`:
```bash
cd server
npx drizzle-kit generate
```

### Apply Migrations to Database
```bash
cd server
npx drizzle-kit migrate
```

### Direct Database Push (Development Only)
```bash
cd server
npx drizzle-kit push
```

---

## 4. Historical Data Preservation & Backfill
When migrating from single-company to multi-tenant:
1. Primary tenant was seeded:
   - Tenant Name: `LeadPulse Primary Enterprise`
   - Slug: `leadpulse-primary`
   - ID: `d3b07384-d113-4e00-a548-e8fa89b33a59`
   - Tier: `ENTERPRISE`
2. Backfill query executed:
   - 961/961 leads updated with `tenant_id = 'd3b07384-d113-4e00-a548-e8fa89b33a59'`.
   - 620/620 customers updated with `tenant_id = 'd3b07384-d113-4e00-a548-e8fa89b33a59'`.
   - 661/661 captured payments updated with `tenant_id = 'd3b07384-d113-4e00-a548-e8fa89b33a59'`.
3. Zero rows were lost, deleted, or orphaned during migration.
