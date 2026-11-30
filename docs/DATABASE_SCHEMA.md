# LeadPulse Enterprise — Database Schema Reference

## 1. Overview
The LeadPulse Enterprise database (`lead_management_dev`) is a single, normalized PostgreSQL 16 database containing **55 tables**.
To support commercial multi-tenancy without maintaining hundreds of separate databases, the schema implements **shared-database, row-level tenant scoping**. Every tenant-owned table includes a foreign key `tenant_id` referencing the `tenants.id` primary key.

---

## 2. Core SaaS & Multi-Tenancy Tables

### `tenants`
Stores independent SaaS subscriber accounts (companies/organizations).
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` | Unique tenant identifier |
| `name` | `varchar(255)` | NOT NULL | Display name of the subscriber |
| `slug` | `varchar(100)` | NOT NULL, UNIQUE | URL-safe slug |
| `tier` | `varchar(50)` | NOT NULL, default `'GROWTH'` | Subscription tier (`STARTER`, `GROWTH`, `SCALE`, `ENTERPRISE`) |
| `status` | `varchar(50)` | NOT NULL, default `'TRIAL'` | Lifecycle status (`TRIAL`, `ACTIVE`, `SUSPENDED`, `CANCELLED`) |
| `trial_ends_at` | `timestamp with time zone` | NULLABLE | End of trial period |
| `subscription_ends_at` | `timestamp with time zone` | NULLABLE | Paid cycle expiration date |
| `created_at` | `timestamp with time zone` | NOT NULL, default `now()` | Record creation timestamp |
| `updated_at` | `timestamp with time zone` | NOT NULL, default `now()` | Record update timestamp |

### `tenant_integrations`
Encrypted credential vault for third-party services.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` | Integration record ID |
| `tenant_id` | `uuid` | NOT NULL, FK → `tenants(id)` | Scoped tenant ID |
| `provider` | `varchar(50)` | NOT NULL | Service provider (`RAZORPAY`, `META_ADS`, `WATI_WHATSAPP`) |
| `account_label` | `varchar(255)` | NOT NULL | Human-readable label (e.g. "Primary Razorpay") |
| `key_id` | `varchar(255)` | NULLABLE | Public API Key or client ID |
| `encrypted_secret` | `text` | NOT NULL | AES-256-GCM ciphertext + IV + auth tag |
| `webhook_secret` | `text` | NULLABLE | Encrypted inbound webhook secret |
| `status` | `varchar(50)` | NOT NULL, default `'ACTIVE'` | Status (`ACTIVE`, `INACTIVE`, `FAILED`) |
| `last_sync_at` | `timestamp with time zone` | NULLABLE | Timestamp of last successful API poll |
| `created_at` | `timestamp with time zone` | NOT NULL, default `now()` | Record creation timestamp |

### `user_accounts`
SaaS user identities and authentication credentials.
| Column | Type | Constraints | Description |
|---|---|---|---|
| `id` | `uuid` | PK, default `gen_random_uuid()` | User identifier |
| `tenant_id` | `uuid` | NOT NULL, FK → `tenants(id)` | Tenant scope |
| `company_id` | `uuid` | NULLABLE, FK → `companies(id)` | Company scope |
| `email` | `varchar(255)` | NOT NULL, UNIQUE | User login email |
| `password_hash` | `varchar(255)` | NOT NULL | SHA-256 / bcrypt password hash |
| `full_name` | `varchar(255)` | NOT NULL | User full name |
| `role` | `varchar(50)` | NOT NULL | Role (`SUPER_ADMIN`, `EXECUTIVE_LEADERSHIP`, `PERFORMANCE_MARKETER`, `SALES_CALLING_TEAM`, `FINANCE_RECONCILIATION`) |
| `is_email_verified` | `boolean` | NOT NULL, default `false` | Email verification flag |
| `verification_token` | `varchar(255)` | NULLABLE | Verification token |
| `verification_expires_at`| `timestamp with time zone`| NULLABLE | Verification expiration |
| `reset_token` | `varchar(255)` | NULLABLE | Password reset token |
| `reset_expires_at` | `timestamp with time zone` | NULLABLE | Password reset expiration |
| `created_at` | `timestamp with time zone` | NOT NULL, default `now()` | Record creation timestamp |

---

## 3. Business & Operational Tables

### `companies`
Operating business entities owned by a tenant (e.g. Vastu Shikhar, GlobalInch, Mango Tree Tech).
- `id` (UUID PK), `tenant_id` (UUID FK), `name`, `code`, `domain`, `currency`, `status`.

### `customers`
Unified customer profiles resolved across leads and transactions.
- `id` (UUID PK), `tenant_id` (UUID FK), `company_id` (UUID FK), `phone`, `email`, `full_name`, `city`, `state`, `lifetime_revenue`, `lifetime_orders_count`, `lead_status`, `first_touch_utm_source`, `first_touch_utm_campaign`.

### `leads`
Top-of-funnel captured inquiries and contacts.
- `id` (UUID PK), `tenant_id` (UUID FK), `company_id` (UUID FK), `customer_id` (UUID FK), `lead_external_id`, `full_name`, `phone`, `email`, `status` (`NEW`, `CONTACTED`, `CONVERTED`, `LOST`), `source`, `category_id`, `landing_page_id`.

### `payment_orders`
Orders initiated via payment gateways.
- `id` (UUID PK), `tenant_id` (UUID FK), `company_id` (UUID FK), `gateway_account_id` (UUID FK), `gateway_order_id`, `amount`, `currency`, `status` (`CREATED`, `ATTEMPTED`, `PAID`).

### `captured_payments`
Successfully captured financial transactions.
- `id` (UUID PK), `tenant_id` (UUID FK), `company_id` (UUID FK), `order_id` (UUID FK), `gateway_payment_id`, `amount`, `fee`, `tax`, `method`, `status` (`CAPTURED`, `REFUNDED`), `notes` (JSONB), `captured_at`.

### `refunds`
Reversals and refunds issued against captured payments.
- `id` (UUID PK), `tenant_id` (UUID FK), `company_id` (UUID FK), `payment_id` (UUID FK), `gateway_refund_id`, `amount`, `status`, `reason`.

---

## 4. Automation & Mapping Tables

### `automation_workflows`
Configurable event-driven automation rules.
- `id` (UUID PK), `tenant_id` (UUID FK), `name`, `trigger_event` (`PAYMENT_FAILED`, `PAYMENT_CAPTURED`, `LEAD_CREATED`, `REFUND_CREATED`), `action_type` (`AI_VOICE_CALL`, `WHATSAPP_MESSAGE`, `EMAIL_NOTIFICATION`, `WEBHOOK`), `action_config` (JSONB), `is_active` (boolean).

### `automation_executions`
Execution logs and audit trails for automated workflows.
- `id` (UUID PK), `workflow_id` (UUID FK), `tenant_id` (UUID FK), `trigger_event`, `entity_id`, `status` (`SUCCESS`, `FAILED`, `PENDING`), `result_payload` (JSONB), `executed_at`.

### `data_mapping_rules`
Canonical transformation rules for unstructured gateway parameters.
- `id` (UUID PK), `tenant_id` (UUID FK), `source_field`, `match_pattern`, `target_dimension`, `canonical_value`, `priority`, `is_active`.
