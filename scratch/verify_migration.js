const path = require('path');
const { Pool } = require(path.resolve(__dirname, '../server/node_modules/pg'));

const pool = new Pool({
  connectionString: 'postgresql://lead_app_user:dev_secret_lead_pass_2026@localhost:5432/lead_management_dev?sslmode=disable'
});

async function main() {
  const tenants = await pool.query('SELECT id, name, slug, account_status, subscription_tier FROM tenants');
  const companies = await pool.query('SELECT code, tenant_id FROM companies');
  const leads = await pool.query('SELECT count(*) as total, count(tenant_id) as with_tenant FROM leads');
  const customers = await pool.query('SELECT count(*) as total, count(tenant_id) as with_tenant FROM customers');
  const payments = await pool.query('SELECT count(*) as total, count(tenant_id) as with_tenant, count(company_id) as with_company FROM captured_payments');
  const users = await pool.query('SELECT email, tenant_id, is_email_verified FROM user_accounts');
  const tables = await pool.query("SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'");

  console.log('=== MULTI-TENANT DATABASE VERIFICATION ===');
  console.log('Total Tables in DB:', tables.rows[0].count);
  console.log('Tenants:', tenants.rows);
  console.log('Companies:', companies.rows);
  console.log('Leads:', leads.rows[0]);
  console.log('Customers:', customers.rows[0]);
  console.log('Captured Payments:', payments.rows[0]);
  console.log('Users:', users.rows);

  await pool.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
