# LeadPulse Enterprise — Environment Configuration Reference

## 1. Architecture Environment Layout
LeadPulse Enterprise uses environment variables for operational configuration across the Next.js frontend and Fastify backend.

---

## 2. Fastify Backend Configuration (`server/.env`)

| Variable | Type | Default | Description |
|---|---|---|---|
| `PORT` | number | `4000` | Port on which the Fastify API server listens |
| `HOST` | string | `127.0.0.1` | Network interface binding |
| `NODE_ENV` | string | `development` | Runtime mode (`development`, `production`, `test`) |
| `DATABASE_URL` | string | `postgres://lead_app_user:dev_secret_lead_pass_2026@localhost:5432/lead_management_dev` | PostgreSQL 16 connection string |
| `JWT_SECRET` | string | `super_jwt_secret_dev_leadpulse_2026` | Secret key for signing and verifying user JWT tokens |
| `JWT_EXPIRES_IN` | string | `7d` | Token validity period |
| `ENCRYPTION_MASTER_KEY` | string | `0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef` | 32-byte hexadecimal key for AES-256-GCM vault |
| `RAZORPAY_KEY_ID` | string | `rzp_live_placeholder` | Fallback primary Razorpay key |
| `RAZORPAY_KEY_SECRET` | string | `rzp_secret_placeholder` | Fallback primary Razorpay secret |
| `RAZORPAY_WEBHOOK_SECRET` | string | `wh_secret_placeholder` | Fallback primary webhook secret |
| `META_APP_ID` | string | `meta_app_id_placeholder` | Meta Marketing App ID |
| `META_APP_SECRET` | string | `meta_app_secret_placeholder` | Meta Marketing App Secret |
| `META_SYSTEM_USER_TOKEN` | string | `EAAG_placeholder` | Long-lived Meta System User Token |

---

## 3. Next.js Frontend Configuration (`leadpulse-theme-lab/.env.local`)

| Variable | Type | Default | Description |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | string | `http://127.0.0.1:4000` | Fastify backend API base URL |
| `NEXT_PUBLIC_APP_NAME` | string | `LeadPulse Enterprise` | Application display name |
| `NEXT_PUBLIC_DEFAULT_TENANT` | string | `leadpulse-primary` | Default fallback tenant slug |
| `NEXT_PUBLIC_ENABLE_REGISTRATION` | boolean | `true` | Allows self-service tenant registration |
| `NEXT_PUBLIC_ENABLE_ONBOARDING_WIZARD` | boolean | `true` | Enables interactive 5-step onboarding wizard |

---

## 4. Production Security Checklist for Environment Variables
1. **Never commit `.env` or `.env.local` to git repositories.**
2. In production, generate a cryptographically strong 32-byte key for `ENCRYPTION_MASTER_KEY`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
3. Use a managed secret manager (AWS Secrets Manager, GCP Secret Manager, or Vault) when deploying to containerized cloud platforms.
