# Gear Exchange launch and rollback runbook

Status: production launch completed October 4, 2026. Isolated staging validation passed,
including migrations 0001–0018 and a 3.04-second conservative export-interruption
upper bound. Owner-authorized production Pages, D1, Images service, maintenance
Worker/Cron, and owner Access were deployed with an empty database; production
may now contain legitimate community listings. The first
production encrypted backup and exact B2 read-back passed with a 6.89-second D1
export upper bound, and its isolated JSON/SQLite/data-only-SQL restore rehearsal
passed on 2026-10-03 PDT. Production Turnstile, mail and dedicated Images signing
credentials plus the public feature-switch values are configured and active.
Migration 0019, the maintenance Worker controlled run, PR #22 deployment, live
browser/API/Access smoke checks, and a post-merge production backup all passed.
The owner explicitly approved the post-merge backup; GitHub Actions run
`37227958428` completed the encrypted B2 upload and exact read-back on the merged
schema. The nightly records-backup schedule remains `17 8 * * *` UTC.

PR #24 added `migrations/gear/0020_listing_management_links.sql`. Migration 0020
was applied to the production D1 database and verified before the PR #24 Pages
merge: `gear_listing_management_links` exists, and
`gear_management_sessions` includes nullable `listing_id`. The migration is
additive, but Pages code from before PR #24 does not enforce `listing_id` and
would widen a live listing-scoped session to every listing owned by that seller.
Before rolling Pages back past PR #24:

1. place a temporary edge block on public
   `/api/gear/verification/confirm` and `/api/gear/management/*` requests, and
   verify that in-flight requests have drained;
2. record a safe rollback timestamp in Unix milliseconds;
3. run `DELETE FROM gear_listing_management_links;` so saved links cannot create
   new scoped sessions while the rollback proceeds;
4. run `UPDATE gear_management_sessions SET revoked_at = <ROLLBACK_TIME_MS> WHERE listing_id IS NOT NULL AND revoked_at IS NULL;` against the target database;
5. verify that zero unrevoked rows with a non-null `listing_id` and zero durable
   link rows remain, then deploy and confirm the prior Pages version;
6. repeat the link deletion, scoped-session revocation, and zero-row checks while
   the edge block remains active. The prior code cannot create a scoped session,
   but this second pass closes any cutover race;
7. remove the temporary edge block only after the repeated checks pass.

Retain the additive table and column. Never expose the prior Pages version while
a listing-scoped session remains live. This rollback permanently invalidates
every saved durable management email; the application does not reissue them.

## Release boundary

Gear has four independently released surfaces:

1. the existing Pages project (`functions/api/gear/**` and `/gear/**`);
2. the service-binding-only `postandin-gear-images` Worker (`gear-images/`);
3. the cron-only `postandin-gear-maintenance` Worker (`gear-maintenance/`);
4. an external, non-Cloudflare backup runner.

A Git push can deploy Pages. It does not deploy either Worker and must never be
treated as doing so. The backup runner uses a dedicated account-scoped D1 API
token for the production Cloudflare account, but must not share the B2 storage
account or encryption-key custody it is intended to protect.

## Decisions required before provisioning

Record these in the private operator record, not in Git:

- exact owner identities and identity provider for Cloudflare Access, with MFA;
- maintenance failure/recovery alert recipient;
- Backblaze B2 billing owner and GitHub Actions repository owner;
- encryption-key custodian and a second person/location holding a recovery copy;
- the Cloudflare plan/rules available for the required per-IP edge limits;
- separate staging and production names for D1, maintenance KV and Access.

Do not put account IDs, database IDs, access audiences, owner emails, API tokens,
signing keys or backup keys in this repository.

## Gate 1: backup and recovery first

Do not enable public writes until a complete recovery rehearsal passes.

The approved lean job is checked in at
`.github/workflows/gear-records-backup.yml` for manual dispatch and nightly
08:17 UTC runs through the branch-restricted `gear-backup` GitHub environment,
away from the 11:00 UTC maintenance window. Its first production backup and
restore rehearsal passed, and it:

1. request a table-filtered D1 SQL export through the polling export API and
   retain its time-travel bookmark on the external runner only;
