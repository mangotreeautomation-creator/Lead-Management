import { Pool } from 'pg';
import * as dotenv from 'dotenv';

dotenv.config();

async function wipeAllTelemetryData() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    console.log('Starting complete telemetry & dummy data wipe...');
    await client.query('BEGIN');

    const tablesToTruncate = [
      'activity_events',
      'ai_element_agents',
      'ai_element_calls',
      'attribution_touchpoints',
      'audit_logs',
      'automation_executions',
      'automation_workflows',
      'background_jobs',
      'business_units',
      'call_transcripts',
      'captured_payments',
      'conversion_attributions',
      'customer_identifiers',
      'customers',
      'data_mapping_rules',
      'landing_pages',
      'lead_status_history',
      'lead_touchpoints',
      'leads',
      'meta_ad_sets',
      'meta_ads',
      'meta_business_accounts',
      'meta_campaigns',
      'meta_insights_daily',
      'meta_insights_realtime',
      'meta_sync_errors',
      'meta_sync_runs',
      'payment_attempts',
      'payment_orders',
      'payment_reconciliation',
      'products',
      'quarantined_synthetic_records',
      'raw_webhook_events',
      'refunds',
      'sessions',
      'source_accounts',
      'tenant_integrations',
      'tracking_parameters',
      'video_creatives',
      'wati_accounts',
      'wati_messages',
      'whatsapp_ai_accounts',
      'whatsapp_ai_conversations',
      'whatsapp_ai_messages',
    ];

    await client.query(`TRUNCATE TABLE ${tablesToTruncate.join(', ')} RESTART IDENTITY CASCADE`);

    // Remove test/signup users & tenants, preserving only internal admin & primary company structure
    await client.query("DELETE FROM user_accounts WHERE email <> 'admin@leadpulse.io'");
    await client.query("DELETE FROM companies WHERE code NOT IN ('GLOBALINCH', 'MANGO_TREE', 'VASTU_SHIKHAR')");
    await client.query("DELETE FROM tenants WHERE slug <> 'leadpulse-primary'");

    await client.query('COMMIT');
    console.log(`Successfully wiped ${tablesToTruncate.length} telemetry & dummy data tables.`);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

wipeAllTelemetryData()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Error wiping data:', err);
    process.exit(1);
  });
