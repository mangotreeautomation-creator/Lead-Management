# LeadPulse Enterprise — System & Software Architecture

## 1. Executive Architecture Summary
LeadPulse Enterprise is a high-performance, multi-tenant B2B SaaS platform engineered for multi-company revenue analytics, lead-to-payment lifecycle telemetry, automated payment recovery, and paid media attribution. 

The application unifies financial telemetry from payment gateways (Razorpay) and advertising intelligence (Meta Marketing Graph API) into a single, normalized PostgreSQL datastore, with cryptographic tenant isolation, role-based access control (RBAC), and millisecond-level aggregation.

```
+-----------------------------------------------------------------------------------+
|                            LeadPulse Web Client                                  |
|                 Next.js 14 (App Router) + TailwindCSS + Lucide Icons             |
|                                 (Port 3001)                                       |
+-----------------------------------------------------------------------------------+
                                         |
                                         | REST / JSON + JWT / Bearer
                                         v
+-----------------------------------------------------------------------------------+
|                        LeadPulse Fastify API Server                               |
|               TypeScript + Fastify 4 + Drizzle ORM + Node.js 20                  |
|                                 (Port 4000)                                       |
+-----------------------------------------------------------------------------------+
       |                                |                             |
       | AES-256-GCM Vault              | Normalized SQL Queries      | Webhook Handlers
       v                                v                             v
+-----------------------+    +-----------------------+   +--------------------------+
| Credentials & Secrets |    | PostgreSQL 16 Dev DB  |   | Inbound Webhooks         |
| Razorpay Key / Secret |    | 55 Tables             |   | POST /webhooks/razorpay/ |
| Meta System User Token|    | Row-Level Tenant Scoped|   | :integrationId           |
| WATI WhatsApp Keys    |    | (Port 5432)           |   | Signature Verification   |
+-----------------------+    +-----------------------+   +--------------------------+
```

---

## 2. Layered Architecture

### A. Presentation Layer (`leadpulse-theme-lab/`, Port 3001)
- **Framework:** Next.js 14 with TypeScript and React 18.
- **Styling:** Custom White/Purple 3D visual theme with TailwindCSS, smooth gradients, dimensional cards, and Lucide icons.
- **Client State & API Client:** Strongly typed Fetch wrapper (`src/lib/api.ts`) managing JWT authentication tokens, active tenant switching (`x-tenant-id`), active date-range scopes, and cascading multi-company filters.
- **Modular Views:**
  - Executive Dashboard (3D KPI metrics, Revenue Performance, Plan Distribution, Funnel, Status Donut, Telemetry Data Table).
  - Customer 360 CRM & Lead Management (Drawer inspector, UTM attribution, 1-click WhatsApp & AI calling triggers).
  - Analytics & Multi-Company Comparison (Blended ROAS, CAC, LTV, conversion velocity).
  - Razorpay Financial Gateway (Captured vs Refunded breakdowns, settlement reconciliation).
  - Meta Video Ads Intelligence (Campaigns, adsets, creatives, CTR, CPC, ROAS).
  - Universal Canonical Data Mapping Engine (Regex-based notes extraction into canonical dimensions).
  - SaaS Onboarding Wizard (5-step self-service company onboarding, gateway verification, and user activation).
  - Authentication Modal (Login, Self-serve Tenant Registration with password hashing & terms acceptance, Password Reset).

### B. Application & API Layer (`server/`, Port 4000)
- **Framework:** Fastify 4 chosen for extreme throughput, low latency, and lightweight asynchronous request handling.
- **Language & Runtime:** TypeScript compiled on-the-fly via `tsx` or production-bundled with `tsc`.
- **Authentication & Multi-Tenant Enforcement:**
  - `requireAuth` preHandler middleware verifies JWT tokens issued upon login.
  - Automatically binds `request.tenantId = user.tenantId` to enforce row-level scoping.
  - Super Admin override: Allows authorized Super Admins to supply `x-tenant-id` header to manage individual tenant contexts.
  - Cross-Tenant Guard: All database queries filter with `eq(table.tenantId, request.tenantId)`.
- **Background Cron Engine (`src/jobs/scheduler.ts`):**
  - Polling reconciler for gateway sync and settlement checks.
  - Trigger evaluation for payment failure recovery SLAs.

### C. Data Persistence Layer (PostgreSQL 16, Port 5432)
- **Database Engine:** PostgreSQL 16.15 (x64) running locally on port 5432.
- **Object-Relational Mapping:** Drizzle ORM providing end-to-end TypeScript type safety, schema migrations, and high-performance raw SQL execution when needed.
- **Schema Design:** Single normalized database (`lead_management_dev`) with 55 tables. Every business entity contains a `tenant_id` foreign key referencing the `tenants` table.

---

## 3. Core Subsystems

### 1. Multi-Tenant Vault & Encryption Subsystem
All tenant third-party credentials (Razorpay API Keys, Webhook Secrets, Meta Graph API Tokens, WATI WhatsApp credentials) are encrypted using **AES-256-GCM** with unique initialization vectors (`IV`) and authentication tags (`authTag`). Plaintext credentials never hit the database disk or application log files.

### 2. Universal Canonical Data Mapping Engine
Payment gateways and ad networks provide raw unstructured data (e.g. Razorpay payment notes: `notes.route: /fb4`, `notes.report_language: Hindi`, `notes.product: VastuWheel`). 
The Canonical Data Mapping Engine evaluates regex rules configured per tenant to normalize arbitrary strings into canonical CRM dimensions:
- `route` → Canonical Landing Page Route.
- `report_language` → Customer Language Preference (`HINDI`, `ENGLISH`).
- `product` / `category` → Business Vertical (`VASTUWHEEL`, `CONSULTANCY`, `AI_PALMISTRY`).

### 3. Real-Time Webhook Processing Pipeline
Inbound webhooks arrive at dynamic tenant endpoints:
`POST /api/v1/webhooks/razorpay/:integrationId`
1. Resolves tenant integration from database.
2. Decrypts webhook secret using AES-256-GCM.
3. Computes HMAC-SHA256 signature over raw request body and verifies authenticity.
4. Stores raw payload into `raw_webhook_events` for idempotency and audit trail.
5. Ingests payment order, captured payment, or refund inside an atomic transaction.
6. Fires matching Automation Workflows (`PAYMENT_CAPTURED`, `PAYMENT_FAILED`, `REFUND_CREATED`).

### 4. Automated Recovery Workflow Engine
Supports automated actions upon payment failure or status changes:
- `AI_VOICE_CALL`: Dispatches immediate AI Telephony call trigger.
- `WHATSAPP_MESSAGE`: Sends payment recovery link template.
- `SLACK_ALERT` / `INTERNAL_NOTIFICATION`: Alerts admin when payment failure rates exceed SLA thresholds.
