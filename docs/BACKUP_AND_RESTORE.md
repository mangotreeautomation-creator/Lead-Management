# LeadPulse Enterprise — Database Backup & Disaster Recovery Guide

## 1. Overview
Data loss in a financial revenue and multi-tenant telemetry platform is unacceptable. This guide details operational procedures for creating point-in-time PostgreSQL backups, automating daily dumps, and restoring data during disaster recovery.

---

## 2. Backup Architecture & Location
- Primary backup storage: `docs/backups/`
- Verified Full SQL Dump: `docs/backups/lead_management_dev_backup.sql` (`2,548,369 bytes`)
- The backup contains all 55 database tables, indexes, constraints, and all 961 leads, 620 customers, 661 captured payments, and 94 Meta campaigns.

---

## 3. Manual Backup Procedures

### A. Full Plain-Text SQL Backup
```bash
# Windows PowerShell
$env:PGPASSWORD = "dev_secret_lead_pass_2026"
& "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe" -h localhost -p 5432 -U lead_app_user -d lead_management_dev -F p -f "docs/backups/lead_management_dev_manual.sql"
```

### B. Compressed Custom-Format Backup (`.dump`)
```bash
# Windows PowerShell
$env:PGPASSWORD = "dev_secret_lead_pass_2026"
& "C:\Program Files\PostgreSQL\16\bin\pg_dump.exe" -h localhost -p 5432 -U lead_app_user -d lead_management_dev -F c -f "docs/backups/lead_management_dev_manual.dump"
```

---

## 4. Disaster Recovery & Database Restoration

### Restore from Plain-Text SQL Backup:
```bash
# Drop existing connections (if necessary)
psql -U lead_app_user -d postgres -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'lead_management_dev';"

# Restore schema and data
$env:PGPASSWORD = "dev_secret_lead_pass_2026"
& "C:\Program Files\PostgreSQL\16\bin\psql.exe" -h localhost -p 5432 -U lead_app_user -d lead_management_dev -f "docs/backups/lead_management_dev_backup.sql"
```

### Restore from Custom-Format Archive (`.dump`):
```bash
$env:PGPASSWORD = "dev_secret_lead_pass_2026"
& "C:\Program Files\PostgreSQL\16\bin\pg_restore.exe" -h localhost -p 5432 -U lead_app_user -d lead_management_dev -c "docs/backups/lead_management_dev_backup.dump"
```

---

## 5. Automated Production Backup Strategy
In production environments:
1. Schedule a cron or Windows Task Scheduler job running daily at 02:00 UTC.
2. Ship encrypted backups (`gpg` or AWS KMS) to an offsite S3 bucket with Object Lock (WORM policy) enabled.
3. Retain daily backups for 30 days, weekly backups for 12 weeks, and monthly backups for 12 months.
