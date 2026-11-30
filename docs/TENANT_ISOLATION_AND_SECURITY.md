# LeadPulse Enterprise — Tenant Isolation & Security Architecture

## 1. Security Philosophy
In commercial SaaS applications, multi-tenancy requires ironclad boundaries. A data breach where Customer A sees Customer B's revenue, customer phone numbers, or payment notes is catastrophic.
LeadPulse Enterprise enforces **Zero Trust Tenant Isolation** across the entire stack.

---

## 2. Row-Level Tenant Scoping Model
- Every tenant has a cryptographically random UUID primary key in `tenants`.
- All operational and telemetry tables include a non-nullable `tenant_id` foreign key.
- Compound indexes are placed on `(tenant_id, created_at)` and `(tenant_id, status)` for instant query execution without table scans.

### Scoping Enforcement in Application Layer
```typescript
// server/src/middleware/auth.middleware.ts
export async function requireAuth(request: FastifyRequest, reply: FastifyReply) {
  const token = extractBearerToken(request);
  const payload = verifyJwt(token);
  
  const user = await getUserById(payload.userId);
  request.user = user;
  
  // Super Admin tenant override support
  const headerTenantId = request.headers['x-tenant-id'] as string;
  if (user.role === 'SUPER_ADMIN' && headerTenantId) {
    request.tenantId = headerTenantId;
  } else {
    request.tenantId = user.tenantId;
  }
}
```

In every service query:
```typescript
const tenantLeads = await db
  .select()
  .from(leads)
  .where(eq(leads.tenantId, request.tenantId));
```
Cross-tenant data leakage is mathematically prevented at query time.

---

## 3. Cryptographic Secret Vault (AES-256-GCM)
Third-party credentials (API keys, webhook secrets, tokens) are never stored in plaintext.

### Encryption Specifications:
- **Cipher:** `aes-256-gcm`
- **Key Derivation:** 32-byte master encryption key loaded from `ENCRYPTION_MASTER_KEY` environment variable.
- **Initialization Vector:** 16-byte cryptographically random IV generated per encryption operation.
- **Authentication Tag:** 16-byte GCM authentication tag verifying integrity and preventing ciphertext tampering.
- **Storage Format:** Combined payload `iv:authTag:encryptedCiphertext`.

```typescript
// server/src/utils/crypto.ts
export function encryptSecret(plainText: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-gcm', getMasterKey(), iv);
  let encrypted = cipher.update(plainText, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}
```

---

## 4. Role-Based Access Control (RBAC) Matrix
LeadPulse enforces five distinct operational roles:

| Capability | SUPER_ADMIN | EXECUTIVE_LEADERSHIP | PERFORMANCE_MARKETER | SALES_CALLING_TEAM | FINANCE_RECONCILIATION |
|---|:---:|:---:|:---:|:---:|:---:|
| Switch Tenant Context (`x-tenant-id`) | Yes | No | No | No | No |
| View Financial Revenue & Net Payouts | Yes | Yes | Aggregated Only | No | Yes |
| Manage API Keys & Webhook Vault | Yes | No | No | No | No |
| Customer 360 & PII (Phone/Email) | Yes | Read-Only | Masked | Yes | Masked |
| 1-Click Voice Dial & WhatsApp Send | Yes | No | No | Yes | No |
| Meta Ads Spend & ROAS Management | Yes | Yes | Yes | No | No |
| Export Data to CSV / Excel | Yes | Yes | No | No | Yes |
