CREATE TABLE IF NOT EXISTS "automation_executions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workflow_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"trigger_event_id" varchar(150),
	"status" varchar(50) DEFAULT 'SUCCESS' NOT NULL,
	"input_payload" jsonb,
	"execution_logs" jsonb,
	"error_message" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "automation_workflows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" varchar(150) NOT NULL,
	"description" text,
	"trigger_type" varchar(100) NOT NULL,
	"trigger_conditions" jsonb DEFAULT '{}'::jsonb,
	"actions" jsonb DEFAULT '[]'::jsonb,
	"status" varchar(50) DEFAULT 'ACTIVE' NOT NULL,
	"execution_count" integer DEFAULT 0 NOT NULL,
	"last_triggered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "data_mapping_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"source_type" varchar(50) NOT NULL,
	"rule_type" varchar(50) NOT NULL,
	"source_pattern" varchar(255) NOT NULL,
	"target_field" varchar(100) NOT NULL,
	"target_value" varchar(255) NOT NULL,
	"confidence" numeric(3, 2) DEFAULT '1.00',
	"is_approved" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tenant_integrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"provider" varchar(50) NOT NULL,
	"name" varchar(150) NOT NULL,
	"key_id" varchar(255),
	"encrypted_secret" text,
	"encrypted_webhook_secret" text,
	"webhook_endpoint_identifier" varchar(100) NOT NULL,
	"status" varchar(50) DEFAULT 'ACTIVE' NOT NULL,
	"last_sync_at" timestamp with time zone,
	"sync_status" varchar(50) DEFAULT 'IDLE' NOT NULL,
	"sync_error" text,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenant_integrations_webhook_endpoint_identifier_unique" UNIQUE("webhook_endpoint_identifier")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(150) NOT NULL,
	"slug" varchar(100) NOT NULL,
	"account_status" varchar(50) DEFAULT 'ACTIVE' NOT NULL,
	"subscription_tier" varchar(50) DEFAULT 'TRIAL' NOT NULL,
	"country" varchar(100) DEFAULT 'India',
	"currency" varchar(10) DEFAULT 'INR' NOT NULL,
	"timezone" varchar(100) DEFAULT 'Asia/Kolkata' NOT NULL,
	"industry" varchar(100) DEFAULT 'E-Commerce & Digital Products',
	"website" varchar(255),
	"settings" jsonb DEFAULT '{}'::jsonb,
	"onboarding_step" integer DEFAULT 1 NOT NULL,
	"onboarding_completed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenants_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "landing_pages" ADD COLUMN IF NOT EXISTS "route_slug" varchar(100);--> statement-breakpoint
