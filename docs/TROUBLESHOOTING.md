# LeadPulse Enterprise — Troubleshooting & Incident Response Runbook

## 1. Common Incidents & Diagnostic Steps

### Incident 1: Backend Server Returns 500 or Fails to Start
- **Symptom:** `http://127.0.0.1:4000/health` unreachable or connection refused.
- **Root Cause Check:**
  1. Check if port 4000 is occupied:
     ```powershell
     Get-NetTCPConnection -LocalPort 4000 -ErrorAction SilentlyContinue
     ```
  2. Check PostgreSQL connection: verify PostgreSQL service is running on port 5432.
  3. Verify `DATABASE_URL` in `server/.env`.
- **Resolution:** Restart backend via `npx tsx src/server.ts`.

---

### Incident 2: Inbound Webhook Fails with 401 Unauthorized
- **Symptom:** Razorpay dashboard logs indicate webhook deliveries failing with 401.
- **Root Cause Check:**
  1. The webhook URL is misconfigured. Ensure URL contains `:integrationId`:
     `POST /api/v1/webhooks/razorpay/<integration-uuid>`
  2. The webhook secret in the database does not match the secret in Razorpay dashboard.
  3. The `ENCRYPTION_MASTER_KEY` was changed, making existing stored secrets undecryptable.
- **Resolution:** Re-save the webhook secret via the Onboarding Wizard or Settings API Keys vault.

---

### Incident 3: Cross-Tenant Data Leakage or Access Denied
- **Symptom:** User cannot view their company leads or views unauthorized tenant leads.
- **Root Cause Check:**
  1. Inspect JWT payload for `tenantId`.
  2. If user is `SUPER_ADMIN`, check if `x-tenant-id` header is set to another tenant's UUID.
  3. Verify that database query incorporates `where(eq(table.tenantId, request.tenantId))`.
- **Resolution:** Verify user tenant assignment in `user_accounts` table.

---

### Incident 4: Database Connection Pool Exhaustion
- **Symptom:** Queries hang or error with `timeout: timeout exceeded when trying to connect`.
- **Root Cause Check:**
  1. Background jobs or unit tests not releasing client connections.
  2. Excessive concurrent analytics requests without pagination.
- **Resolution:** In `server/src/database/client.ts`, ensure `max: 20` pool limit is configured and idle connections timeout after 30 seconds.
