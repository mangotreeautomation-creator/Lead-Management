import path from 'path';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('supabase.com')
    ? { rejectUnauthorized: false }
    : undefined,
});

const DEC_START_UNIX = Math.floor(new Date('2026-12-01T00:00:00+05:30').getTime() / 1000);
const DEC_END_UNIX = Math.min(
  Math.floor(Date.now() / 1000) + 3600,
  Math.floor(new Date('2026-12-31T23:59:59+05:30').getTime() / 1000)
);

interface RzpPayment {
  id: string;
  entity?: string;
  amount: number;
  currency?: string;
  status: string;
  order_id?: string | null;
  invoice_id?: string | null;
  international?: boolean;
  method?: string | null;
  amount_refunded?: number;
  refund_status?: string | null;
  captured?: boolean;
  description?: string | null;
  card_id?: string | null;
  card?: Record<string, unknown> | null;
  bank?: string | null;
  wallet?: string | null;
  vpa?: string | null;
  email?: string | null;
  contact?: string | null;
  fee?: number | null;
  tax?: number | null;
  error_code?: string | null;
  error_description?: string | null;
  error_source?: string | null;
  error_step?: string | null;
  error_reason?: string | null;
  acquirer_data?: Record<string, unknown> | null;
  upi?: Record<string, unknown> | null;
  notes?: Record<string, unknown> | unknown[] | null;
  created_at: number;
}

