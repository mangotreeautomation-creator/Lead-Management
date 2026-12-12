import path from 'path';
import dotenv from 'dotenv';
import { pool } from '../database/client';
import { journeysService } from '../modules/journeys/journeys.service';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function run() {
  console.log('Merging & building unified Vastu Shikhar -> Vastu customer_journeys...');
  const rebuild = await journeysService.rebuildJourneys('VASTU_SHIKHAR', 'VASTU');
  console.log('VSV_REBUILD_SUMMARY:', JSON.stringify(rebuild));

  const [verify, attrMix, plans, globalCheck] = await Promise.all([
    pool.query(`
      SELECT
        COUNT(*)::int AS total_journeys,
        COUNT(*) FILTER (WHERE is_internal_test = FALSE)::int AS live_journeys,
        COUNT(*) FILTER (WHERE final_status = 'CAPTURED' AND is_internal_test = FALSE)::int AS captured_live,
        COUNT(*) FILTER (WHERE final_status = 'FAILED' AND is_internal_test = FALSE)::int AS failed_live,
        COUNT(*) FILTER (WHERE upgrade_status IN ('CAPTURED', 'BUMP_CAPTURED') AND is_internal_test = FALSE)::int AS upgraded_live,
        COALESCE(SUM(total_captured_revenue_inr) FILTER (WHERE is_internal_test = FALSE), 0)::numeric(12,2) AS live_captured_inr,
        MIN(last_attempt_at AT TIME ZONE 'Asia/Kolkata')::text AS min_dt,
        MAX(last_attempt_at AT TIME ZONE 'Asia/Kolkata')::text AS max_dt
      FROM vastushikhar_vastu_customer_journeys
    `),
    pool.query(`
      SELECT attribution_status, COUNT(*)::int AS cnt, COALESCE(SUM(total_captured_revenue_inr), 0)::numeric(12,2) AS rev
      FROM vastushikhar_vastu_customer_journeys
      WHERE is_internal_test = FALSE
      GROUP BY 1 ORDER BY cnt DESC
    `),
    pool.query(`
      SELECT product_plan, COUNT(*)::int AS cnt, COALESCE(SUM(total_captured_revenue_inr), 0)::numeric(12,2) AS rev
      FROM vastushikhar_vastu_customer_journeys
      WHERE is_internal_test = FALSE
      GROUP BY 1 ORDER BY cnt DESC LIMIT 10
    `),
    pool.query(`SELECT COUNT(*)::int AS globalinch_cj FROM customer_journeys`),
  ]);

  console.log('VSV_VERIFY:', JSON.stringify({
    stats: verify.rows[0],
    attributionMix: attrMix.rows,
    topPlans: plans.rows,
    globalinch_cj: globalCheck.rows[0].globalinch_cj,
  }));
  await pool.end();
}

run()
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('VSV rebuild failed:', err);
    await pool.end();
    process.exit(1);
  });
