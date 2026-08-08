# NextRoof Schema Drift Report

> Status of the database vs. the TypeORM entity metadata registered by the api-gateway
> DataSource (`backend/apps/api-gateway/src/app.module.ts` entity globs:
> `**/*.entities`, `**/entities`, `**/*.entity`). Resolved and open gaps are tracked here.

## Resolution summary

The database was significantly out of sync with entity metadata: most entity-declared tables
had never been migrated. An additive schema-reconciliation migration was generated directly
from `RdbmsSchemaBuilder.log()` (column types, defaults, indexes and FKs match TypeORM
metadata exactly) and applied.

- Baseline before reconciliation: **53** base tables across 15 schemas
- After `SchemaReconcile1700000000113`: **173** base tables across 24 schemas
- After `ClientLedgerEntries1700000000114`: **174** base tables
- After `ContractorsSchema1700000000115` (+ PostGIS): **176** base tables
  (175 entity tables + PostGIS `spatial_ref_sys`)
- `CalendarSyncLogsConnectionNullable1700000000116` (nullable change) and
  `ContractorMatching1700000000117` (indexes only) add no new tables → still **176**
- Payments transfer write-path RESOLVED 2026-08-01 (see "Payments runtime fixes" below): the
  API now returns 201 + `transactionId` for `POST /wallets/transfer` in **~0.1–1.4 s** (was
  17–30 s timeouts / 500). No schema change required — the fixes were code-level.
- Created: **120 tables**, 8 new schemas, 16 enum types, 203 indexes, 11 foreign keys
- Schema footprint after: `ai`(3), `ai_training`(9), `arrears`(3), `audit`(1), `auth`(8),
  `billing`(5), `blockchain`(2), `compliance`(18), `contractors`(1), `contracts`(3),
  `crm`(32), `developer`(3), `diaspora`(2), `iot`(3), `kiki`(23), `marketplace`(3),
  `payments`(18), `portal`(3), `properties`(2), `public`(15), `region`(2), `search`(2),
  `tenancy`(9), `vision`(3)

### Migration map (current)

| Migration | Scope | Status |
|---|---|---|
| `InitialSchema…00` … `LeadFlowSchema…110` | history (pre-existing) | applied |
| `BillingSchema1700000000111` | `billing` schema: subscriptions, invoices, dunning_attempts, plan_changes, tax_invoices + indexes | applied |
| `CrmTasksSchema1700000000112` | `crm.tasks`, `crm.task_comments`, `crm.task_activities` + indexes | applied |
| `SchemaReconcile1700000000113` | auto-generated: 120 tables, 8 schemas, 16 types, 203 indexes, 11 FKs | applied |
| `ClientLedgerEntries1700000000114` | `payments.client_ledger_entries` (resolves ledger_entries dual-entity collision) | applied |
| `ContractorsSchema1700000000115` | `contractors.contractors` (geometry columns) + `contractors.jobs` FK (PostGIS gap) | applied |
| `CalendarSyncLogsConnectionNullable1700000000116` | `crm.calendar_sync_logs.connectionId` → nullable (fixes `'all'`-uuid crash in periodic full sync) | applied |
| `ContractorMatching1700000000117` | `contractors.contractors`: GIST index on `geoPoint`, GIN indexes on `trades`/`regionCodes` (spatial contractor matching) | **applied** 2026-08-01 (after local Postgres fixed: stale postmaster + missing `pg` driver) |
| `InspectionsSchema1700000000118` | `crm.inspections` (agency/property/tenancy links, inspection_type, status, scheduled_at, inspector, notes, report_url, completed_at) + 4 indexes | **applied** 2026-08-01 |
| `UserErasureColumns1700000000119` | `auth.users`: `deletion_requested_at`, `deletion_reason`, `deletion_request_id` (GDPR erasure) | **applied** 2026-08-02 |

## Tables created by `SchemaReconcile1700000000113` (120)

