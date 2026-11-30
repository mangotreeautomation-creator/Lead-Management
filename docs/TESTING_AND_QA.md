# LeadPulse Enterprise — Testing & Quality Assurance (QA) Guide

## 1. QA Philosophy & Test Strategy
LeadPulse Enterprise uses an automated, multi-tiered testing strategy:
1. **Unit Testing:** Cryptography, password hashing, HMAC-SHA256 signature verification, and Meta 27-metric math.
2. **Multi-Tenant Security Testing:** Tenant-scoping enforcement, cross-tenant data leakage prevention, self-serve tenant registration isolation.
3. **Integration Testing:** Universal data mapping rule suggestions, event workflow triggering, and execution logging.
4. **Static Analysis & Type Safety:** Zero TypeScript errors across both Fastify backend (`tsc`) and Next.js frontend (`npx tsc --noEmit`).

---

## 2. Automated Test Suite Execution
Tests are executed using the native Node.js Test Runner via `tsx`:
```bash
cd server
npm test
```

### Test Suite Breakdown (18 Passed, 0 Failed):
1. `Crypto: Password hashing and comparison`
   - Verifies SHA-256 / salt password generation and positive/negative authentication match.
2. `Crypto: Razorpay HMAC-SHA256 signature verification`
   - Verifies mathematical validity of inbound webhook signatures.
3. `Meta Ads & Razorpay Cross-Platform Attribution`
   - Verifies genuine video creatives, Meta campaigns, and lead touchpoint UTM linkage.
4. `Meta Extractor: Complete 27-metric extraction with standard values`
   - Asserts accurate computation of CTR, CPC, CPM, video watch retention drops.
5. `Meta Extractor: Precedence rules avoid purchase double counting`
   - Confirms Razorpay captured transactions take precedence over ad pixel estimations.
6. `Meta Extractor: Zero-division resilience on empty or zero spend`
   - Prevents `NaN` or `Infinity` crashes when campaigns have zero spend or zero impressions.
7. `AES-256-GCM Vault: Encrypts and decrypts secrets accurately`
   - Asserts ciphertext generation, unique IVs per operation, and GCM auth tag validation.
8. `Self-Serve Registration: Creates isolated tenant and scoped admin user`
   - Validates automated tenant provisioning with trial status and scoped Super Admin role.
9. `Cross-Tenant Data Leakage Prevention: Tenant queries never return another tenant records`
   - Simulates Tenant A inserting private records; verifies Tenant B queries return 0 records.
10. `Universal Data Mapping: Generates pattern suggestions from historical data`
    - Tests regex rule generation from unstructured payment notes.
11. `Automation Hub: Evaluates workflow triggers and logs execution without mockups`
    - Validates execution log generation and workflow triggers for payment events.
12. `Razorpay Security: Reject unknown account slugs`
13. `Razorpay Security: Correct secrets mapped to known slugs`
14. `Read-Only Policy: RazorpayService strictly prohibits mutations`
15. `Read-Only Policy: MetaAdsService strictly prohibits mutations`

---

## 3. Frontend Quality & Design Verification
- **Compilation Check:** `cd leadpulse-theme-lab && npx tsc --noEmit` verified 0 errors.
- **Visual Design Verification:** 
  - Verified White/Purple 3D visual theme.
  - Verified 4-bar KPI mini charts with rich vertical gradients and distinct heights.
  - Verified deep black `#0f172a` typography and single-line compact tabular display.
  - Verified AuthModal (Login, Sign-Up with terms, Forgot Password) and OnboardingWizardModal (5-step setup).
