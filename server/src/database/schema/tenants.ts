import { pgTable, uuid, varchar, text, timestamp, boolean, integer, numeric, jsonb, index } from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: varchar('name', { length: 150 }).notNull(),
  slug: varchar('slug', { length: 100 }).notNull().unique(),
  accountStatus: varchar('account_status', { length: 50 }).notNull().default('ACTIVE'), // ACTIVE, TRIAL, SUSPENDED, PENDING_VERIFICATION
  subscriptionTier: varchar('subscription_tier', { length: 50 }).notNull().default('TRIAL'), // FREE_TRIAL, STARTER, GROWTH, SCALE, ENTERPRISE
  country: varchar('country', { length: 100 }).default('India'),
  currency: varchar('currency', { length: 10 }).notNull().default('INR'),
  timezone: varchar('timezone', { length: 100 }).notNull().default('Asia/Kolkata'),
  industry: varchar('industry', { length: 100 }).default('E-Commerce & Digital Products'),
  website: varchar('website', { length: 255 }),
  settings: jsonb('settings').default({}),
  onboardingStep: integer('onboarding_step').notNull().default(1),
  onboardingCompleted: boolean('onboarding_completed').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => {
  return {
    slugIdx: index('tenants_slug_idx').on(table.slug),
    statusIdx: index('tenants_status_idx').on(table.accountStatus),
  };
});

export const tenantIntegrations = pgTable('tenant_integrations', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  provider: varchar('provider', { length: 50 }).notNull(), // RAZORPAY, META_ADS, WHATSAPP
  name: varchar('name', { length: 150 }).notNull(),
  keyId: varchar('key_id', { length: 255 }),
  encryptedSecret: text('encrypted_secret'),
  encryptedWebhookSecret: text('encrypted_webhook_secret'),
  webhookEndpointIdentifier: varchar('webhook_endpoint_identifier', { length: 100 }).notNull().unique(),
  status: varchar('status', { length: 50 }).notNull().default('ACTIVE'), // ACTIVE, DISCONNECTED, ERROR
  lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
  syncStatus: varchar('sync_status', { length: 50 }).notNull().default('IDLE'), // IDLE, SYNCING, SUCCESS, FAILED
  syncError: text('sync_error'),
  metadata: jsonb('metadata').default({}),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => {
  return {
    tenantProviderIdx: index('tenant_integrations_tenant_provider_idx').on(table.tenantId, table.provider),
    webhookIdentifierIdx: index('tenant_integrations_webhook_id_idx').on(table.webhookEndpointIdentifier),
  };
});

export const automationWorkflows = pgTable('automation_workflows', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 150 }).notNull(),
  description: text('description'),
  triggerType: varchar('trigger_type', { length: 100 }).notNull(), // NEW_LEAD, PAYMENT_CAPTURED, PAYMENT_FAILED, REFUND_CREATED, STAGE_CHANGED, SCHEDULED
  triggerConditions: jsonb('trigger_conditions').default({}),
  actions: jsonb('actions').default([]),
  status: varchar('status', { length: 50 }).notNull().default('ACTIVE'), // ACTIVE, PAUSED, DRAFT
  executionCount: integer('execution_count').notNull().default(0),
  lastTriggeredAt: timestamp('last_triggered_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => {
  return {
    tenantWorkflowIdx: index('automation_workflows_tenant_idx').on(table.tenantId, table.status),
  };
});

export const automationExecutions = pgTable('automation_executions', {
  id: uuid('id').defaultRandom().primaryKey(),
  workflowId: uuid('workflow_id').notNull().references(() => automationWorkflows.id, { onDelete: 'cascade' }),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  triggerEventId: varchar('trigger_event_id', { length: 150 }),
  status: varchar('status', { length: 50 }).notNull().default('SUCCESS'), // SUCCESS, FAILED, RUNNING
  inputPayload: jsonb('input_payload'),
  executionLogs: jsonb('execution_logs'),
  errorMessage: text('error_message'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (table) => {
  return {
    workflowExecIdx: index('automation_exec_wf_idx').on(table.workflowId),
    tenantExecIdx: index('automation_exec_tenant_idx').on(table.tenantId),
  };
});

export const dataMappingRules = pgTable('data_mapping_rules', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id').notNull().references(() => tenants.id, { onDelete: 'cascade' }),
  sourceType: varchar('source_type', { length: 50 }).notNull(), // RAZORPAY, META_ADS
  ruleType: varchar('rule_type', { length: 50 }).notNull(), // NOTE_KEY, DESCRIPTION_MATCH, CAMPAIGN_REGEX, UTM_MATCH
  sourcePattern: varchar('source_pattern', { length: 255 }).notNull(),
  targetField: varchar('target_field', { length: 100 }).notNull(), // category, product, route, language, lead_stage, tags
  targetValue: varchar('target_value', { length: 255 }).notNull(),
  confidence: numeric('confidence', { precision: 3, scale: 2 }).default('1.00'),
  isApproved: boolean('is_approved').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => {
  return {
    tenantRuleIdx: index('data_mapping_rules_tenant_idx').on(table.tenantId, table.sourceType),
  };
});
