import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { pool } from '../database/client';
import { journeysService } from '../modules/journeys/journeys.service';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const BACKUP_DIR = path.resolve(__dirname, '../../backups/pre_dec_merge_20261211');

async function createPreDecBackup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS backup_pre_dec_merge_customer_journeys (
      LIKE customer_journeys INCLUDING ALL
    );
    TRUNCATE TABLE backup_pre_dec_merge_customer_journeys;
    INSERT INTO backup_pre_dec_merge_customer_journeys SELECT * FROM customer_journeys;

    CREATE TABLE IF NOT EXISTS backup_pre_dec_merge_razorpay_raw_payments (
      LIKE razorpay_november_raw_payments INCLUDING ALL
    );
    TRUNCATE TABLE backup_pre_dec_merge_razorpay_raw_payments;
    INSERT INTO backup_pre_dec_merge_razorpay_raw_payments SELECT * FROM razorpay_november_raw_payments;

    CREATE TABLE IF NOT EXISTS backup_pre_dec_merge_meta_raw_insights (
      LIKE meta_november_raw_insights INCLUDING ALL
    );
    TRUNCATE TABLE backup_pre_dec_merge_meta_raw_insights;
    INSERT INTO backup_pre_dec_merge_meta_raw_insights SELECT * FROM meta_november_raw_insights;
  `);

  const [cj, rzp, meta] = await Promise.all([
    pool.query('SELECT * FROM backup_pre_dec_merge_customer_journeys'),
    pool.query('SELECT * FROM backup_pre_dec_merge_razorpay_raw_payments'),
    pool.query('SELECT * FROM backup_pre_dec_merge_meta_raw_insights'),
  ]);

  fs.writeFileSync(path.join(BACKUP_DIR, 'customer_journeys.json'), JSON.stringify(cj.rows));
  fs.writeFileSync(path.join(BACKUP_DIR, 'razorpay_november_raw_payments.json'), JSON.stringify(rzp.rows));
  fs.writeFileSync(path.join(BACKUP_DIR, 'meta_november_raw_insights.json'), JSON.stringify(meta.rows));

  console.log('PRE_DEC_BACKUP_COMPLETE:', JSON.stringify({
    backupDir: BACKUP_DIR,
    customer_journeys: cj.rows.length,
    razorpay_november_raw_payments: rzp.rows.length,
    meta_november_raw_insights: meta.rows.length,
  }));
}

async function mergeDecemberAndRebuild() {
  await createPreDecBackup();

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const rzpMerge = await client.query(`
      INSERT INTO razorpay_november_raw_payments (
        razorpay_payment_id, entity, amount, amount_inr, currency, status,
        order_id, invoice_id, international, method, amount_refunded, refund_status,
        captured, description, card_id, card_details, bank, wallet, vpa,
        email, contact, fee, tax, error_code, error_description, error_source,
        error_step, error_reason, acquirer_data, upi, notes,
        razorpay_created_at_unix, razorpay_created_at, raw_payload, fetched_at
      )
      SELECT
        razorpay_payment_id, entity, amount, amount_inr, currency, status,
        order_id, invoice_id, international, method, amount_refunded, refund_status,
        captured, description, card_id, card_details, bank, wallet, vpa,
        email, contact, fee, tax, error_code, error_description, error_source,
        error_step, error_reason, acquirer_data, upi, notes,
        razorpay_created_at_unix, razorpay_created_at, raw_payload, fetched_at
      FROM razorpay_december_raw_payments
      ON CONFLICT (razorpay_payment_id) DO NOTHING
    `);

    const metaMerge = await client.query(`
      INSERT INTO meta_november_raw_insights (
        ad_account_id, account_name, account_currency,
        campaign_id, campaign_name, objective, buying_type,
        adset_id, adset_name, optimization_goal,
        ad_id, ad_name, effective_status, creative_id, creative_name, thumbnail_url,
        date_start, date_stop, spend, impressions, reach, frequency,
        clicks, unique_clicks, ctr, unique_ctr, cpc, cpm, cpp, cost_per_unique_click,
        inline_link_clicks, inline_link_click_ctr, cost_per_inline_link_click,
        inline_post_engagement, cost_per_inline_post_engagement, social_spend,
        outbound_clicks, outbound_clicks_ctr, cost_per_outbound_click,
        actions, unique_actions, action_values, cost_per_action_type, cost_per_unique_action_type,
        conversions, conversion_values, cost_per_conversion,
        purchase_roas, website_purchase_roas, website_ctr,
        video_play_actions, video_p25_watched_actions, video_p50_watched_actions,
        video_p75_watched_actions, video_p95_watched_actions, video_p100_watched_actions,
        video_thruplay_watched_actions, video_30_sec_watched_actions, video_avg_time_watched_actions,
        quality_ranking, engagement_rate_ranking, conversion_rate_ranking, raw_payload, fetched_at
      )
      SELECT
        ad_account_id, account_name, account_currency,
        campaign_id, campaign_name, objective, buying_type,
        adset_id, adset_name, optimization_goal,
        ad_id, ad_name, effective_status, creative_id, creative_name, thumbnail_url,
        date_start, date_stop, spend, impressions, reach, frequency,
        clicks, unique_clicks, ctr, unique_ctr, cpc, cpm, cpp, cost_per_unique_click,
        inline_link_clicks, inline_link_click_ctr, cost_per_inline_link_click,
        inline_post_engagement, cost_per_inline_post_engagement, social_spend,
        outbound_clicks, outbound_clicks_ctr, cost_per_outbound_click,
        actions, unique_actions, action_values, cost_per_action_type, cost_per_unique_action_type,
        conversions, conversion_values, cost_per_conversion,
        purchase_roas, website_purchase_roas, website_ctr,
        video_play_actions, video_p25_watched_actions, video_p50_watched_actions,
        video_p75_watched_actions, video_p95_watched_actions, video_p100_watched_actions,
        video_thruplay_watched_actions, video_30_sec_watched_actions, video_avg_time_watched_actions,
        quality_ranking, engagement_rate_ranking, conversion_rate_ranking, raw_payload, fetched_at
      FROM meta_december_raw_insights
      ON CONFLICT (ad_account_id, ad_id, date_start, date_stop) DO NOTHING
    `);

    await client.query('COMMIT');
    console.log('MERGED_DEC_RAW:', JSON.stringify({
      insertedRazorpayRows: rzpMerge.rowCount,
      insertedMetaRows: metaMerge.rowCount,
    }));
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  console.log('Rebuilding unified customer_journeys with December data...');
  const rebuildSummary = await journeysService.rebuildJourneys();
  console.log('REBUILD_SUMMARY:', JSON.stringify(rebuildSummary));

  const verify = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM razorpay_november_raw_payments) AS raw_rzp,
      (SELECT COUNT(*)::int FROM meta_november_raw_insights) AS raw_meta,
      (SELECT COUNT(*)::int FROM customer_journeys) AS total_journeys,
      (SELECT COUNT(*) FILTER (WHERE is_internal_test = FALSE)::int FROM customer_journeys) AS live_journeys,
      (SELECT COUNT(*) FILTER (WHERE last_attempt_at >= '2026-12-01'::timestamptz)::int FROM customer_journeys) AS dec_journeys,
      (SELECT MIN(last_attempt_at AT TIME ZONE 'Asia/Kolkata')::text FROM customer_journeys) AS min_dt,
      (SELECT MAX(last_attempt_at AT TIME ZONE 'Asia/Kolkata')::text FROM customer_journeys) AS max_dt,
      (SELECT COALESCE(SUM(total_captured_revenue_inr), 0)::numeric(12,2) FROM customer_journeys WHERE is_internal_test = FALSE) AS live_captured_inr,
      (SELECT COALESCE(SUM(spend), 0)::numeric(12,2) FROM meta_november_raw_insights) AS total_meta_spend
  `);
  console.log('FINAL_DB_VERIFY:', JSON.stringify(verify.rows[0]));
  await pool.end();
}

mergeDecemberAndRebuild()
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('December Merge & Rebuild failed:', err);
    await pool.end();
    process.exit(1);
  });
