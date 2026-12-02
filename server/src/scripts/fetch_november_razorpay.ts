import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

async function fetchNovemberRazorpay() {
  const keyId = process.env.RAZORPAY_KEY_ID_VASTUWHEEL;
  const keySecret = process.env.RAZORPAY_KEY_SECRET_VASTUWHEEL;

  if (!keyId || !keySecret || keyId.includes('placeholder')) {
    throw new Error('Missing valid Razorpay API credentials in server/.env');
  }

  const authHeader = `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  let totalFetched = 0;
  let totalUpserted = 0;
  const statusCounts: Record<string, number> = {};

  console.log('============================================================');
  console.log('Fetching FULL November 2026 Razorpay Payments (Nov 1 - Nov 30 IST)');
  console.log('Target Table: razorpay_november_raw_payments (standalone)');
  console.log('============================================================');

  // Iterate day by day from 2026-11-01 to 2026-11-30 IST so we never hit skip limits
  for (let day = 1; day <= 30; day++) {
    const dayStr = String(day).padStart(2, '0');
    const fromSec = Math.floor(new Date(`2026-11-${dayStr}T00:00:00+05:30`).getTime() / 1000);
    const toSec = Math.floor(new Date(`2026-11-${dayStr}T23:59:59+05:30`).getTime() / 1000);

    let skip = 0;
    const count = 100;
    let hasMore = true;
    let dayTotal = 0;

    while (hasMore) {
      const url = `https://api.razorpay.com/v1/payments?from=${fromSec}&to=${toSec}&count=${count}&skip=${skip}&expand[]=card`;
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Razorpay HTTP ${res.status} on Nov ${dayStr}: ${errText}`);
      }

      const body = (await res.json()) as any;
      const items: any[] = body.items || [];

      for (const p of items) {
        totalFetched++;
        dayTotal++;
        statusCounts[p.status || 'unknown'] = (statusCounts[p.status || 'unknown'] || 0) + 1;

        await pool.query(
          `INSERT INTO razorpay_november_raw_payments (
            razorpay_payment_id, entity, amount, amount_inr, currency, status,
            order_id, invoice_id, international, method, amount_refunded, refund_status,
            captured, description, card_id, card_details, bank, wallet, vpa, email, contact,
            fee, tax, error_code, error_description, error_source, error_step, error_reason,
            acquirer_data, upi, notes, razorpay_created_at_unix, razorpay_created_at, raw_payload
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11, $12,
            $13, $14, $15, $16, $17, $18, $19, $20, $21,
            $22, $23, $24, $25, $26, $27, $28,
            $29, $30, $31, $32, $33, $34
          )
          ON CONFLICT (razorpay_payment_id) DO UPDATE SET
            status = EXCLUDED.status,
            amount_refunded = EXCLUDED.amount_refunded,
            refund_status = EXCLUDED.refund_status,
            captured = EXCLUDED.captured,
            fee = EXCLUDED.fee,
            tax = EXCLUDED.tax,
            notes = EXCLUDED.notes,
            raw_payload = EXCLUDED.raw_payload,
            fetched_at = NOW()`,
          [
            p.id,
            p.entity || 'payment',
            p.amount || 0,
            Number(((p.amount || 0) / 100).toFixed(2)),
            p.currency || 'INR',
            p.status || null,
            p.order_id || null,
            p.invoice_id || null,
            p.international ?? null,
            p.method || null,
            p.amount_refunded ?? 0,
            p.refund_status || null,
            p.captured ?? null,
            p.description || null,
            p.card_id || null,
            p.card ? JSON.stringify(p.card) : null,
            p.bank || null,
            p.wallet || null,
            p.vpa || null,
            p.email || null,
            p.contact || null,
            p.fee ?? null,
            p.tax ?? null,
            p.error_code || null,
            p.error_description || null,
            p.error_source || null,
            p.error_step || null,
            p.error_reason || null,
            p.acquirer_data ? JSON.stringify(p.acquirer_data) : null,
            p.upi ? JSON.stringify(p.upi) : null,
            p.notes ? JSON.stringify(p.notes) : null,
            p.created_at || null,
            p.created_at ? new Date(p.created_at * 1000) : null,
            JSON.stringify(p),
          ]
        );
        totalUpserted++;
      }

      if (items.length < count) {
        hasMore = false;
      } else {
        skip += count;
      }
    }

    console.log(`  Nov ${dayStr}, 2026 -> fetched ${dayTotal} payments`);
  }

  const countRes = await pool.query('SELECT count(*), min(razorpay_created_at) AS min_dt, max(razorpay_created_at) AS max_dt FROM razorpay_november_raw_payments');
  console.log('============================================================');
  console.log('✔ November 2026 Razorpay Fetch Complete!');
  console.log('  Total API records fetched:', totalFetched);
  console.log('  Total DB rows stored:', countRes.rows[0].count);
  console.log('  Date Range:', countRes.rows[0].min_dt, 'to', countRes.rows[0].max_dt);
  console.log('  Status breakdown:', statusCounts);
  console.log('============================================================');

  await pool.end();
}

fetchNovemberRazorpay()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Razorpay fetch failed:', err.message);
    process.exit(1);
  });