2. load that transient export into an isolated local SQLite process and create a
   records-only snapshot containing non-draft, non-seller-deleted listings plus
   their sellers/clubs, generic owner-removal state and active minimal deletion
   evidence. Exclude photos/provider IDs, credentials, contact data,
   reports/history, counters, quarantines and deletion work. Discard the raw SQL
   and close the ephemeral database immediately after packaging;
3. query the current active deletion ledger again after the snapshot, so a restore
   cannot resurrect a seller purge that completed after the database snapshot;
4. encrypt the versioned JSON snapshot with `age` to an offline-held X25519
   identity; only its public recipient is available to GitHub;
5. upload only ciphertext to a private B2 bucket using a one-bucket, prefix-scoped
   key with exactly `readFiles` and `writeFiles`. `writeFiles` can hide objects,
   so the lean backup is not immutable and a stolen key can cause backup loss;
6. download the ciphertext by file ID and verify it byte-for-byte;
7. rely on a reviewed B2 lifecycle rule to permanently remove current and prior
   object versions after 30 days. Object Lock is intentionally not enabled.

Use the dedicated account-scoped Cloudflare D1 Edit token for export/query and
rotate it independently of the Pages/Worker credentials. Production confirmed
that export requires D1 Edit, so the GitHub secret can write any D1 database in
the account; the owner accepted this constrained risk before the first run. The
workflow itself never authorizes restore or deletion.
The backup runner must not receive production Pages or Worker deployment rights.
`GEAR_MAINTENANCE_STATE` is transient cursor/alert state and is deliberately not
part of disaster recovery.

Cloudflare's export API makes the D1 database unavailable to queries while an
export runs. Keep the 08:17 UTC low-traffic schedule, measure the interruption
in staging and do not activate the schedule if it is operationally unacceptable.
The isolated staging export measured a conservative 3.04-second upper bound on
2026-10-03, including CLI polling and download; its temporary download was
deleted immediately. Record the runner's first production interruption upper
bound before enabling the schedule.

Cloudflare D1 Time Travel is an additional short-term recovery layer, not the
off-provider backup. Current Cloudflare documentation gives production D1 a
plan-dependent 7- or 30-day Time Travel window. The external export exists for
account/provider loss and independently retained deletion evidence.

The rehearsal restores into a new temporary/local database. Never restore over
production to test a backup. Rebuild a freshly migrated database from the logical
snapshot, reconcile any newer backup's deletion evidence, verify excluded
credentials/contact/reports/photos are absent, and run public/private projection
checks. Record elapsed time and manual steps. See `gear-lean-backup.md`.

## Gate 2: isolated staging

Provision disposable staging records/auth resources only after separate owner
authorization:

- a separate Pages project and Access application;
- a new D1 database containing migrations `0001` through `0021` in order;
- a dedicated maintenance-state KV namespace;
- staging-only Turnstile, Resend and Cloudflare Access settings;
- an allowlisted mail recipient and synthetic records only.

The D1, maintenance KV, Pages and Access bullets are complete. The staging public
origin is `https://postandin-gear-staging.pages.dev`; the Access-protected admin
origin is `https://gear-admin-staging.postandin.com`. Server configuration sets
`GEAR_PUBLIC_ORIGIN` and `GEAR_ADMIN_ORIGIN` to those exact allowlisted values;
an unset value retains the production origin and any other value fails closed.
The Pages project does not need a valid Cloudflare Images signing key while its
account-hash and variant values are placeholders. The named `gearStaging`
Cloudflare Images key used during setup is account-wide despite its name. Replace
it promptly and no later than deployment-order step 10. Before revocation,
confirm production uses a different dedicated key; if that cannot be proved,
create a fresh production key, update production `GEAR_IMAGES_SIGNING_KEY`,
redeploy successfully, and record its password-manager title. Then replace the
staging secret with an unrelated random placeholder, revoke `gearStaging`, and
retire its password-manager record. Step 10 performs the first production upload
and signed-delivery smoke check immediately after enabling the upload flag; if
it fails, disable the flag again and redeploy before investigation. No staging
image object has been uploaded.

The staging public host, admin custom hostname and wildcard Pages deployment
hostnames are protected by one temporary Cloudflare Access application limited
to the approved owner identity. Independent MFA enrollment and authenticated
access were verified, as were anonymous redirects on the public page, public API
and one deployment-specific hostname. Do not bind the staging Resend key until
its recipient allowlist is configured. This keeps draft verification, management
and buyer-contact mail under trusted tester control and satisfies the staging
rule that no mail may leave the approved test group. Production remains public
and does not use this temporary staging policy.