**ai_training** — feedback, metacognition_evaluations, model_performance_snapshots,
model_registry, prediction_outcomes, prompt_variants, token_usage, training_datasets, ai_providers_config
**arrears** — arrears_cases, arrears_actions, arrears_notices
**blockchain** — title_anchors, verification_requests
**compliance** — +17 tables (info_sheet_*, property_check_*, eviction_*, tenant_*, etc.)
**contractors** — jobs (contractor marketplace job records; `contractors` created later by
`ContractorsSchema1700000000115` once PostGIS was installed)
**contracts** — signatures
**crm** — +19 tables (email_messages, calendar_events, calendar_sync_logs, media,
prospecting_lists, prospecting_targets, prospecting_outreach, social_posts, email_campaigns,
email_campaign_members, lead_flow_* supplement, etc.)
**diaspora** — diaspora_listings, diaspora_referrals
**iot** — maintenance_predictions
**kiki** — 23 AVM pipeline tables (training_*, predictions, features, reports, etc.)
**marketplace** — agency_integration_logs
**payments** — +15 tables (wallets, transactions, ledger_entries, escrow_accounts, invoices,
client_ledgers, client_statements, settlement_*, refund_*, etc.)
**portal** — saved_properties, portal_notifications, portal_analytics
**public** — contracts, contract_templates, contract_versions, contract_signatures, rent_reviews,
rent_review_comparables, rent_review_history, rent_review_notices, rra_compliance_audits,
rra_eviction_notices, rra_property_checks, rra_tenant_rights, maintenance_jobs, contractors
**search** — search_filters, search_sessions
**tenancy** — +4 tables (conversion_batches, conversion_records, conversion_templates, tenants)
**vision** — property_analyses, room_analyses, virtual_staging
**auth** — +2 tables (users/refresh_tokens supplement)

> Full authoritative list is in the migration header
> (`backend/apps/api-gateway/src/migrations/1700000000113-SchemaReconcile.ts`).

## Payments runtime fixes (2026-08-01)

The payments 500 / timeouts on the write path were **not** schema drift — they were code bugs
surfacing against the canonical schema. All fixed in both the live `payments-service` copy and
the mirrored (orphaned) `api-gateway/src/payments` copy:

1. **Redis microservice client `type:` → `transport:`** — the forked `@nestjs/microservices`
   `clients.module.js` passes the `registerAsync` factory return straight to
   `ClientProxyFactory.create`, which destructures `{ transport, options }`. Modules returning
   `{ type: Transport.REDIS }` silently fell through to `new ClientTCP()` (no Redis pub/sub,
   hangs on TCP). Fixed in `payments.module.ts`, `kiki/kiki.module.ts` (both apps) and
   `blockchain/blockchain.module.ts`.
2. **`payments.myWallet` used `getWallet(uid, uid)`** (wallet id == user id, never true) →
   new `getWalletByOwner(ownerId)` (first wallet by `ownerId`, `createdAt ASC`).
3. **Statement query used Mongo-style `$gte`/`$lte`** against Postgres → `Between(from,to)`;
   `getTxCountLastHour` → `MoreThanOrEqual`.
4. **`agencyId` NOT NULL violation on transfer/topup** — both wallets have `agencyId = null`, and
   `payments.transactions.agencyId` is NOT NULL. The gateway now threads the JWT `agencyId`
   through the `payments.transfer`/`payments.topup` commands; the service falls back
   `wallet.agencyId ?? counterparty.agencyId ?? agencyId` for debit and credit rows.
5. **17–30 s transfer latency + no response** — `KafkaConsumerService.startPolling` used
   `setInterval(poll, 100)` with `xreadgroup … BLOCK 200`, so polls overlapped and stacked
   blocked `XREADGROUP` commands on the *same* shared Redis connection the producer
   (`XADD`/`incr`) uses; every event emit queued behind dozens of blocked reads. Fixed with a
   non-overlapping recursive `setTimeout` loop in both `payments-service` and `api-gateway`
   `kafka/kafka-producer.service.ts`.

Verified through the gateway (agent JWT): `POST /wallets/transfer` → 201 `transactionId`;
debit+credit rows land in `payments.transactions` with the phantom columns
(`counterpartyWalletId`, `fxRate`, `ledgerEntryId`, `fee`, `netAmount`) inside `metadata`;
balances decrement/increment correctly; `GET /wallets/my`, `GET /wallets/:id/transactions`,
`GET /wallets/:id/statement` all 200.

> **AuditService — RESOLVED 2026-08-01** (was: "writes to a non-existent `audit_logs` table").
> `audit.audit_logs` **exists** (created by `SchemaAlign1700000000103`, columns `event_type,
> user_id, agency_id, resource, resource_id, region, ip_address, user_agent, before_state,
> after_state, metadata, severity, created_at`) — verified via direct INSERT (id returned, row
> cleaned). The bug was purely code: the payments/kiki/blockchain `audit.service.ts` copies used
> unqualified `INSERT INTO audit_logs` + wrong columns (`organization_id`, `action = $N`) vs the
> gateway's correct `audit.audit_logs` + `event_type`/`agency_id`. The three broken copies were
> byte-identical; all **three were overwritten with the gateway's fixed version** (same MD5),
> so audit writes now succeed in every service.

## Integrations runtime work (2026-08-01)

Self-serve integrations polish, verified end-to-end through the gateway (agent JWT):

