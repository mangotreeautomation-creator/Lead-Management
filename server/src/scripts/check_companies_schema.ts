import { db } from '../database/client';
import { sql } from 'drizzle-orm';

async function checkSchema() {
  const comp = await db.execute(sql`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'companies' ORDER BY ordinal_position`);
  console.log('COMPANIES_COLUMNS:', JSON.stringify(comp.rows, null, 2));

  const cat = await db.execute(sql`SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'categories' ORDER BY ordinal_position`);
  console.log('CATEGORIES_COLUMNS:', JSON.stringify(cat.rows, null, 2));

  process.exit(0);
}

checkSchema().catch(console.error);