The lean plan does not create a second Images account. Do not deploy a staging
maintenance Worker against production Images: orphan reconciliation would treat
production objects as absent from staging D1. Continue to test Images and
maintenance with workerd/mocked bindings, then use a few disposable private
canary images during the owner-approved production release window.

Before any migration, capture the D1 bookmark and export. Apply each migration
once, verify the recorded migration level and run the D1/workerd contract checks.
Never point local harnesses or sample servers at staging or production bindings.

Exercise this matrix in staging:

- post, verify, recover/login, edit, close/relist and seller delete/recover;
- JPEG orientation/GPS/ICC/comment and PNG ancillary metadata sanitization;
- interrupted direct upload, finalize retry, removal and reorder;
- public browse and signed-photo expiry;
- buyer contact and reporting with Turnstile plus provider failures;
- Access allow/deny, report dismissal, removal and eligible/ineligible restore;
- due cleanup, outbox retry, orphan reconciliation, one-minute retry, one failure
  alert and one recovery alert;
- nightly encrypted records export, B2 read-back and isolated records restore.

Observed October 1, 2026: the protected staging site completed synthetic post,
email verification, management-link login, seller deletion and seller recovery.
The first recovery attempt exposed a browser action-name mismatch (`restore`
versus the production route's `recover`); the corrected client was covered by a
regression test, redeployed to isolated staging and then completed recovery. The
disposable listing was deleted again, and a read-only D1 query confirmed its
`removed` status and active recovery marker. A later live pass recovered that
same disposable listing, saved a title edit through the full three-step form,
closed it, relisted it for 30 days, and deleted it again. The staging UI
confirmed each write and ended with zero active listings plus a fresh 30-day
recovery deadline. Independent Access MFA was also recovered after deleting an
inaccessible authenticator and enrolling a replacement TOTP device; the test
Mac/browser did not offer a usable platform biometric authenticator.

A subsequent allowlisted staging pass enabled buyer contact and reports. The
buyer-contact message reached the approved recipient, although the browser
received an indeterminate delivery response and exposed the preserved-request
retry state after delivery; simplifying that ambiguous state is recorded as a
pre-launch UI requirement. A synthetic “Spam or suspicious activity” report
appeared in the Access-protected owner queue, and the owner dismissed it with a
recorded reason. The disposable listing was then seller-deleted again, leaving
zero active test listings and the normal 30-day recovery record. No staging mail
was sent outside the configured allowlist, and no production resource was used.

No staging mail may leave the allowlist. No staging artifact may use a production
database, image ID, sender credential, signing key or backup prefix.
Pages Preview deployments must have no Gear bindings, values or secrets unless
they are explicitly connected only to these isolated staging resources.
All example, synthetic and canary listings are disposable: purge them from
staging after final verification, and verify production has no example listings
before launch.

## Gate 3: production configuration inventory

### Password-manager record map

This table records names and locations only. Never add credential values,
recovery material, or screenshots of secret fields to this public repository.

| Password-manager title | What it is | Stored or used as | Handling rule |
|---|---|---|---|
| `Post & In Gear Backup - Cloudflare D1 Token` | Account-scoped Cloudflare token used to export and query production Gear D1. | GitHub environment `gear-backup` secret `GEAR_BACKUP_CF_API_TOKEN`; used only by the Gear records backup workflow. | Keep it in the password manager and branch-restricted environment. Never use the Global API Key. |
| `Post & In Signing Key - gearStaging` | A named Cloudflare Images signing key created during staging setup. Its `gearStaging` name does **not** limit its account-wide signing authority. | It was copied to Pages project `postandin-gear-staging` as Production-environment secret `GEAR_IMAGES_SIGNING_KEY`. Follow the production-protection sequence above, replace the staging secret with an unrelated random placeholder, revoke the named provider key, and retire this record promptly and before deployment-order step 10. | Treat it as production-sensitive until revoked. Never reuse it in production or assume its name scopes its authority. |
| `Post & In Gear Staging — Resend API Key` | Staging-only Resend sending key for `postandin.com`. | Pages project `postandin-gear-staging`, Production-environment secret `GEAR_RESEND_API_KEY`; staging verification, recovery, and buyer-contact mail. | Keep it out of production and require the staging recipient allowlist. |
| `Post & In Gear Staging — Cloudflare Turnstile Secret` | Private staging Turnstile widget secret. | Pages project `postandin-gear-staging`, Production-environment secret `GEAR_TURNSTILE_SECRET`; server-side token verification. | Never place it in client code, Git, screenshots, or chat. |
| `Post & In Gear Staging — Cloudflare Turnstile Public Site Key` | Public staging Turnstile site key. | Pages project `postandin-gear-staging`, Production-environment text variable `GEAR_TURNSTILE_SITE_KEY`; returned to the browser by the config route. | Public by design. Do not confuse it with the secret key. |
| `Post & In Gear Backup Recovery Key` | Private `age` identity beginning `AGE-SECRET-KEY-...`, ideally with its public `age1...` recipient recorded separately in the note. | Private identity is used only on a trusted recovery computer. GitHub receives only the public recipient as environment `gear-backup` secret `GEAR_BACKUP_AGE_RECIPIENT`. | Keep the private identity in the password manager and one offline recovery copy. Never put it in GitHub, Cloudflare, Backblaze, Git, screenshots, or chat. |
| `Post & In Gear Backup – B2 Restricted Key` | Restricted Backblaze `applicationKeyId` and `applicationKey` for the private Gear bucket and `gear/` prefix. | GitHub environment `gear-backup` secrets `GEAR_BACKUP_B2_KEY_ID` and `GEAR_BACKUP_B2_APP_KEY`; uploads ciphertext and verifies it by read-back. | Restrict it to the one bucket/prefix with exactly `readFiles` and `writeFiles`. Do not confuse the application key with its ID. |
| `Post & In Backblaze B2 Master Key` | Backblaze account master application-key credentials. A leading space or `&#x20;` shown by an export is not part of the intended title. | Password-manager/offline administration only. | Never copy it into GitHub, Cloudflare, a workflow, Git, screenshots, or chat. The backup job uses the restricted key instead. |

Two backup inputs do not have separate password-manager titles in this list:

- `GEAR_BACKUP_B2_BUCKET_ID` comes from Backblaze B2 → Buckets → the private
  Gear backup bucket → **Bucket ID**. It is not the bucket name, account ID, key
  ID, or application key. It may be recorded as a non-secret reference inside
  `Post & In Gear Backup – B2 Restricted Key`.
- `GEAR_BACKUP_AGE_RECIPIENT` is the public `age1...` recipient corresponding
  to `Post & In Gear Backup Recovery Key`. Never substitute the private
  `AGE-SECRET-KEY-...` identity.

`GEAR_BACKUP_CF_ACCOUNT_ID` and `GEAR_BACKUP_D1_DATABASE_ID` are provider
resource IDs in the branch-restricted GitHub `gear-backup` environment, not
password-manager credentials. All seven backup names are currently stored in
that environment, and no `GEAR_BACKUP_*` repository secret remains.

No password-manager titles for the production counterparts of the staging
Resend, Turnstile, or image-signing records were supplied for this map. The
production image-signing secret is already deployed, but its backing key and
password-manager title are not recorded here. Never reuse a staging value in
production. Before revoking `gearStaging`, prove production uses a different
dedicated key or create one, update production `GEAR_IMAGES_SIGNING_KEY`,
redeploy successfully, and add its title here. Verify the first real upload and
signed delivery immediately after enabling the upload flag in step 10. If that
smoke check fails, disable the flag again and redeploy before investigation.

For an ordinary provider-secret rotation, create and save the replacement,
update the exact deployment secret above, redeploy the affected Pages project
when applicable, verify the affected flow uses the replacement, and only then
revoke the old credential at the provider. An `age` identity is different:
after switching recipients, verify a new backup's read-back and decryption with
the new identity. Retain the old identity until at least 30 days after the final
backup encrypted to its recipient and until no stored object remains encrypted
to it. Then remove it from the password manager and destroy its offline copy.
If exposure is known or suspected, revoke an ordinary provider credential
immediately and accept the temporary outage before creating and deploying its
replacement. For an exposed `age` identity, switch new backups to a new
recipient immediately and treat every still-retained backup encrypted to the
old identity as exposed; revocation cannot protect existing ciphertext. Keep
the exposed identity only until a new-recipient backup passes read-back and
decryption and the owner decides whether to delete the retained old backups,
which contain seller emails, or retain them through normal expiry. Record that
decision; if the old backups are deleted, remove both copies of the exposed
identity after confirming deletion. If they are retained, keep the exposed
identity until those backups expire under the 30-day rule above and no object
remains encrypted to it, then remove both copies.

Pages requires these bindings/values, supplied through Cloudflare rather than
committed files:

| Name | Kind | Purpose |
|---|---|---|
| `GEAR_DB` | D1 binding | all Gear records |
| `GEAR_PUBLIC_ORIGIN` | value | exact public request/mail-link origin; unset means production |
| `GEAR_ADMIN_ORIGIN` | value | exact Access-protected admin origin; unset means production |
| `GEAR_IMAGES` | service binding | private quarantine/sanitize/delete Worker |
| `GEAR_TURNSTILE_SITE_KEY` | public value | posting/report widget configuration |
| `GEAR_TURNSTILE_SECRET` | secret | server verification |
| `GEAR_RESEND_API_KEY` | secret | verification, recovery and buyer-contact mail |
| `GEAR_STAGING_MAIL_RECIPIENTS` | staging-only secret | exact comma-separated staging delivery allowlist; required with the staging public origin |
| `GEAR_CONTACT_ENABLED` | value `true` | explicit buyer-contact launch switch |
| `GEAR_REPORTS_ENABLED` | value `true` | explicit report launch switch |
| `GEAR_PHOTO_UPLOADS_ENABLED` | value `true` | explicit upload launch switch |
| `GEAR_IMAGES_ACCOUNT_HASH` | value | signed delivery host path |
| `GEAR_IMAGES_PUBLIC_VARIANT` | value | approved public variant |
| `GEAR_IMAGES_SIGNING_KEY` | secret | short-lived delivery signatures |
| `GEAR_ACCESS_TEAM_DOMAIN` | value | exact Access issuer origin |
| `GEAR_ACCESS_AUD` | value | admin Access application audience |
| `GEAR_OWNER_EMAILS` | secret | exact comma-separated owner allowlist |

`gear-images` requires its `IMAGES` binding. `gear-maintenance` requires
`GEAR_DB`, `IMAGES`, dedicated `GEAR_MAINTENANCE_STATE`, `GEAR_RESEND_API_KEY`
and `GEAR_ALERT_RECIPIENT`. For renewal mail apply migration 0021, verify all three reminder columns (`reminder_attempt_at`, `reminder_sent_for`, and `reminder_suppressed_for`) with `PRAGMA table_info(gear_listings)`, and set `GEAR_PUBLIC_ORIGIN` explicitly. Staging also requires `GEAR_STAGING_MAIL_RECIPIENTS`. Use `GEAR_REMINDER_BACKFILL_THROUGH_MS` only for the approved catch-up. Complete copies of the example Worker configs remain
local/operator material until deployment is approved. Both Workers import shared
`lib/` modules, so a change to an imported module requires the affected Worker to
be reviewed and redeployed separately from Pages.

The staging Pages project must set `GEAR_STAGING_MAIL_RECIPIENTS` before its
Resend key is bound; every verification, recovery and buyer-contact delivery
then fails closed unless its actual recipient is in that exact allowlist.
Production does not set this staging-only value. Verify the Resend sender domain
for `gear@postandin.com`, including the provider's
required SPF/DKIM records, before testing any allowlisted staging delivery.
Enter each staging allowlist address once, with no trailing comma, embedded
spaces or trailing newline; a malformed secret safely disables staging mail.

Create an Access application and policy covering all of
`gear-admin.postandin.com` before attaching that custom domain to the Pages
project. The policy must require the recorded identities and MFA. Because Pages
bindings are project/environment scoped rather than hostname scoped, verify the
outer Access denial before enabling the admin custom domain, then test denial for
unauthenticated and non-allowlisted identities across every `/api/gear/**` route
on that host. Finally verify the application's JWT/allowlist check.

Configure provider/edge rate limits for posting, verification and recovery,
contact, reports and photo upload. Turnstile and database counters complement
those limits; neither replaces the source-IP boundary. Confirm the chosen
Cloudflare plan can express every documented rule before launch approval.

The owner approved a documented Free-plan alternative on 2026-10-03. Because
the zone permits one rule with a ten-second counting and mitigation period, that
single source-IP rule covers the exact public draft, verification-delivery,
management-recovery, contact, report, and draft/management photo upload/finalize
paths. It allows 20 matching requests per 10 seconds and then blocks matching
requests from that IP for 10 seconds. This accommodates one six-photo flow while
providing a burst boundary. Turnstile, request bounds, listing/photo limits, D1
counters, delivery cooldowns, and provider idempotency remain the durable
backstops. Revisit the stronger endpoint-specific periods if the zone is upgraded.

The deployed rule is scoped to the `postandin.com` zone, uses source IP as its
counting characteristic, counts 20 requests in 10 seconds, and blocks that IP for
10 seconds. Its exact path expression is:

```text
http.request.uri.path in {
  "/api/gear/drafts"
  "/api/gear/verification/request"
  "/api/gear/verification/confirm"
  "/api/gear/management/recovery"
  "/api/gear/management/confirm"
  "/api/gear/contact"
  "/api/gear/reports"
  "/api/gear/drafts/photos/upload"
  "/api/gear/drafts/photos/finalize"
  "/api/gear/management/photos/upload"
  "/api/gear/management/photos/finalize"
}
```

## Gate 4: release candidate

From a clean canonical checkout at the exact proposed commit:

```bash
node --test tests/gear*.test.mjs
GEAR_WRANGLER_MODULE=/absolute/path/to/wrangler node scripts/gear/d1-check.mjs
GEAR_PLAYWRIGHT_MODULE=/absolute/path/to/playwright node scripts/gear/browser-preview-check.mjs
GEAR_PLAYWRIGHT_MODULE=/absolute/path/to/playwright node scripts/gear/browser-production-posting-check.mjs
GEAR_PLAYWRIGHT_MODULE=/absolute/path/to/playwright node scripts/gear/browser-production-contact-check.mjs
GEAR_PLAYWRIGHT_MODULE=/absolute/path/to/playwright node scripts/gear/browser-production-owner-check.mjs
git diff --check
```

These local commands must use only their synthetic fixtures and temporary
databases, never staging or production bindings. Capture versions and results in
the private release record. A failed or skipped required check is a no-go.

## Owner-approved deployment order

Only after an explicit deployment instruction:

1. create the private B2 bucket/lifecycle/key, offline `age` identity and inactive
   GitHub workflow, then verify the target with a synthetic canary;
2. provision production D1/KV/Images identities and capture the empty D1
   bookmark/export;
3. apply migrations `0001`–`0021` in order and verify schema/contracts;
4. deploy `gear-images` with no public route and verify it by service binding;
5. deploy `gear-maintenance`, verify its cron and execute one controlled run on
   synthetic production smoke data without sending an alert;
6. configure the Pages D1/service bindings, photo-delivery values and Access
   values, but leave both Turnstile values and all three `*_ENABLED` feature flags
   unset so `/api/gear/config` fails closed and public writes remain unavailable;
7. configure the admin hostname and Access policy, then verify outer denial before
   the Pages code is reachable;
8. deploy the reviewed Pages commit, verify owner allow/deny plus the application
   JWT/allowlist check, and run private/public smoke checks;
9. manually run and verify the first encrypted records backup and local restore
   checkpoint, accepting that photos are not covered;
10. confirm the public privacy copy discloses the encrypted off-provider B2/GitHub
    backup and its approximate retention; confirm production uses a dedicated
    Images signing key, the staging secret has been replaced with a random
    placeholder and `gearStaging` has been revoked; set the Turnstile values and
    enable contact and reports; set `GEAR_PHOTO_UPLOADS_ENABLED=true` and redeploy,
    then immediately run one owner photo upload and confirm its signed image
    loads. If that fails, set the flag back to `false` or remove it and redeploy
    before correcting or rolling back the signing configuration; then repeat the
    public write smoke checks;
11. enable the nightly schedule, verify a successful production B2 read-back, then
    add the homepage Gear card. Replace the broad `/gear/*`
    `noindex` rule and public-page meta directive while retaining `noindex` on the
    private owner page; update the sitemap/robots treatment, verify real 404s and
    purge only the affected Pages cache entries.

Steps 6–11 require a maintenance window because a push to the production branch
can deploy Pages. Stop at the first failed verification; do not continue hoping a
later step repairs it.

For the 2026-10-03 launch window, step 10 and only the schedule-enable portion
of step 11 share one reviewed deployment:
the public disclosure is present, production has a dedicated Images signing key,
the staging secret is a random placeholder, `gearStaging` is revoked, and the
production Turnstile, mail, and feature-switch values are configured. The
owner-approved combined Free-plan edge rule was deployed Active and verified in
the Cloudflare dashboard before merge. The
remaining release order is mandatory: apply
`migrations/gear/0019_management_recovery_limits.sql` to the production Gear D1,
then verify `PRAGMA table_info(gear_management_links)` contains `issue_count` and
`window_started_at`; deploy the reviewed `gear-maintenance` Worker and complete
one controlled run; only then merge the Pages commit. Merging Pages before 0019
would make recovery fail, while leaving the older maintenance Worker deployed
would permit cleanup to reset the new delivery cap. The merge activated the
configured public values and nightly backup schedule together. The owner-approved
post-merge production run `37227958428` then verified encrypted B2 upload and
exact read-back against the merged schema. The owner approved proceeding to
launch with that manual run as the first-run gate instead of waiting for the
first cron event. The GitHub environment API confirmed `gear-backup` has no
required-reviewer or wait-timer protection (only the `main` branch policy), so
unattended scheduled runs are not waiting for human approval. The first
unattended scheduled backup, GitHub Actions run `37346066982`, succeeded on
`ff02927`. GitHub created it at 17:07 UTC on 2026-10-05, about 8 hours 50 minutes
after its 08:17 UTC (`17 8 * * *`) slot, so operators must allow for a late cron
enqueue when assessing backup freshness. The workflow was enqueued at 10:07 PDT,
and its export therefore ran during daytime traffic. A late GitHub enqueue means
neither the intended low-traffic window nor separation from the 11:00 UTC
maintenance run is guaranteed. The reviewed discoverability release
adds the homepage Gear card, removes public Gear `noindex`, updates the sitemap,
and retains owner `noindex`. After deployment, purge only `/`, `/gear/`,
`/robots.txt`, and `/sitemap.xml`, then verify those four responses plus a real
404. A failed public-write
or photo smoke test requires disabling the affected feature flag and redeploying;
the proven backup schedule may remain enabled unless its own run or read-back
fails.

## Rollback and incident rules

- Pages rollback: redeploy the last known-good Pages commit. Do not reverse D1
  migrations destructively; the migrations are forward-only and older code must be
  assessed against the newer schema before rollback.
- Images Worker rollback: redeploy its last known-good Worker version. Preserve
  quarantine and deletion-outbox rows for retry.
- Maintenance rollback: disable the hourly reminder trigger (`17 * * * *`) for a reminder rollback, or both it and daily cleanup (`0 11 * * *`) for a full maintenance rollback, preserve D1/KV state, and
  only then redeploy the last known-good Worker. The previous Worker runs daily cleanup on every trigger. Do not delete cursor or failure-episode
  state except under its documented incident procedure.
- Migration 0019 rollback: do not remove its additive columns. Older Pages and
  maintenance code ignore them, so redeploying the last known-good versions is
  safe after disabling the Cron Trigger. Reapply the reviewed deployment order
  before attempting launch again.
- Suspected data corruption: disable public write feature flags and photo uploads,
  capture a fresh bookmark/export and external deletion evidence, then diagnose.
  Do not time-travel production or import a backup without a separately approved
  restore plan.
- Mail incident: disable the affected feature flag or remove the mail credential;
  never substitute a success response when delivery is unconfirmed.
- Access incident: remove usable admin bindings or deny the Access application;
  do not rely solely on hiding the owner page.

After rollback, public reads must still exclude expired, unverified, closed,
removed and seller-deleted listings. Never restore a record or image until newer
deletion evidence has been reconciled.

## Final go-live evidence

The private release record must contain the exact commit, resource names/IDs,
migration results, configuration checklist without secret values, Access policy
screenshots, edge-rule verification, mail allowlist result, image metadata result,
maintenance result, encrypted records object/read-back, photo-loss acceptance,
restore-rehearsal result, smoke-test
results, rollback targets and the owner's explicit go-live approval.

No single source-only review or passing local suite constitutes deployment or
go-live approval.

## Platform references

Last checked: 2026-09-30.

- [D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/)
- [D1 SQL export API](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/export/)
- [D1 import and export](https://developers.cloudflare.com/d1/best-practices/import-export-data/)
- [Backblaze B2 Native API](https://www.backblaze.com/docs/cloud-storage-apis)