1. **Env-driven connector URLs** — `MarketplaceService` gained a `ConfigService`-backed
   `apiBase` getter (`API_URL` env, default `https://api.nextroof.co.uk`, trailing slash
   stripped). The OAuth `redirectUri` (2 places) and `webhookUrl` hardcodes were replaced
   with `${this.apiBase}/marketplace/oauth/callback/:id` / `${this.apiBase}/marketplace/webhooks/...`.
2. **OAuth callback route** — `GET /api/v1/marketplace/oauth/callback/:integrationId` is now
   `@Public()` and delegates to `MarketplaceService.handleOAuthCallback` (Redis `oauth:state:*`
   lookup, provider token exchange). Returns `{ error: 'authorization_denied' }` on provider error.
3. **FE catalogue mapping** — the gateway catalogue returns `type` (`oauth2`/`apikey`/`public`/…);
   the FE `IntegrationItem` model previously declared `authType` and read it directly (latent
   undefined at runtime). `getIntegrations` now normalizes `authType = item.authType ?? item.type`,
   and the union gained `'public'` (ONS, Crime Data, Council Tax take no credentials).
4. **Dashboard UI** — `dashboard/integrations/page.tsx` rewritten: category-grouped cards with
   per-integration health chips (`GET /integrations/health/:agencyId`), an API-key connect modal
   (skips credentials for `public` connectors), OAuth redirect on connect for `oauth2`, plus
   Sync and Disconnect actions. Public `/integrations` page AUTH_LABELS gained `public: 'Open data'`.

Verified: catalogue 54 items; `POST /marketplace/integrations/ons/connect` and `/hubspot/connect`
→ 201 active with env-driven `webhookUrl`; `GET /integrations/health/:agencyId` → 200 with both
connections listed; `POST /integrations/sync/hubspot/bulk` → 201 completed job; OAuth callback
route answers 401 on invalid state. `npm run build:api-gateway` clean, FE `next build` + `tsc --noEmit`
clean.

## Open gaps (deferred deliberately)

1. **PostGIS for `contractors.contractors` — RESOLVED** — the `Contractor` entity
   (`common/entities/entities.ts`) declares `geoPoint geometry(Point,4326)`, so PostGIS was
   required. PostGIS 3.6.2 is now installed for PostgreSQL 18 (extension `postgis`, with
   grants for role `nextroof`: `spatial_ref_sys` SELECT, `geometry`/`geography`/`box2d`/
   `box3d`/`gidx` USAGE, public schema USAGE). `ContractorsSchema1700000000115` created
   `contractors.contractors` (25 columns) and added the skipped
   `contractors.jobs.contractorId → contractors.contractors.id` FK. Geometry insert/read
   roundtrip verified as `nextroof`; `RdbmsSchemaBuilder.log()` now reports **0 CREATE TABLE**
   remaining.

2. **`payments.ledger_entries` dual-entity conflict — RESOLVED** — two entity classes mapped
   to the same table: `LedgerEntry` (`payments/payments.entities.ts`, wallet double-entry
   ledger: `walletId`, `transactionId`, `entryType`) and `ClientLedgerEntry`
   (`client-accounting/client-accounting.entity.ts`, client accounting ledger: `ledgerId`,
   `type`, `category`, `invoiceId`). Both were written at runtime, so client-accounting
   inserts would have failed against the wallet-shaped table. Fixed by moving
   `ClientLedgerEntry` to its own `payments.client_ledger_entries` table (consistent with
   its siblings `client_ledgers` / `client_statements`) via
   `ClientLedgerEntries1700000000114`; index named with TypeORM's generated name so no
   re-drift. Table was empty (freshly created) so no data migration was required.