function getRazorpayAuthHeader(): string {
  const keyId = process.env.RAZORPAY_KEY_ID_VASTUWHEEL;
  const keySecret = process.env.RAZORPAY_KEY_SECRET_VASTUWHEEL;
  if (!keyId || !keySecret || keyId.includes('placeholder')) {
    throw new Error('RAZORPAY_KEY_ID_VASTUWHEEL / RAZORPAY_KEY_SECRET_VASTUWHEEL missing or invalid');
  }
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

async function fetchRzpWindow(auth: string, fromUnix: number, toUnix: number, attempt = 1): Promise<RzpPayment[]> {
  const items: RzpPayment[] = [];
  let skip = 0;
  const count = 100;

  while (true) {
    const url = `https://api.razorpay.com/v1/payments?from=${fromUnix}&to=${toUnix}&count=${count}&skip=${skip}&expand[]=card`;
    const res = await fetch(url, { headers: { Authorization: auth } });
    if (res.status === 429 || res.status >= 500) {
      if (attempt >= 5) throw new Error(`Razorpay HTTP ${res.status} at skip=${skip}`);
      await new Promise((r) => setTimeout(r, 1200 * attempt));
      return fetchRzpWindow(auth, fromUnix, toUnix, attempt + 1);
    }
    const body = (await res.json()) as { items?: RzpPayment[]; error?: { description?: string } };
    if (!res.ok) {
      if (skip >= 900 && (body.error?.description?.toLowerCase().includes('skip') || res.status === 400)) {
        const mid = Math.floor((fromUnix + toUnix) / 2);
        if (mid > fromUnix && mid < toUnix) {
          const left = await fetchRzpWindow(auth, fromUnix, mid);
          const right = await fetchRzpWindow(auth, mid + 1, toUnix);
          return [...left, ...right];
        }
      }
      throw new Error(`Razorpay API error (${res.status}): ${body.error?.description || JSON.stringify(body)}`);
    }

    const page = body.items || [];
    for (const item of page) {
      if (item.created_at >= DEC_START_UNIX && item.created_at <= DEC_END_UNIX) {
        items.push(item);
      }
    }

    if (page.length < count) break;
    skip += count;
    if (skip >= 1000 && toUnix - fromUnix > 60) {
      const mid = Math.floor((fromUnix + toUnix) / 2);
      const left = await fetchRzpWindow(auth, fromUnix, mid);
      const right = await fetchRzpWindow(auth, mid + 1, toUnix);
      return [...left, ...right];
    }
  }

  return items;
}

async function ensureDecemberRazorpayTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS razorpay_december_raw_payments (
      LIKE razorpay_november_raw_payments INCLUDING DEFAULTS INCLUDING CONSTRAINTS
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_rzp_dec_payment_id ON razorpay_december_raw_payments (razorpay_payment_id);
    CREATE INDEX IF NOT EXISTS idx_rzp_dec_created_at ON razorpay_december_raw_payments (razorpay_created_at);
    CREATE INDEX IF NOT EXISTS idx_rzp_dec_status ON razorpay_december_raw_payments (status);
    CREATE INDEX IF NOT EXISTS idx_rzp_dec_contact ON razorpay_december_raw_payments (contact);
    CREATE INDEX IF NOT EXISTS idx_rzp_dec_order_id ON razorpay_december_raw_payments (order_id);
  `);
}

async function upsertPayments(items: RzpPayment[]): Promise<number> {
  if (items.length === 0) return 0;
  const deduped = new Map<string, RzpPayment>();
  for (const p of items) deduped.set(p.id, p);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const p of deduped.values()) {
      await client.query(
        `
        INSERT INTO razorpay_december_raw_payments (
          razorpay_payment_id, entity, amount, amount_inr, currency, status,
          order_id, invoice_id, international, method, amount_refunded, refund_status,
          captured, description, card_id, card_details, bank, wallet, vpa,
          email, contact, fee, tax, error_code, error_description, error_source,
          error_step, error_reason, acquirer_data, upi, notes,
          razorpay_created_at_unix, razorpay_created_at, raw_payload
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11, $12,
          $13, $14, $15, $16, $17, $18, $19,
          $20, $21, $22, $23, $24, $25, $26,
          $27, $28, $29, $30, $31,
          $32, $33, $34
        )
        ON CONFLICT (razorpay_payment_id) DO UPDATE SET
          status = EXCLUDED.status,
          amount_refunded = EXCLUDED.amount_refunded,
          refund_status = EXCLUDED.refund_status,
          captured = EXCLUDED.captured,
          card_details = COALESCE(EXCLUDED.card_details, razorpay_december_raw_payments.card_details),
          acquirer_data = EXCLUDED.acquirer_data,
          upi = EXCLUDED.upi,
          notes = EXCLUDED.notes,
          raw_payload = EXCLUDED.raw_payload,
          fetched_at = NOW()
        `,
        [
          p.id,
          p.entity || 'payment',
          Number(p.amount || 0),
          Number(p.amount || 0) / 100,
          p.currency || 'INR',
          p.status,
          p.order_id || null,
          p.invoice_id || null,
          Boolean(p.international),
          p.method || null,
          Number(p.amount_refunded || 0),
          p.refund_status || null,
          Boolean(p.captured),
          p.description || null,
          p.card_id || null,
          p.card ? JSON.stringify(p.card) : null,
          p.bank || null,
          p.wallet || null,
          p.vpa || null,
          p.email || null,
          p.contact || null,
          p.fee != null ? Number(p.fee) : null,
          p.tax != null ? Number(p.tax) : null,
          p.error_code || null,
          p.error_description || null,
          p.error_source || null,
          p.error_step || null,
          p.error_reason || null,
          p.acquirer_data ? JSON.stringify(p.acquirer_data) : null,
          p.upi ? JSON.stringify(p.upi) : null,
          p.notes ? JSON.stringify(p.notes) : '{}',
          Number(p.created_at),
          new Date(Number(p.created_at) * 1000),
          JSON.stringify(p),
        ]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  return deduped.size;
}

async function fetchDecemberRazorpay() {
  const auth = getRazorpayAuthHeader();
  await ensureDecemberRazorpayTable();

  const endIst = new Date(DEC_END_UNIX * 1000 + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
  console.log(`Fetching GlobalInch Razorpay payments from 2026-12-01 through ${endIst} (IST)...`);

  let totalUpserted = 0;
  let cur = new Date('2026-12-01T00:00:00+05:30');

  while (cur.getTime() / 1000 <= DEC_END_UNIX) {
    const istDate = new Date(cur.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    const dayFrom = Math.max(
      DEC_START_UNIX,
      Math.floor(new Date(`${istDate}T00:00:00+05:30`).getTime() / 1000)
    );
    const dayTo = Math.min(
      DEC_END_UNIX,
      Math.floor(new Date(`${istDate}T23:59:59+05:30`).getTime() / 1000)
    );

    const items = await fetchRzpWindow(auth, dayFrom, dayTo);
    if (items.length > 0) {
      const saved = await upsertPayments(items);
      totalUpserted += saved;
      console.log(`  ${istDate} -> ${saved} payments`);
    }
    cur = new Date(cur.getTime() + 24 * 3600 * 1000);
  }

  const summary = await pool.query(`
    SELECT
      COUNT(*)::int AS total_rows,
      COUNT(*) FILTER (WHERE status = 'captured')::int AS captured_count,
      COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_count,
      to_char(MIN(razorpay_created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD HH24:MI:SS') AS min_ist,
      to_char(MAX(razorpay_created_at AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD HH24:MI:SS') AS max_ist,
      COALESCE(SUM(CASE WHEN status = 'captured' THEN amount_inr ELSE 0 END), 0)::numeric(12,2) AS captured_inr
    FROM razorpay_december_raw_payments
  `);
  console.log('RAZORPAY_DEC_SUMMARY:', JSON.stringify({ totalUpserted, ...summary.rows[0] }));
  await pool.end();
}

fetchDecemberRazorpay()
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('December Razorpay fetch failed:', err);
    await pool.end();
    process.exit(1);
  });
