import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema/index';
import { env } from '../config/env';

const { Pool } = pg;

// Automatically enable TLS for cloud Postgres / Supabase pooler connections
const dbUrl = (env.DATABASE_URL || '').trim();
const isServerless = Boolean(process.env.VERCEL);
const isCloudPostgres =
  Boolean(dbUrl) &&
  !dbUrl.includes('localhost') &&
  !dbUrl.includes('127.0.0.1') &&
  (dbUrl.includes('supabase') || dbUrl.includes('sslmode=') || dbUrl.startsWith('postgres'));

export const pool = new Pool({
  connectionString: dbUrl || undefined,
  min: isServerless ? 0 : env.DB_POOL_MIN,
  max: isServerless ? Math.min(env.DB_POOL_MAX, 5) : env.DB_POOL_MAX,
  idleTimeoutMillis: isServerless ? 10000 : 30000,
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
