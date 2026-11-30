const { Pool } = require('pg');
const pool = new Pool({
  connectionString: 'postgres://lead_app_user:dev_secret_lead_pass_2026@localhost:5432/lead_management_dev'
});

async function run() {
  const tables = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name;");
  console.log(`\n============================================================`);
  console.log(`TOTAL POSTGRESQL TABLES IN DATABASE: ${tables.rows.length}`);
  console.log(`============================================================\n`);

  const results = [];
  for (const t of tables.rows) {
    const tableName = t.table_name;
    const countRes = await pool.query(`SELECT count(*) FROM "${tableName}"`);
    const colsRes = await pool.query(
      "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position",
      [tableName]
    );
    const cols = colsRes.rows.map(r => r.column_name);
    const hasTenantId = cols.includes('tenant_id');
    const hasCompanyId = cols.includes('company_id');

    results.push({
      table: tableName,
      records: parseInt(countRes.rows[0].count, 10),
      tenantScoped: hasTenantId ? 'YES (tenant_id)' : 'SYSTEM / CHILD',
      companyScoped: hasCompanyId ? 'YES (company_id)' : 'N/A',
      columnsCount: cols.length,
    });
  }

  console.table(results);

  // Check Primary Tenant Row Counts
  const primaryTenantId = 'd3b07384-d113-4e00-a548-e8fa89b33a59';
  const leadsCount = await pool.query('SELECT count(*) FROM leads WHERE tenant_id = $1', [primaryTenantId]);
  const customersCount = await pool.query('SELECT count(*) FROM customers WHERE tenant_id = $1', [primaryTenantId]);
  const paymentsCount = await pool.query('SELECT count(*) FROM captured_payments WHERE tenant_id = $1', [primaryTenantId]);
  const campaignsCount = await pool.query('SELECT count(*) FROM meta_campaigns');

  console.log(`\n============================================================`);
  console.log(`PRIMARY TENANT ROW VERIFICATION (${primaryTenantId}):`);
  console.log(`   Leads Scoped:             ${leadsCount.rows[0].count} / 961`);
  console.log(`   Customers Scoped:         ${customersCount.rows[0].count} / 620`);
  console.log(`   Captured Payments Scoped: ${paymentsCount.rows[0].count} / 661`);
  console.log(`   Meta Campaigns Ingested:  ${campaignsCount.rows[0].count} / 94`);
  console.log(`============================================================\n`);

  await pool.end();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
