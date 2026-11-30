import { pool } from '../database/client';

async function runBenchmarks() {
  console.log(`\n============================================================`);
  console.log(`LEADPULSE ENTERPRISE — DATABASE QUERY PLANS & BENCHMARKS`);
  console.log(`============================================================\n`);

  const primaryTenantId = 'd3b07384-d113-4e00-a548-e8fa89b33a59';

  // Benchmark 1: Paginated Leads Query with Joins & Tenant Filter
  console.log(`--- BENCHMARK 1: Paginated Leads Query (25 records) ---`);
  const leadQuery = `
    EXPLAIN (ANALYZE, COSTS, BUFFERS)
    SELECT l.id, l.lead_code, l.status, l.score, l.created_at,
           c.full_name AS customer_name, c.phone, c.email,
           cat.name AS category_name, co.name AS company_name
    FROM leads l
    INNER JOIN customers c ON l.customer_id = c.id
    INNER JOIN categories cat ON l.category_id = cat.id
    INNER JOIN companies co ON l.company_id = co.id
    WHERE l.tenant_id = $1
    ORDER BY l.created_at DESC
    LIMIT 25 OFFSET 0;
  `;
  const leadExplain = await pool.query(leadQuery, [primaryTenantId]);
  console.log(leadExplain.rows.map(r => r['QUERY PLAN']).join('\n'));

  // Benchmark 2: Financial Aggregations on captured_payments
  console.log(`\n--- BENCHMARK 2: Captured Payments Revenue Aggregation ---`);
  const payQuery = `
    EXPLAIN (ANALYZE, COSTS, BUFFERS)
    SELECT count(*) AS total_count,
           coalesce(sum(amount_paise), 0) AS total_gross_paise,
           coalesce(sum(fee_paise), 0) AS total_fee_paise,
           coalesce(sum(net_paise), 0) AS total_net_paise
    FROM captured_payments
    WHERE tenant_id = $1 AND status = 'captured';
  `;
  const payExplain = await pool.query(payQuery, [primaryTenantId]);
  console.log(payExplain.rows.map(r => r['QUERY PLAN']).join('\n'));

  // Benchmark 3: Customer Search Query
  console.log(`\n--- BENCHMARK 3: Customer Search by Phone / Name ---`);
  const searchPhone = '+919';
  const custQuery = `
    EXPLAIN (ANALYZE, COSTS, BUFFERS)
    SELECT id, full_name, phone, email, total_spent_paise
    FROM customers
    WHERE tenant_id = $1 AND phone LIKE $2
    LIMIT 25;
  `;
  const custExplain = await pool.query(custQuery, [primaryTenantId, `${searchPhone}%`]);
  console.log(custExplain.rows.map(r => r['QUERY PLAN']).join('\n'));

  // Iterative Timings (10 runs each)
  console.log(`\n--- ITERATIVE TIMING MEASUREMENTS (10 Iterations) ---`);
  const measure = async (name: string, fn: () => Promise<any>) => {
    const times: number[] = [];
    for (let i = 0; i < 10; i++) {
      const start = performance.now();
      await fn();
      times.push(performance.now() - start);
    }
    const avg = times.reduce((a, b) => a + b, 0) / times.length;
    const min = Math.min(...times);
    const max = Math.max(...times);
    console.log(`${name}: Avg = ${avg.toFixed(2)}ms | Min = ${min.toFixed(2)}ms | Max = ${max.toFixed(2)}ms`);
    return { avg, min, max };
  };

  await measure('Leads 25-record paginated query', () =>
    pool.query(`
      SELECT l.id, l.lead_code, l.status, c.full_name, cat.name, co.name
      FROM leads l
      INNER JOIN customers c ON l.customer_id = c.id
      INNER JOIN categories cat ON l.category_id = cat.id
      INNER JOIN companies co ON l.company_id = co.id
      WHERE l.tenant_id = $1
      ORDER BY l.created_at DESC LIMIT 25;
    `, [primaryTenantId])
  );

  await measure('Captured Payments financial aggregate', () =>
    pool.query(`
      SELECT count(*), coalesce(sum(amount_paise), 0)
      FROM captured_payments
      WHERE tenant_id = $1 AND status = 'captured';
    `, [primaryTenantId])
  );

  await measure('Customer search by phone prefix', () =>
    pool.query(`
      SELECT id, full_name, phone, email
      FROM customers
      WHERE tenant_id = $1 AND phone LIKE $2 LIMIT 25;
    `, [primaryTenantId, '+919%'])
  );

  console.log(`\n============================================================\n`);
  await pool.end();
}

runBenchmarks().catch(err => {
  console.error(err);
  process.exit(1);
});
