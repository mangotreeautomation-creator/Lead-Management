import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema/index';
import { env } from '../config/env';

const { Pool } = pg;

// Automatically enable TLS for cloud Postgres / Supabase pooler connections
const rawDbUrl = (env.DATABASE_URL || '').trim();
const isServerless = Boolean(process.env.VERCEL);
// Vercel serverless functions must use Supabase Transaction Pooler (:6543) to avoid Session Pooler EMAXCONNSESSION limits
const dbUrl =
  isServerless && rawDbUrl.includes('pooler.supabase.com:5432/')
    ? rawDbUrl.replace('pooler.supabase.com:5432/', 'pooler.supabase.com:6543/')
    : rawDbUrl;
const isCloudPostgres =
  Boolean(dbUrl) &&
  !dbUrl.includes('localhost') &&
  !dbUrl.includes('127.0.0.1') &&
  (dbUrl.includes('supabase') || dbUrl.includes('sslmode=') || dbUrl.startsWith('postgres'));

export const pool = new Pool({
  connectionString: dbUrl || undefined,
  min: isServerless ? 0 : env.DB_POOL_MIN,
  max: isServerless ? 12 : env.DB_POOL_MAX,
  idleTimeoutMillis: isServerless ? 5000 : 30000,
  connectionTimeoutMillis: 8000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
  ...(isCloudPostgres ? { ssl: { rejectUnauthorized: false } } : {}),
});

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]', err);
});

export const db = drizzle(pool, { schema });

export async function checkDatabaseHealth(): Promise<{ ok: boolean; timestamp?: string; error?: string }> {
  if (!dbUrl) {
    return { ok: false, error: 'DATABASE_URL environment variable is not configured' };
  }
  try {
    const result = await pool.query('SELECT NOW() as current_time');
    return { ok: true, timestamp: result.rows[0].current_time };
  } catch (err: any) {
    return { ok: false, error: err.message };
  }
}
