import path from 'path';
import dotenv from 'dotenv';
import { pool } from '../database/client';
import { journeysService } from '../modules/journeys/journeys.service';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

async function mergeHistoricalAndRebuild() {
  const backupCheck = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM backup_pre_merge_customer_journeys) AS bk_cj,
      (SELECT COUNT(*)::int FROM backup_pre_merge_razorpay_raw_payments) AS bk_rzp,
      (SELECT COUNT(*)::int FROM backup_pre_merge_meta_raw_insights) AS bk_meta
  `);
  const bk = backupCheck.rows[0];
  if (!bk || bk.bk_cj === 0 || bk.bk_rzp === 0 || bk.bk_meta === 0) {
    throw new Error('Safety abort: pre-merge backup tables are empty or missing.');
  }
  console.log('Verified pre-merge backup snapshot:', bk);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Merge pre-November Razorpay payments into live razorpay_november_raw_payments (idempotent on razorpay_payment_id)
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
      FROM razorpay_pre_november_raw_payments
      ON CONFLICT (razorpay_payment_id) DO NOTHING
    `);

    // Merge pre-November Meta insights into live meta_november_raw_insights (idempotent on account+ad+date_start+date_stop)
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
      FROM meta_pre_november_raw_insights
      ON CONFLICT (ad_account_id, ad_id, date_start, date_stop) DO NOTHING
    `);

    await client.query('COMMIT');
    console.log('MERGED_RAW:', JSON.stringify({
      insertedRazorpayRows: rzpMerge.rowCount,
      insertedMetaRows: metaMerge.rowCount,
    }));
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  console.log('Rebuilding unified customer_journeys across complete historical dataset...');
  const rebuildSummary = await journeysService.rebuildJourneys();
  console.log('REBUILD_SUMMARY:', JSON.stringify(rebuildSummary));

  const verify = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM razorpay_november_raw_payments) AS raw_rzp,
      (SELECT COUNT(*)::int FROM meta_november_raw_insights) AS raw_meta,
      (SELECT COUNT(*)::int FROM customer_journeys) AS total_journeys,
      (SELECT COUNT(*) FILTER (WHERE is_internal_test = FALSE)::int FROM customer_journeys) AS live_journeys,
      (SELECT COUNT(*) FILTER (WHERE failed_attempts_count >= 3)::int FROM customer_journeys) AS multi_failed_3plus,
      (SELECT MIN(last_attempt_at AT TIME ZONE 'Asia/Kolkata')::text FROM customer_journeys) AS min_dt,
      (SELECT MAX(last_attempt_at AT TIME ZONE 'Asia/Kolkata')::text FROM customer_journeys) AS max_dt,
      (SELECT COALESCE(SUM(total_captured_revenue_inr), 0)::numeric(12,2) FROM customer_journeys WHERE is_internal_test = FALSE) AS live_captured_inr,
      (SELECT COALESCE(SUM(spend), 0)::numeric(12,2) FROM meta_november_raw_insights) AS total_meta_spend
  `);
  console.log('FINAL_DB_VERIFY:', JSON.stringify(verify.rows[0]));
  await pool.end();
}

mergeHistoricalAndRebuild()
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error('Merge & Rebuild failed:', err);
    await pool.end();
    process.exit(1);
  });
