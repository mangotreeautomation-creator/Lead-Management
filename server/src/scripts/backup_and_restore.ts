import fs from 'fs';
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

const BACKUP_DIR = path.resolve(__dirname, '../../backups/pre_merge_20261210');

async function createBackup() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  await pool.query(`
    CREATE TABLE IF NOT EXISTS backup_pre_merge_customer_journeys (
      LIKE customer_journeys INCLUDING ALL
    );
    TRUNCATE TABLE backup_pre_merge_customer_journeys;
    INSERT INTO backup_pre_merge_customer_journeys SELECT * FROM customer_journeys;

    CREATE TABLE IF NOT EXISTS backup_pre_merge_razorpay_raw_payments (
      LIKE razorpay_november_raw_payments INCLUDING ALL
    );
    TRUNCATE TABLE backup_pre_merge_razorpay_raw_payments;
    INSERT INTO backup_pre_merge_razorpay_raw_payments SELECT * FROM razorpay_november_raw_payments;

    CREATE TABLE IF NOT EXISTS backup_pre_merge_meta_raw_insights (
      LIKE meta_november_raw_insights INCLUDING ALL
    );
    TRUNCATE TABLE backup_pre_merge_meta_raw_insights;
    INSERT INTO backup_pre_merge_meta_raw_insights SELECT * FROM meta_november_raw_insights;
  `);

  const [cj, rzp, meta] = await Promise.all([
    pool.query('SELECT * FROM backup_pre_merge_customer_journeys'),
    pool.query('SELECT * FROM backup_pre_merge_razorpay_raw_payments'),
    pool.query('SELECT * FROM backup_pre_merge_meta_raw_insights'),
  ]);

  fs.writeFileSync(path.join(BACKUP_DIR, 'customer_journeys.json'), JSON.stringify(cj.rows));
  fs.writeFileSync(path.join(BACKUP_DIR, 'razorpay_november_raw_payments.json'), JSON.stringify(rzp.rows));
  fs.writeFileSync(path.join(BACKUP_DIR, 'meta_november_raw_insights.json'), JSON.stringify(meta.rows));

  console.log('BACKUP_COMPLETE:', JSON.stringify({
    backupDir: BACKUP_DIR,
    customer_journeys: cj.rows.length,
    razorpay_november_raw_payments: rzp.rows.length,
    meta_november_raw_insights: meta.rows.length,
  }));
}

async function restoreBackup() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE TABLE customer_journeys');
    await client.query('INSERT INTO customer_journeys SELECT * FROM backup_pre_merge_customer_journeys');
    await client.query('TRUNCATE TABLE razorpay_november_raw_payments');
    await client.query('INSERT INTO razorpay_november_raw_payments SELECT * FROM backup_pre_merge_razorpay_raw_payments');
    await client.query('TRUNCATE TABLE meta_november_raw_insights');
    await client.query('INSERT INTO meta_november_raw_insights SELECT * FROM backup_pre_merge_meta_raw_insights');
    await client.query('COMMIT');
    console.log('RESTORE_COMPLETE: Restored live tables from backup_pre_merge_* snapshots.');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

const mode = process.argv.includes('--restore') ? 'restore' : 'backup';
(mode === 'restore' ? restoreBackup() : createBackup())
  .then(async () => {
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error(`Backup/Restore (${mode}) failed:`, err);
    await pool.end();
    process.exit(1);
  });