3. **Columns/indexes/constraints on pre-existing tables — OPEN (refined)** — the live
   `RdbmsSchemaBuilder.log()` after all migrations yields **905 up-queries**, of which only
   **0 CREATE TABLE** remain (additive drift fully reconciled). The 905 break down as follows:
   - **384 `DROP COLUMN`, but 340 of these are paired 1:1 with an `ADD COLUMN` (DROP+ADD) —
     these are *type-normalization* pairs caused by a type mismatch between the DB and the
     entity metadata, NOT orphan drops**. The DB (authoritative, created by `InitialSchema…000`
     + `AuthUsersDriftFix…101`) uses `text`/`uuid`/`timestamptz`/plain `numeric` for many
     columns, while the entities declare `String` → TypeORM defaults to
     `character varying(255)`, `Date` → `TIMESTAMP` (no tz), `numeric(18,6)`, etc.
     TypeORM's `RdbmsSchemaBuilder` emits a destructive DROP+ADD (it cannot rewrite
     inline for these) instead of `ALTER COLUMN TYPE`. **Only material if
     `synchronize: true` is enabled** — it is not (app runs migrations only), so these are
     a reconcile-report artifact and are NOT real drift. *Resolution: leave as-is or align
     entity decorators to the canonical DB types (e.g. `@Column({ type: 'text' })` for
     `text` columns) to zero the diff; the safe option is to do nothing and keep migrations
     as the single source of truth.*
   - The remaining **44 `DROP COLUMN` are TRUE orphans** (DROP with no paired re-ADD) —
     columns the live entity metadata does not declare and that have *no* corresponding
     entity column. Verified table-scoped (schema.table.column):
     - `auth.users` × 3: `deletion_requested_at` / `deletion_reason` /
       `deletion_request_id` — added by `UserErasureColumns1700000000119`, written via raw
       SQL in `gdpr.service.ts`, read by the GDPR erasure/SAR flow. **KEEP** (canonical).
     - `payments.wallets` × 3: `frozenBalance` / `pspCustomerId` / `bankAccountId` —
       present in `InitialSchema…000` only; the current `Wallet` entity (`payments/payments.
       entities.ts`) does NOT declare them and **no service source file references them**
       (grep excludes my own gap3 debug scripts). **Safe to drop** (no readers).
     - `contracts.contracts` × N and `contracts.signatures` × 3: the legacy `contracts`
       schema is **NOT dead** — it is mapped by `Contract`/`ContractSignature`
       (`common/entities/entities.ts:427/449`) and read by
       `blockchain.service.ts:listDocuments`, which selects `title`, `type`, `status`,
       `documentHash`, `pdfUrl`, `createdAt` from `contracts.contracts`. This is a
       *second*, distinct contract schema from `public.contracts` (the canonical
       lifecycle tables wired to `POST /contracts/.../resend-signature`·`void`·`templates`);
       both co-exist. **Do NOT drop** `contracts.contracts.{title,type,documentHash,
       pdfUrl,status,createdAt,...}` or `contracts.signatures.*`; full per-column reader
       audit pending (table-scoped grep, since column *names* collide across tables, e.g.
       `rentAmount` is orphan on `contracts.contracts` but canonical on `tenancy.tenancies`).
     - `crm.leads`, `crm.offers`, `crm.viewings`: 15 columns (e.g. `assignedTo`,
       `convertedAt`, `convertedToId`, `intent`, `scoreTier`, `kycStatus`, `kycTier`,
       `requirements`, `createdAt`/`updatedAt`, `submittedBy`, `duration`, `feedback`,
       `type`, `cancelledAt`, `cancelReason`); note `kycStatus`/`kycTier`/`assignedTo`
        exist on `crm.clients`·`crm.tasks` (different tables) so name-level grep is noisy.
        **2026-08-02 source audit (table-scoped, all 4 services):** scanned every
        `*.ts` in `backend/apps/**` (migrations + my gap3 debug scripts excluded) for
        schema-qualified reads of each orphan column and alias reads from
        `contracts.contracts c` / `contracts.signatures s` / `crm.leads|viewings|offers`.
        - **KEEP (live reader found):** `auth.users` ×3 `deletion_*` (GDPR erasure/SAR
          raw-SQL in `gdpr.service.ts`); `contracts.contracts` ×4 `title`/`type`/
          `documentHash`/`pdfUrl` (read by `blockchain.service.ts:listDocuments` L57;
          `status`/`createdAt` are non-orphans). = 7 columns.
        - **No reader anywhere (safe to drop):** 37 columns =
          `payments.wallets` ×3 (`frozenBalance`, `pspCustomerId`, `bankAccountId`);
          `contracts.contracts` ×17 (`blockchainTokenId`, `breakClause`,
          `breakClauseDate`, `depositAmount`, `endDate`, `executedAt`, `ipfsCid`,
          `jurisdiction`, `metadata`, `noticePeriod`, `propertyId`, `rentAmount`,
          `specialClauses`, `startDate`, `tenancyId`, `voidReason`, `voidedAt`);
          `contracts.signatures` ×3 (`signerId`, `status`, `walletAddress`);
          `crm.leads` ×8 (`assignedTo`, `convertedAt`, `convertedToId`, `intent`,
          `kycStatus`, `kycTier`, `requirements`, `scoreTier`); `crm.viewings` ×5
          (`duration`, `feedback`, `type`, `cancelledAt`, `cancelReason`);
          `crm.offers` ×3 (`submittedBy`, `createdAt`, `updatedAt`).
          **⚠️ Destructive DROP migration NOT yet executed — pending approval
          (irreversible).** Legacy `contracts.*` tables are also candidates for
          whole-table drop once `public.contracts` lifecycle is confirmed stable.
    Remainer of the 905 (170): 5 `ADD CONSTRAINT … UNIQUE`, 57 `CREATE INDEX`,
   73 `DROP INDEX`, 10 `DROP CONSTRAINT`, 13 `ALTER COLUMN`, 9 `ADD FOREIGN KEY`.
   *Action:* only the 44 TRUE orphan columns are candidates for a real destructive
   migration; the 340 DROP+ADD type-normalization pairs are a non-issue while
   `synchronize=false`. The 3 `payments.wallets` orphans are confirmed unused (safe).
   `payments.transactions.{agencyId,propertyId,pspRef,metadata}` are **NOT** in the orphan
   list (entity declares them) — confirm the `contracts.contracts`/`contracts.signatures`/
   `crm.leads|offers|viewings` readers are gone before dropping anything (table-scoped).
   No duplicate entity copies exist in `payments-service`/`kiki-service`/`blockchain-service`
   — those apps have **no `*.entity.ts` files**; all entities live in
   `api-gateway/src/`, so the prior "duplicate copies read these" hypothesis is resolved
   and does not block.

