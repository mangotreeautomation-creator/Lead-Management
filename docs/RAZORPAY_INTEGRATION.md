# LeadPulse Enterprise — Razorpay Gateway Integration Architecture

## 1. Integration Scope
LeadPulse Enterprise connects with Razorpay's financial platform to capture payments, payment orders, customer payment notes, and refund telemetry.
The system is designed with a strict **Read-Only / Ingestion-Only** policy for live money operations: LeadPulse analyzes and reconciles transactions; it does not issue refunds or debit funds without human confirmation.

---

## 2. Inbound Webhook Pipeline

### Webhook URL Endpoint:
`POST http://127.0.0.1:4000/api/v1/webhooks/razorpay/:integrationId`

### Flow:
1. Razorpay issues a webhook HTTP POST event when payments are authorized, captured, or refunded.
2. The endpoint reads the `:integrationId` URL parameter and queries `tenant_integrations` to fetch the tenant's encrypted `webhook_secret`.
3. Secret is decrypted using AES-256-GCM.
4. Fastify verifies the `x-razorpay-signature` header using `crypto.createHmac('sha256', secret)`.
5. Raw payload is stored in `raw_webhook_events` with idempotency key `event.id`.
6. Relevant business entities are populated:
   - `order.paid` → creates or updates `payment_orders`.
   - `payment.captured` → inserts `captured_payments`.
   - `refund.created` → inserts `refunds`.
7. Triggers the tenant's automated recovery workflows.

---

## 3. Notes Dimension Extraction
Razorpay orders include arbitrary user metadata inside `notes`. LeadPulse automatically extracts:
- `notes.route` → maps to landing page route (e.g. `/fb4`).
- `notes.report_language` → maps to customer language preference (`HINDI`, `ENGLISH`).
- `notes.product` / `notes.category` → maps to vertical (e.g. `VastuWheel`, `AI Palmistry`).
- `notes.utm_source`, `notes.utm_campaign` → maps attribution parameters to lead touchpoints.

---

## 4. Financial Reconciliation & Calculation Rules
- **Captured Revenue:** Sum of `amount` where `status = 'captured'`.
- **Payment Success Rate:** `(captured_count / total_attempts) * 100`.
- **Net Bank Settlement:** `Captured Amount - Razorpay Fees - GST (18%) - Refunded Amount`.
- **Failure Spike SLA:** If failed payments exceed 40% in a 1-hour rolling window, an automated alert is triggered to Super Admins.
