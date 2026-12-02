import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

async function createStandaloneNovemberTables() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    console.log('Creating standalone November staging tables (no UI connection)...');

    await client.query(`
      CREATE TABLE IF NOT EXISTS razorpay_november_raw_payments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        razorpay_payment_id VARCHAR(100) NOT NULL UNIQUE,
        entity VARCHAR(50),
        amount BIGINT NOT NULL,
        amount_inr NUMERIC(12, 2),
        currency VARCHAR(10),
        status VARCHAR(50),
        order_id VARCHAR(100),
        invoice_id VARCHAR(100),
        international BOOLEAN,
        method VARCHAR(50),
        amount_refunded BIGINT,
        refund_status VARCHAR(50),
        captured BOOLEAN,
        description TEXT,
        card_id VARCHAR(100),
        card_details JSONB,
        bank VARCHAR(100),
        wallet VARCHAR(100),
        vpa VARCHAR(255),
        email VARCHAR(255),
        contact VARCHAR(50),
        fee BIGINT,
        tax BIGINT,
        error_code VARCHAR(100),
        error_description TEXT,
        error_source VARCHAR(100),
        error_step VARCHAR(100),
        error_reason VARCHAR(255),
        acquirer_data JSONB,
        upi JSONB,
        notes JSONB,
        razorpay_created_at_unix BIGINT,
        razorpay_created_at TIMESTAMPTZ,
        raw_payload JSONB NOT NULL,
        fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS rzp_nov_created_idx ON razorpay_november_raw_payments (razorpay_created_at);
      CREATE INDEX IF NOT EXISTS rzp_nov_status_idx ON razorpay_november_raw_payments (status);
      CREATE INDEX IF NOT EXISTS rzp_nov_order_idx ON razorpay_november_raw_payments (order_id);
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS meta_november_raw_insights (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        ad_account_id VARCHAR(100) NOT NULL,
        account_name VARCHAR(255),
        account_currency VARCHAR(20),
        campaign_id VARCHAR(100),
        campaign_name VARCHAR(255),
        objective VARCHAR(100),
        buying_type VARCHAR(100),
        adset_id VARCHAR(100),
        adset_name VARCHAR(255),
        optimization_goal VARCHAR(100),
        ad_id VARCHAR(100) NOT NULL,
        ad_name VARCHAR(255),
        effective_status VARCHAR(50),
        creative_id VARCHAR(100),
        creative_name VARCHAR(255),
        thumbnail_url TEXT,
        date_start DATE NOT NULL,
        date_stop DATE NOT NULL,
        spend NUMERIC(14, 4),
        impressions BIGINT,
        reach BIGINT,
        frequency NUMERIC(10, 4),
        clicks BIGINT,
        unique_clicks BIGINT,
        ctr NUMERIC(10, 4),
        unique_ctr NUMERIC(10, 4),
        cpc NUMERIC(12, 4),
        cpm NUMERIC(12, 4),
        cpp NUMERIC(12, 4),
        cost_per_unique_click NUMERIC(12, 4),
        inline_link_clicks BIGINT,
        inline_link_click_ctr NUMERIC(10, 4),
        cost_per_inline_link_click NUMERIC(12, 4),
        inline_post_engagement BIGINT,
        cost_per_inline_post_engagement NUMERIC(12, 4),
        social_spend NUMERIC(14, 4),
        outbound_clicks JSONB,
        outbound_clicks_ctr JSONB,
        cost_per_outbound_click JSONB,
        actions JSONB,
        unique_actions JSONB,
        action_values JSONB,
        cost_per_action_type JSONB,
        cost_per_unique_action_type JSONB,
        conversions JSONB,
        conversion_values JSONB,
        cost_per_conversion JSONB,
        purchase_roas JSONB,
        website_purchase_roas JSONB,
        website_ctr JSONB,
        video_play_actions JSONB,
        video_p25_watched_actions JSONB,
        video_p50_watched_actions JSONB,
        video_p75_watched_actions JSONB,
        video_p95_watched_actions JSONB,
        video_p100_watched_actions JSONB,
        video_thruplay_watched_actions JSONB,
        video_30_sec_watched_actions JSONB,
        video_avg_time_watched_actions JSONB,
        quality_ranking VARCHAR(100),
        engagement_rate_ranking VARCHAR(100),
        conversion_rate_ranking VARCHAR(100),
        raw_payload JSONB NOT NULL,
        fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        UNIQUE (ad_account_id, ad_id, date_start, date_stop)
      );
      CREATE INDEX IF NOT EXISTS meta_nov_date_idx ON meta_november_raw_insights (date_start, date_stop);
      CREATE INDEX IF NOT EXISTS meta_nov_campaign_idx ON meta_november_raw_insights (campaign_id);
      CREATE INDEX IF NOT EXISTS meta_nov_adset_idx ON meta_november_raw_insights (adset_id);
    `);

    console.log('✔ Tables created: razorpay_november_raw_payments & meta_november_raw_insights');
  } finally {
    client.release();
    await pool.end();
  }
}

createStandaloneNovemberTables()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Failed to create November tables:', err);
    process.exit(1);
  });