ALTER TABLE "landing_pages" ADD COLUMN IF NOT EXISTS "full_url" varchar(500);--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "meta_ad_accounts" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "meta_business_accounts" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "captured_payments" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "captured_payments" ADD COLUMN IF NOT EXISTS "company_id" uuid;--> statement-breakpoint
ALTER TABLE "gateway_accounts" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "payment_orders" ADD COLUMN IF NOT EXISTS "company_id" uuid;--> statement-breakpoint
ALTER TABLE "raw_webhook_events" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "refunds" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "refunds" ADD COLUMN IF NOT EXISTS "company_id" uuid;--> statement-breakpoint
ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "is_email_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "verification_token" varchar(255);--> statement-breakpoint
ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "verification_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "reset_token" varchar(255);--> statement-breakpoint
ALTER TABLE "user_accounts" ADD COLUMN IF NOT EXISTS "reset_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "tenant_id" uuid;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_workflow_id_automation_workflows_id_fk" FOREIGN KEY ("workflow_id") REFERENCES "public"."automation_workflows"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "automation_executions" ADD CONSTRAINT "automation_executions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "automation_workflows" ADD CONSTRAINT "automation_workflows_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "data_mapping_rules" ADD CONSTRAINT "data_mapping_rules_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tenant_integrations" ADD CONSTRAINT "tenant_integrations_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_exec_wf_idx" ON "automation_executions" USING btree ("workflow_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_exec_tenant_idx" ON "automation_executions" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "automation_workflows_tenant_idx" ON "automation_workflows" USING btree ("tenant_id","status");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "data_mapping_rules_tenant_idx" ON "data_mapping_rules" USING btree ("tenant_id","source_type");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tenant_integrations_tenant_provider_idx" ON "tenant_integrations" USING btree ("tenant_id","provider");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tenant_integrations_webhook_id_idx" ON "tenant_integrations" USING btree ("webhook_endpoint_identifier");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tenants_slug_idx" ON "tenants" USING btree ("slug");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tenants_status_idx" ON "tenants" USING btree ("account_status");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "companies" ADD CONSTRAINT "companies_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "customers" ADD CONSTRAINT "customers_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "leads" ADD CONSTRAINT "leads_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "meta_ad_accounts" ADD CONSTRAINT "meta_ad_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "meta_business_accounts" ADD CONSTRAINT "meta_business_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "captured_payments" ADD CONSTRAINT "captured_payments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "captured_payments" ADD CONSTRAINT "captured_payments_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "gateway_accounts" ADD CONSTRAINT "gateway_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "payment_orders" ADD CONSTRAINT "payment_orders_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "raw_webhook_events" ADD CONSTRAINT "raw_webhook_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "refunds" ADD CONSTRAINT "refunds_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "refunds" ADD CONSTRAINT "refunds_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "user_accounts" ADD CONSTRAINT "user_accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "landing_pages_route_slug_idx" ON "landing_pages" USING btree ("route_slug");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "landing_pages_category_idx" ON "landing_pages" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "customers_tenant_idx" ON "customers" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "leads_tenant_idx" ON "leads" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "captured_payments_tenant_idx" ON "captured_payments" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "gateway_accounts_tenant_idx" ON "gateway_accounts" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "payment_orders_tenant_idx" ON "payment_orders" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "refunds_tenant_idx" ON "refunds" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "user_accounts_tenant_idx" ON "user_accounts" USING btree ("tenant_id");

--> statement-breakpoint
INSERT INTO "tenants" ("id", "name", "slug", "account_status", "subscription_tier", "country", "currency", "timezone", "industry", "website", "onboarding_step", "onboarding_completed")
VALUES ('d3b07384-d113-4e00-a548-e8fa89b33a59', 'LeadPulse Primary Enterprise', 'leadpulse-primary', 'ACTIVE', 'ENTERPRISE', 'India', 'INR', 'Asia/Kolkata', 'Enterprise Analytics & CRM', 'https://leadpulse.io', 7, true)
ON CONFLICT ("slug") DO UPDATE SET "onboarding_completed" = true;--> statement-breakpoint

UPDATE "companies" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59' WHERE "tenant_id" IS NULL;--> statement-breakpoint
UPDATE "user_accounts" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59', "is_email_verified" = true WHERE "tenant_id" IS NULL;--> statement-breakpoint
UPDATE "customers" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59' WHERE "tenant_id" IS NULL;--> statement-breakpoint
UPDATE "leads" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59' WHERE "tenant_id" IS NULL;--> statement-breakpoint
UPDATE "gateway_accounts" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59' WHERE "tenant_id" IS NULL;--> statement-breakpoint
UPDATE "payment_orders" po SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59', "company_id" = ga."company_id" FROM "gateway_accounts" ga WHERE po."gateway_account_id" = ga."id" AND (po."tenant_id" IS NULL OR po."company_id" IS NULL);--> statement-breakpoint
UPDATE "captured_payments" cp SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59', "company_id" = ga."company_id" FROM "gateway_accounts" ga WHERE cp."gateway_account_id" = ga."id" AND (cp."tenant_id" IS NULL OR cp."company_id" IS NULL);--> statement-breakpoint
UPDATE "refunds" r SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59', "company_id" = cp."company_id" FROM "captured_payments" cp WHERE r."captured_payment_id" = cp."id" AND (r."tenant_id" IS NULL OR r."company_id" IS NULL);--> statement-breakpoint
UPDATE "meta_ad_accounts" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59' WHERE "tenant_id" IS NULL;--> statement-breakpoint
UPDATE "meta_business_accounts" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59' WHERE "tenant_id" IS NULL;--> statement-breakpoint
UPDATE "raw_webhook_events" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59' WHERE "tenant_id" IS NULL;--> statement-breakpoint
UPDATE "audit_logs" SET "tenant_id" = 'd3b07384-d113-4e00-a548-e8fa89b33a59' WHERE "tenant_id" IS NULL;
