import path from 'path';
import dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('supabase.com')
    ? { rejectUnauthorized: false }
    : undefined,
  max: 2,
});

const NOV_START_UNIX = Math.floor(new Date('2026-11-01T00:00:00+05:30').getTime() / 1000);
const NOV_END_UNIX = Math.floor(new Date('2026-11-30T23:59:59+05:30').getTime() / 1000);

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
  const keyId = process.env.RAZORPAY_KEY_ID_VASTUSHIKHAR_VASTU;
  const keySecret = process.env.RAZORPAY_KEY_SECRET_VASTUSHIKHAR_VASTU;
  if (!keyId || !keySecret || keyId.includes('placeholder')) {
    throw new Error('RAZORPAY_KEY_ID_VASTUSHIKHAR_VASTU / RAZORPAY_KEY_SECRET_VASTUSHIKHAR_VASTU missing');
  }
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

async function fetchRzpWindow(auth: string, fromUnix: number, toUnix: number, attempt = 1): Promise<RzpPayment[]> {
  const items: RzpPayment[] = [];
  let skip = 0;
  const count = 100;

  while (true) {
    const url = `https://api.razorpay.com/v1/payments?from=${fromUnix}&to=${toUnix}&count=${count}&skip=${skip}&expand[]=card`;
    const res = await fetch(url, { headers: { Authorization: auth }, signal: AbortSignal.timeout(25000) });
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
      if (item.created_at >= NOV_START_UNIX && item.created_at <= NOV_END_UNIX) {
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

async function ensureTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vastushikhar_vastu_razorpay_november_raw_payments (
      LIKE razorpay_november_raw_payments INCLUDING DEFAULTS INCLUDING CONSTRAINTS
    );
    CREATE UNIQUE INDEX IF NOT EXISTS uq_vsv_rzp_nov_payment_id
      ON vastushikhar_vastu_razorpay_november_raw_payments (razorpay_payment_id);
    CREATE INDEX IF NOT EXISTS idx_vsv_rzp_nov_created_at
      ON vastushikhar_vastu_razorpay_november_raw_payments (razorpay_created_at);
    CREATE INDEX IF NOT EXISTS idx_vsv_rzp_nov_status
      ON vastushikhar_vastu_razorpay_november_raw_payments (status);
    CREATE INDEX IF NOT EXISTS idx_vsv_rzp_nov_contact
      ON vastushikhar_vastu_razorpay_november_raw_payments (contact);
    CREATE INDEX IF NOT EXISTS idx_vsv_rzp_nov_order_id
      ON vastushikhar_vastu_razorpay_november_raw_payments (order_id);
  `);
}

async function upsertPayments(items: RzpPayment[]): Promise<number> {
  if (items.length === 0) return 0;
  const deduped = new Map<string, RzpPayment>();
  for (const p of items) deduped.set(p.id, p);

  const allRows = Array.from(deduped.values());
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const CHUNK = 50;
    for (let i = 0; i < allRows.length; i += CHUNK) {
      const slice = allRows.slice(i, i + CHUNK);
      const valuesSql: string[] = [];
      const params: any[] = [];
      let idx = 1;
      for (const p of slice) {
        const placeholders: string[] = [];
        const rowVals = [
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
        ];
        for (const v of rowVals) {
          params.push(v);
          placeholders.push(`$${idx++}`);
        }
        valuesSql.push(`(${placeholders.join(',')})`);
      }

      await client.query(
        `
        INSERT INTO vastushikhar_vastu_razorpay_november_raw_payments (
          razorpay_payment_id, entity, amount, amount_inr, currency, status,
          order_id, invoice_id, international, method, amount_refunded, refund_status,
          captured, description, card_id, card_details, bank, wallet, vpa,
          email, contact, fee, tax, error_code, error_description, error_source,
          error_step, error_reason, acquirer_data, upi, notes,
          razorpay_created_at_unix, razorpay_created_at, raw_payload
        ) VALUES ${valuesSql.join(',')}
        ON CONFLICT (razorpay_payment_id) DO UPDATE SET
          status = EXCLUDED.status,
          amount_refunded = EXCLUDED.amount_refunded,
          refund_status = EXCLUDED.refund_status,
          captured = EXCLUDED.captured,
          card_details = COALESCE(EXCLUDED.card_details, vastushikhar_vastu_razorpay_november_raw_payments.card_details),
          acquirer_data = EXCLUDED.acquirer_data,
          upi = EXCLUDED.upi,
          notes = EXCLUDED.notes,
          raw_payload = EXCLUDED.raw_payload,
          fetched_at = NOW()
        `,
        params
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

async function run() {
  const auth = getRazorpayAuthHeader();
  await ensureTable();

  console.log('Fetching Vastu Shikhar Vastu Razorpay payments for Nov 2026 (2026-11-01 -> 2026-11-30 IST)...');
  const allItems: RzpPayment[] = [];
  for (let day = 1; day <= 30; day++) {
    const dStr = `2026-11-${String(day).padStart(2, '0')}`;
    const startUnix = Math.floor(new Date(`${dStr}T00:00:00+05:30`).getTime() / 1000);
    const endUnix = Math.floor(new Date(`${dStr}T23:59:59+05:30`).getTime() / 1000);
    const dayItems = await fetchRzpWindow(auth, startUnix, endUnix);
    if (dayItems.length > 0) {
      allItems.push(...dayItems);
    }
  }

  const totalUpserted = await upsertPayments(allItems);

  const [summary, keysRes] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*)::int AS total_rows,
        COUNT(*) FILTER (WHERE status = 'captured')::int AS captured_count,
        COUNT(*) FILTER (WHERE status = 'failed')::int AS failed_count,
        COUNT(*) FILTER (WHERE status = 'refunded')::int AS refunded_count,
        MIN(razorpay_created_at AT TIME ZONE 'Asia/Kolkata')::text AS min_ist,
        MAX(razorpay_created_at AT TIME ZONE 'Asia/Kolkata')::text AS max_ist,
        COALESCE(SUM(amount_inr) FILTER (WHERE status = 'captured'), 0)::numeric(12,2) AS captured_inr
      FROM vastushikhar_vastu_razorpay_november_raw_payments
    `),
    pool.query(`
      SELECT DISTINCT jsonb_object_keys(notes) AS k
      FROM vastushikhar_vastu_razorpay_november_raw_payments
      WHERE jsonb_typeof(notes) = 'object'
    `),
  ]);

  console.log('VSV_RZP_NOV_SUMMARY:', JSON.stringify({
    totalUpserted,
    ...summary.rows[0],
    noteKeys: keysRes.rows.map((r: any) => r.k),
  }));
  await pool.end();
}

run()
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('VastuShikhar Vastu Razorpay fetch failed:', err);
    await pool.end();
    process.exit(1);
  });
