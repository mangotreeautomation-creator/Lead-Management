import { db } from '../database/client';
import { sql } from 'drizzle-orm';

async function runSafeMigration() {
  console.log('Running safe non-destructive schema additions...');
  
  await db.execute(sql`
    ALTER TABLE user_accounts ADD COLUMN IF NOT EXISTS phone_number varchar(50);
  `);
  console.log('✔ Added phone_number to user_accounts');

  await db.execute(sql`
    ALTER TABLE companies ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;
  `);
  console.log('✔ Added metadata to companies');

  await db.execute(sql`
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS metadata jsonb DEFAULT '{}'::jsonb;
  `);
  console.log('✔ Added metadata to categories');

  await db.execute(sql`
    ALTER TABLE categories ADD COLUMN IF NOT EXISTS status varchar(20) DEFAULT 'ACTIVE';
  `);
  console.log('✔ Added status to categories');

  console.log('Safe migration completed successfully.');
  process.exit(0);
}

runSafeMigration().catch((err) => {
  console.error('Migration error:', err);
  process.exit(1);
});