## SQL schema-conformance lint gate (`npm run lint:sql`)

A DB-free CI gate (`backend/apps/api-gateway/src/scripts/lint-sql.ts`) now parses every raw
SQL template/`.query()` string in the api-gateway against the canonical camelCase schema
derived from `migrations/*.ts` (+ entity decorators as fallback), and catches the
snake_case/drift bug class **before runtime** (e.g. the former `findNearbyContractors` crash
on `c.geo_point`/`jobs_completed`/`contractor_id`).

- Usage: `npm run lint:sql` (green = exit 0), `npm run lint:sql -- --fix` (safe mechanical
  renames), `--ignore-file <glob>` (documented exclusions).
- `--fix` only rewrites refs that resolve to a schema-qualified (or unambiguously canonical)
  table; it never touches `${…}` JS interpolations or legacy bare-table queries.
- **Documented ignores** (`DEFAULT_IGNORES`): `kiki` + 10 orphaned modules not in the
  `app.module.ts` module graph (`gdpr`, `deposit-protection`, `kiki-chat`, `rent-collection`,
  `right-to-rent`, `tenant-experience`, `referral-program`, `insurance-marketplace`,
  `workflow-builder`) — these query pre-reconcile tables (`crm.tenants`,
  `kiki.maintenance_requests`, etc.) and are slated for deletion or migration.
- **Live-module fixes applied** (lint-pass static rewrites; runtime behaviour verified during
  smoke-testing, see the runtime-fix bullets below): `notifications` (auth.users
  `firstName`/`lastName` + `fcmTokens`, dropped non-canonical `device_tokens` join), `directory`
  (media subquery for `thumbnail_url`, dropped `crm.properties.thumbnail_url` fallback and
  `deleted_at` filter on `kiki.tenant_reviews`), `tenancies` tenant passport
  (`tenancy.rent_schedule` for due/paid/days-late instead of non-canonical
  `transactions.due_date`/`paid_date`; `tenancy.tenants` for the user→tenancy link),
  `inspections` (primary tenant via `tenancy.tenants`), `payments` (removed dead
  `processScheduledRentPayments`, which targeted the non-existent `rent_schedule_entries` table
  and was never called).
- **Runtime fixes caught during smoke-testing (2026-08-01, gateway on :3100)**: `contractors`
  `matchContractorsForProperty` quoted `p."regionCode"` (unquoted `p.regionCode` folded to
  `regioncode` → `QueryFailedError` → HTTP 500 on `GET /contractors/match`); `notifications`
  `getUserPreferences` removed the phantom `user_notification_preferences` query (canonical
  schema has `auth.notification_log` but no prefs table → broke the `contractor.match_found`
  in-app hook). After the fix the full feature-1 flow is verified end-to-end: match API → ranked
  `matchScore`/`distanceKm` → `contractors.match.found` on the `nr:events` Redis stream → in-app
  `contractor_match_found` notifications for all top-3 candidates.
