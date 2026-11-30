const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const backupDir = path.resolve(__dirname, '../docs/backups');
if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

const outputFile = path.join(backupDir, 'lead_management_dev_backup.sql');
const pgDumpPath = 'C:\\Program Files\\PostgreSQL\\16\\bin\\pg_dump.exe';

console.log('Starting PostgreSQL backup to:', outputFile);
try {
  execSync(`"${pgDumpPath}" -h localhost -p 5432 -U lead_app_user -d lead_management_dev -F p -f "${outputFile}"`, {
    env: { ...process.env, PGPASSWORD: 'dev_secret_lead_pass_2026' },
    stdio: 'inherit'
  });
  const stat = fs.statSync(outputFile);
  console.log('Backup completed successfully. Size:', stat.size, 'bytes');
} catch (err) {
  console.error('Backup failed:', err.message);
  process.exit(1);
}
