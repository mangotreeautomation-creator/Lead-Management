import { db, pool } from '../database/client';
import { userAccounts } from '../database/schema/index';

async function main() {
  const users = await db
    .select({
      id: userAccounts.id,
      email: userAccounts.email,
      fullName: userAccounts.fullName,
      hash: userAccounts.passwordHash,
      isActive: userAccounts.isActive,
      isEmailVerified: userAccounts.isEmailVerified,
    })
    .from(userAccounts);

  console.log('User Accounts in DB:', users.map(u => ({
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    hashPrefix: u.hash ? u.hash.slice(0, 15) : 'NULL',
    isBcrypt: u.hash?.startsWith('$2'),
  })));

  await pool.end();
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
