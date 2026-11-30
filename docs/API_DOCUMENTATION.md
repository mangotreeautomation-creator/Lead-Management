# LeadPulse Enterprise — API Documentation

## 1. Overview
The LeadPulse Enterprise backend is built on Fastify 4, providing high-speed RESTful JSON APIs running at `http://127.0.0.1:4000/`.

All protected endpoints require a JWT Bearer token:
```http
Authorization: Bearer <jwt-token>
```
When an authenticated user makes a request, the `requireAuth` middleware automatically populates `request.tenantId = user.tenantId`. For Super Admins, passing the header `x-tenant-id: <uuid>` switches the tenant context.

---

## 2. Authentication & SaaS Identity Endpoints

### Register Self-Serve Tenant
- **Endpoint:** `POST /api/v1/auth/register`
- **Auth:** Public
- **Request Body:**
```json
{
  "tenantName": "Acme Media Group",
  "email": "admin@acmemedia.com",
  "password": "SecurePassword123!",
  "fullName": "John Doe",
  "termsAccepted": true
}
```
- **Response:** `201 Created`
```json
{
  "success": true,
  "tenant": {
    "id": "7b58c89b-73a7-47b8-a68d-e6b72a445d4c",
    "name": "Acme Media Group",
    "slug": "acme-media-group",
    "tier": "GROWTH",
    "status": "TRIAL"
  },
  "user": {
    "id": "d04a6217-1f9e-4ff6-bfec-637951d3885c",
    "email": "admin@acmemedia.com",
    "fullName": "John Doe",
    "role": "SUPER_ADMIN"
  },
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### User Login
- **Endpoint:** `POST /api/v1/auth/login`
- **Auth:** Public
- **Request Body:** `{"email": "admin@acmemedia.com", "password": "SecurePassword123!"}`
- **Response:** `200 OK` with user details, tenant metadata, and JWT token.

### Verify Email
- **Endpoint:** `POST /api/v1/auth/verify-email`
- **Request Body:** `{"token": "verification-token-string"}`

### Request Password Reset
- **Endpoint:** `POST /api/v1/auth/forgot-password`
- **Request Body:** `{"email": "admin@acmemedia.com"}`

### Execute Password Reset
- **Endpoint:** `POST /api/v1/auth/reset-password`
- **Request Body:** `{"token": "reset-token-string", "newPassword": "NewStrongPassword456!"}`

---

## 3. SaaS Onboarding Wizard Endpoints

### Step 1: Create Company
- **Endpoint:** `POST /api/v1/onboarding/company`
- **Auth:** Bearer Token
- **Body:** `{"name": "Acme Vastu", "code": "ACME_V", "domain": "acme.com", "currency": "INR"}`

### Step 2: Configure Business Tracks
- **Endpoint:** `POST /api/v1/onboarding/business-tracks`
- **Auth:** Bearer Token
- **Body:** `{"tracks": ["Astrology", "Numerology", "Consulting"]}`

### Step 3: Connect Razorpay Gateway
- **Endpoint:** `POST /api/v1/onboarding/integrations/razorpay`
- **Auth:** Bearer Token
- **Body:** `{"accountLabel": "Main Gateway", "keyId": "rzp_live_xxx", "keySecret": "secret_xxx", "webhookSecret": "wh_sec_xxx"}`

### Step 4: Connect Meta Ads Marketing
- **Endpoint:** `POST /api/v1/onboarding/integrations/meta`
- **Auth:** Bearer Token
- **Body:** `{"adAccountId": "act_10928392", "systemUserToken": "EAAGxxx"}`

### Step 5: Verify Connections & Complete
- **Endpoint:** `POST /api/v1/onboarding/verify-connections`
- **Endpoint:** `POST /api/v1/onboarding/complete`

---

## 4. Financial & Gateway Endpoints

### Dynamic Webhook Ingestion
- **Endpoint:** `POST /api/v1/webhooks/razorpay/:integrationId`
- **Auth:** Webhook Signature (`x-razorpay-signature`)
- **Behavior:** Verifies HMAC-SHA256 signature against decrypted secret, ingests event, logs to `raw_webhook_events`, triggers matching automation workflows.

### Razorpay Reconciled Transactions
- **Endpoint:** `GET /api/v1/razorpay/transactions`
- **Query Params:** `status`, `startDate`, `endDate`, `limit`, `offset`
- **Tenant Scoped:** Returns only transactions matching caller's `tenantId`.

---

## 5. Universal Data Mapping & Automation Hub

### Fetch Canonical Mapping Rules
- **Endpoint:** `GET /api/v1/mapping/rules`
- **Auth:** Bearer Token

### Generate Auto-Suggested Rules
- **Endpoint:** `GET /api/v1/mapping/suggestions`
- **Auth:** Bearer Token
- **Description:** Analyzes tenant's historical notes and UTMs and suggests high-confidence mapping patterns.

### List Automation Workflows
- **Endpoint:** `GET /api/v1/automations`
- **Create Automation Workflow:** `POST /api/v1/automations`
- **Execute Workflow Test Run:** `POST /api/v1/automations/test-run`