- **Tenancies runtime fixes (2026-08-01)**: the `Tenancy` + `RentScheduleEntry` TypeORM entities
  in `common/entities/entities.ts` were pre-canonical and made every `find()`/`findOne()`/`findAndCount()`
  select phantom columns → `QueryFailedError` → HTTP 500. Realigned to the canonical schema:
  - `Tenancy`: added `tenancyType`, `noticePeriodDays`, `depositRef`, `breakClauseDate`, `renewedFrom`,
    `arrearsBalance`, `arrearsDays`, `openBankingDataUsed`; mapped `monthlyRent` → column `rentAmount`
    (so legacy callers keep working); dropped phantom `depositPaid`, `depositProtected`, `rentDueDay`,
    `regionCode`, `activatedAt`, `endedAt`, `endReason` (compat getters added where code still reads them);
    `landlordId`/`contractId`/`depositAmount`/`depositScheme` kept (they exist, nullable).
  - `RentScheduleEntry`: added `agencyId`, `propertyId`, `lateFeesApplied`, `createdAt`; dropped phantom
    `periodLabel`, `daysLate`.
  - Legacy paths in `tenancies.service.ts`: `endTenancy` no longer writes `endReason`/`endedAt`;
    `activateTenancy` no longer writes `activatedAt`; `generateRentSchedule` writes canonical columns
    (incl. `agencyId`/`propertyId`/`lateFeesApplied`, no `periodLabel`); `markRentArrears` no longer
    writes phantom `daysLate`; `createTenancy` seeds canonical NOT NULLs (`tenancyType`,
    `noticePeriodDays`, `arrearsBalance`/`arrearsDays` 0, `openBankingDataUsed` false); `getTenancy` /
    `getTenanciesForAgency` use only the real `tenants` relation (old `property`/`agent` relations don't
    exist on the entity).
  - Verified end-to-end with seeded fixture (tenant `e2e.tenant@nextroof.test`, tenancy
    `2f6f0000-0000-4000-8000-000000000001` on 10 Downing St, 6 rent-schedule rows, KYC-approved
    `crm.clients`, active `arrears.open_banking_consents`): `GET /api/v1/tenancies/mine` → 200,
    `GET /api/v1/tenancies/:id/rent-schedule` → 200, passport → 200 with `score 88`,
    `onTimePaymentRate 75`, `identityVerified true`, `openBankingLinked true`.
- **Directory runtime fixes (2026-08-01)**: the module **is** imported in `app.module.ts` (routes were
  mounted but 500ing). `getAgents`/`getAgencies` used `LIMIT ${idx++} OFFSET ${idx++}` template
  interpolation, which inlined raw numbers instead of `$N` placeholders → `bind message supplies 2
  parameters, but prepared statement requires 0` → HTTP 500; now `LIMIT $${idx++} OFFSET $${idx++}`.
  Filter conditions used snake_case columns (`u.region_code`, `u.first_name`/`u.last_name`,
  `u.agency_id`) that don't exist on the canonical camelCase tables → quoted camelCase. Row-mapping
  helpers (`mapAgent`/`mapAgency`/listings/reviews) read snake_case keys the camelCase SELECTs never
  emitted (e.g. `r.first_name` vs `firstName`, `r.created_at` vs `createdAt`,
  `p.address_line1`/`p.property_type`/`p.agent_id` vs camelCase, `r.review_text` vs `reviewText`) →
  aligned to the actual column keys. `kiki.tenant_reviews.agencyId`/`tenantId` are `varchar` while the
  join targets are `uuid` → cast `r."agencyId"::uuid` and `u.id::text = r."tenantId"`. Verified:
  `GET /agents` (list + `?name=`/`?region=` filters), `GET /agents/:id`, `GET /agencies`,
  `GET /agencies/:id` all **200** with correct fields (market context, agents, listings, reviews).
- **Analytics runtime fixes (2026-08-01)**: `getPortfolioStats` used a non-existent `property` relation on
  `Tenancy`, queried phantom columns via the misaligned `Transaction`/`MaintenanceRequest` entities
  (`payments.transactions.agencyId`/`propertyId` and `tenancy.maintenance_requests.quotedAmount`/`createdAt`
  exist in the DB but the entities don't declare them; the entities still declare phantom columns
  `fee`/`netAmount`/`pspReference`/`ledgerEntryId`/`fxRate`/`counterpartyWalletId` and
  `contractorId`/`reportedAt`/`deletedAt`) → every analytics call would 500. Now reads transactions +
  maintenance via raw `DataSource.query` against the canonical tables (rent + `settled` status), drops the
  invalid `property` relation, and reads `Tenancy.monthlyRent` instead of phantom `rentAmount`.
  `getLandlordSummary` dropped the non-existent `property`/`tenant` relations and resolves property
  addresses from `crm.properties` + tenant names from `tenancy.tenants` ⋈ `auth.users`
  (`u.id::text = tt."userId"`). Verified end-to-end: `GET /analytics/portfolio` (+`?period=`),
  `GET /analytics/landlord-summary`, `GET /analytics/reports`, `GET /analytics/portfolio/export` all **200**
  (`totalMonthlyRent 1850`, occupancy 100%, property/void/yield data populated from the seeded fixture).
