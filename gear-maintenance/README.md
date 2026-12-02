# Gear maintenance Worker

This independently deployed, scheduled Worker performs Gear retention cleanup,
provider-deletion retries, quarantine cleanup, photo reconciliation, and
failure/recovery alerting.

## Documentation

- [Gear overview](../docs/core/gear-exchange/README.md)
- [Scheduled maintenance contract](../docs/operations/gear-exchange/gear-production-maintenance.md)
- [Deployment and rollback](../docs/operations/gear-exchange/gear-launch-runbook.md)
- [Backup and recovery](../docs/operations/gear-exchange/gear-lean-backup.md)

## Deployment boundary

Apply Gear migration 0021, release the Pages renewal action, then deploy the Worker with the hourly reminder trigger in the example configuration. Set the staging public origin and staging recipient allowlist for staging mail. Each hourly pass handles up to 30 listings and records the expiration it emailed. For an owner-approved catch-up, set `GEAR_REMINDER_BACKFILL_THROUGH_MS` to the launch cutoff in Unix milliseconds, then unset it once the expired queue drains. A catch-up email uses the existing relist action for an expired item.

This Worker is not deployed by a Pages release. Changes under this directory or
to shared `lib/` modules it imports require an independent impact review and an
explicitly authorized deployment from this directory.

`wrangler.toml.example` is intentionally identifier-free. Production bindings,
secrets, triggers, and externally managed state must be verified outside the
repository before a release.

The hourly `17 * * * *` trigger must match the reminder schedule in the Worker. To roll back, remove the hourly trigger before restoring the previous Worker and Pages versions. The previous Worker runs daily cleanup on every trigger. Leave the additive migration in place.