- **`Transaction` / `MaintenanceRequest` entity drift — RESOLVED 2026-08-01**: all four copies of
  `payments/payments.entities.ts` (payments-service, kiki-service, blockchain-service, api-gateway)
  are now **identical and aligned to the canonical `payments.transactions`** (verified against the
  live DB columns: `agencyId`, `propertyId`, `pspRef`, `metadata jsonb`; no phantom columns).
  `MaintenanceRequest` in all service `common/entities/entities.ts` copies now matches the
  gateway-canonical version against `tenancy.maintenance_requests` (adds `priority`, `reference`,
  `quotedAmount`, `actualAmount`, `assignedContractorId`, `assignedJobId`, `resolvedAt`,
  `createdAt`; drops phantoms `contractorId`/`reportedAt`/`deletedAt`). All copies MD5-verified
  identical. Analytics is unaffected (already raw SQL); payments `findAndCount`/`findOne` now
  select real columns. Verification: `npm run build:api-gateway`, `build:payments-service`,
  `build:kiki-service`, `build:blockchain-service` all clean; `lint:sql` 0 violations.
- **Inspections module — RESOLVED 2026-08-01** (was "dead / out of graph"): the feature was
  marketed but dead end-to-end — the FE calls `GET/POST /properties/inspections` and
  `PATCH /properties/inspections/:id` (nonexistent), expects camelCase (`inspectionType`,
  `scheduledAt`) and `{ results }` with `property.addressLine1`, while the backend exposed only
  `/inspections` against a non-existent bare `inspections` table (every query `.catch(() => [])`).
  Fixes: new migration `InspectionsSchema1700000000118` creates `crm.inspections`
  (`id, agency_id, property_id → crm.properties, tenancy_id, inspection_type, status,
  scheduled_at, inspector, notes, report_url, completed_at, created_at, updated_at` + 4 indexes);
  `InspectionsController` remounted at `@Controller('properties/inspections')` (before
  PropertiesModule's `:id` route, so `id='inspections'` is never swallowed) with
  GET/POST/`GET :id`/`GET upcoming`/`GET property/:propertyId`/`PATCH :id`/`PUT :id/complete`;
  service rewritten with camelCase `mapRow` + raw SQL joins to `crm.properties`
  (`p."addressLine1"` — camelCase columns); DTOs typed (`UpdateInspectionDto`, `CompleteInspectionDto`
  gains `notes`) so the global `whitelist:true` pipe doesn't strip bodies. Fixed a TypeORM quirk:
  `UPDATE … RETURNING *` returns `[[rows], rowCount]`, so `const [row]` captured the inner array
  and responses serialized to `{}` — a `firstRow()` helper now unwraps both shapes. Verified
  end-to-end through the gateway (agent JWT): CREATE 201, GET 200 (with `property.addressLine1`),
  PATCH 200, PUT complete 200 (all returning full camelCase bodies), LIST `{ results }`, UPCOMING
  200; smoke-test rows cleaned from `crm.inspections`.
- **GDPR export / portability / erasure — RESOLVED 2026-08-02**: `gdpr.service.ts` was rewritten
  against the canonical schema (it had been `DataSource.query`-free and targeted bare/snake_case
  pre-reconcile tables). The three operations now read/write schema-qualified canonical tables:
  - SAR (`GET /gdpr/subject-access-request`): profile from `auth.users`, plus `auth.refresh_tokens`,
    `crm.clients`, `crm.communications`, `crm.viewings`, `payments.transactions`, `crm.properties`
    ownership, and `compliance.property_documents` — no phantom columns.
  - Portability (`POST /gdpr/portability`): same canonical reads.
  - Erasure (`POST /gdpr/erasure`): creates a `deletion_request_id`, sets
    `auth.users.deletion_requested_at` / `deletion_reason` / `deletion_request_id` via the new
    migration `UserErasureColumns1700000000119`, and returns an `estimatedCompletion` date
    (GDPR 30-day window). Mismatched confirm-email returns `{"success":false,…}` instead of a 500.
  Verified through the gateway (admin JWT): SAR 200, portability 200, erasure 200 + columns
  written to `auth.users` (row cleaned afterwards).
- **`GET /properties/search` — RESOLVED 2026-08-02**: the search method used PostGIS
  (`ST_DWithin`/`location`) and phantom `published_at`/snake_case refs against the canonical
  `properties.properties` (camelCase, no `location` geometry column). Rewritten to plain SQL:
  haversine distance in km from `lat`/`lng`, `photos[1]::text` as thumbnail, camelCase aliases,
  and proper `LIMIT $${n} OFFSET $${n}` placeholder handling. Live test returns 200
  (`total=0,count=0` — DB empty, no crash) with all filters (`q`, `type`, `bedrooms`, `minPrice`,
  `maxPrice`, `lat`/`lng`/`radius`, `page`/`limit`).
- **Marketplace / documents / receipts / saved-searches / my-properties routes — ADDED 2026-08-02**:
  FE-audit routes that had no backend implementation were added (DataSource-backed, FE shape):
  - `GET /blockchain/documents` — `BlockchainService.listDocuments` (UNION of
    `contracts.contracts` + `compliance.property_documents` + `kiki.tenant_documents`).
  - `GET /marketplace/contractors` + `POST /marketplace/quote-requests` —
    `MarketplaceService.listContractors`/`requestQuote`.
  - `GET /payments/receipts` — `PaymentsService.listReceipts` (transactions ⋈ wallets ⋈ auth.users,
    type mapping `rent`→`rent_receipt`, `deposit`→`deposit_receipt`, `maintenance`→`maintenance_invoice`).
  - `GET /properties/saved-searches` + `DELETE /properties/saved-searches/:id` (routed before `:id`).
  - `GET /properties/my` (crm.properties ⋈ tenancy.tenancies for rent/rentFrequency/tenancyStatus).
- **Contracts routes — RESOLVED 2026-08-02**: FE contract-detail page calls three endpoints that
  did not exist: `POST /contracts/:id/resend-signature` (`{partyId}` or `"all"`), `PATCH /contracts/:id/void`,
  `GET /contracts/templates?type=&region=`. Added `resendSignature`/`voidContract`/`listTemplates` to
  `ContractsService` (TypeORM repos against `public.contracts`/`public.contract_signatures`/
  `public.contract_templates`) and wired controller routes (`GET templates` placed before `@Get(':id')`
  so the literal path is not swallowed; `getTemplate` where-clause corrected `regionCode` → `region`).
  Guard rail: `tenant_documents` entity gained an explicit `name: 'deletedAt'` mapping so the
  `lint:sql` schema (derived from migrations + entity decorators) reflects the real column.
  Verified live: resend (`all` + specific party) → 200 `{success, reminded}`; void → 200
  `{status:'void'}`; re-void/resend-on-void → 400; templates → 200 `{results,total}`. Test rows
  cleaned from `public.contracts` / `public.contract_signatures`.
- **Dead FE exports — REMOVED 2026-08-02**: `disableMfa` (`frontend/src/lib/api/index.ts`,
  no backend `/auth/mfa/disable` route) and the unused `NeighbourhoodCard` component
  (`frontend/src/components/property/NeighbourhoodCard.tsx`, referenced nothing and queried a
  non-existent `/properties/:id/neighbourhood`).

## Verification

- `npm run db:migrate` → applied in order: `SchemaReconcile1700000000113`,
  `ClientLedgerEntries1700000000114`, `ContractorsSchema1700000000115`,
  `CalendarSyncLogsConnectionNullable1700000000116`, `ContractorMatching1700000000117`,
  `InspectionsSchema1700000000118`, `UserErasureColumns1700000000119`
- `npm run lint:sql` → **0 violations** across the live api-gateway tree.
 - `RdbmsSchemaBuilder.log()` after all migrations → remaining `CREATE TABLE`
   count: **0**; 905 up-queries total = 340 DROP+ADD type-normalization pairs
   (non-actionable while `synchronize=false`) + 44 TRUE orphan DROP COLUMNs + 170
   index/constraint/FK changes (see gap-3 refinement). Updated 2026-08-02.
- `contractors.contractors` geometry roundtrip (INSERT `ST_MakePoint`/`::geometry` →
  `ST_AsText` → DELETE) succeeds as role `nextroof`.
- `npm run test:unit` → 6 suites / 36 tests passed (unchanged).
- `npm run build:api-gateway` + `npm run build:payments-service` +
  `npm run build:kiki-service` + `npm run build:blockchain-service` → clean.
- Frontend `tsc --noEmit` + `next build` → clean.
- Scheduler crons (task-management daily 6 AM, SLA every 5 min, billing dunning hourly)
  run clean against the reconciled tables.
- Payments write path (2026-08-01): 4 consecutive transfers → 201 in 76 ms / 305 ms / 312 ms /
  1 359 ms; balances and `payments.transactions` rows verified in the live DB.
- Inspections (2026-08-01): full CRUD verified through the gateway on :3100 (CREATE 201,
  GET/PATCH/PUT-complete 200, LIST `{ results }`, UPCOMING 200), FE contract fields confirmed,
  test rows cleaned up.
- GDPR (2026-08-02): SAR / portability / erasure verified through the gateway on :3100 with an
  admin JWT; `auth.users` erasure columns confirmed written; test row cleaned.
- Search + new routes (2026-08-02): `GET /properties/search` 200; `GET /blockchain/documents`,
  `GET /marketplace/contractors` + quote-requests, `GET /payments/receipts`,
  `GET/DELETE /properties/saved-searches`, `GET /properties/my` all 200 with FE shapes;
  contracts `resend-signature` / `void` / `templates` 200 (+400 guards); test rows cleaned.
- Dead FE code (2026-08-02): `disableMfa` + `NeighbourhoodCard` removed; FE `tsc --noEmit` +
  `next build` still clean.
