# NextRoof — Azure Deployment Plan

> Status: **VALIDATED (config)** — B1–B5 fixed; offline gates all PASS (terraform fmt/validate,
> build, lint:sql, test:unit, migration dry-run, quota). `terraform plan` deferred to azure-deploy:
> committed tfstate/variables still target the OLD subscription (`15178061-…`) while `az` is on
> the NEW sub (`a14702a0-…`); deploy must init a fresh backend state + `-var` for the new sub/tenant.
> Gap-3 drop migration `1700000000120` written + dry-run-verified; runs only against fresh Azure Postgres.
> Prepared by: opencode (azure-prepare skill)
> Workspace: `nextroof/` (NestJS backend + Next.js frontend + Expo mobile)

---

## 1. Mode
**MODIFY / Prepare existing** — the repo already contains a full deployment scaffold
(Terraform + AKS + Helm + GitHub Actions + Dockerfiles + SQL migrations). This plan
audits, repairs, and finalizes that scaffold for an actual Azure deploy. It does **not**
generate new Bicep/azd templates (project already chose Terraform + Kubernetes).

## 2. Target Architecture (as scaffolded)
| Component | Azure service | Mechanism |
|-----------|---------------|-----------|
| Backend API (NestJS, single app) | AKS (container) | `backend/Dockerfile` → ACR → Helm (`infra/helm`) |
| Frontend (Next.js) | **AKS container** (decided) | `frontend/Dockerfile` → ACR → Helm (`infra/helm`, `nextroof-frontend`) |
| PostgreSQL | Azure DB for PostgreSQL Flexible Server | `modules/azure-postgres` |
| Redis | Azure Cache for Redis | `modules/azure-redis` |
| Blob/media | Azure Blob Storage | `modules/azure-storage` |
| Secrets | Azure Key Vault | `modules/azure-key-vault` |
| Registry | Azure Container Registry (Premium, geo-replicated) | `azure-main.tf` |
| Ingress/WAF | App Gateway WAF + K8s ingress | `infra/k8s`, `azurerm_web_application_firewall_policy` |
| Events | Azure Event Hubs (Kafka-compatible) + Service Bus | `azure-main.tf` |
| IaC state | Azure Blob (`nextroofsatfstate` / `tfstate` container) | `backend "azurerm"` |
| CI/CD | GitHub Actions `deploy-azure.yml` + `scripts/deploy-azure.sh` | OIDC auth |

## 3. Existing Scaffold Inventory (verified)
- `backend/Dockerfile` — multi-stage, non-root, healthcheck on `/api/v1/health/ready`. **Has a bug (B1).**
- `frontend/Dockerfile` — multi-stage standalone Next.js. Assumes `output: 'standalone'`.
- `infra/terraform/main.tf` — **GCP** config (google provider, gcs backend), left in root.
- `infra/terraform/azure/azure-main.tf` — **Azure** config (azurerm, azurerm backend, full resources), rewritten in clean HCL.
- `infra/terraform/azure/azure-variables.tf` — Azure vars (subscription/tenant/env/location/network/sizing), rewritten in clean HCL.
- `infra/terraform/azure/modules/{aks,azure-vnet,azure-postgres,azure-redis,azure-storage,azure-key-vault}` — Azure modules (rewritten in clean HCL). GCP modules `vpc/gke/cloudsql` remain in root.
- `infra/helm/` — Helm chart (`values-staging.yaml`, `values-production.yaml`, `values-azure.yaml`).
- `infra/k8s/nextroof.yaml` + `infra/k8s/azure/{workload-identity,external-secrets}.yaml`.
- `infra/sql/migrations/*.sql` + `init.sql` — DB schema.
- `.github/workflows/deploy-azure.yml` — full CI/CD (validate → ACR build → terraform → **provision-secrets (GitHub secrets → Key Vault)** → migrate → helm → E2E → smoke → notify). SWA removed; frontend deploys as an AKS container.
- `scripts/deploy-azure.sh` (v2.0, 690 lines) — manual orchestration: `bootstrap|secrets|build|migrate|deploy|frontend|mobile|rollback|status|logs|ssl|smoke|destroy|full`.
- `.env.deploy.template` — documents all required env vars/secrets.
- `scripts/GITHUB_SECRETS.md` — OIDC + secret setup guide.

## 4. BLOCKERS (must fix before a real deploy)

### B1 — CRITICAL: backend Dockerfile builds wrong target ✅ FIXED
`backend/Dockerfile` used `ARG SERVICE=auth` and `RUN npx nest build ${SERVICE}`.
The backend is a **single NestJS app** (`nest-cli.json` → `sourceRoot: src`, `npm run build` = `nest build`, no projects). `npx nest build auth` **fails** ("Cannot find project 'auth'").
**Fix applied:** dropped the SERVICE arg; now `RUN npx nest build`. Migration path `dist/src/scripts/run-migrations.js` matches `nest build` output.

### B2 — CRITICAL: Terraform duplicate `terraform{}` block ✅ FIXED
`infra/terraform/` contained BOTH `main.tf` (GCP: `terraform { backend "gcs" }`) and
`azure-main.tf` (Azure: `terraform { backend "azurerm" }`). Terraform forbids >1 `terraform` block.
**Fix applied:** isolated Azure config into `infra/terraform/azure/` (azure-main.tf, azure-variables.tf,
and modules aks/azure-vnet/azure-postgres/azure-redis/azure-storage/azure-key-vault). GCP `main.tf`/
`outputs.tf`/`variables.tf` + GCP modules left in `infra/terraform/` root. `scripts/deploy-azure.sh`
`TERRAFORM_DIR` updated to `infra/terraform/azure`. `.github/workflows/deploy-azure.yml` still needs the
same path update (B7/step 7).

### B3 — CRITICAL: Terraform module reference typo ✅ FIXED
`azure-main.tf` referenced `module.keyvault.id` / `depends_on = [module.keyvault]`, but module is
declared `module "key_vault"`. **Fix applied:** all 3 spots renamed to `module.key_vault`.

### B4 — HIGH: Terraform undefined local ✅ FIXED
`azure-main.tf` used `tags = local.common_tags` but `locals` only defines `local.tags`.
**Fix applied:** changed to `local.tags`.

### B5 — HIGH: Frontend hosting / invalid HCL ✅ FIXED (decision: AKS container)
Decision from user: **frontend runs as an AKS container** (not SWA). The Helm chart was originally
modelled for 12 microservices but the backend is a **single NestJS monolith** — topological mismatch.
**Fix applied:**
- `azure-main.tf` + all 6 module `main.tf` files rewritten in clean, canonical HCL (`terraform fmt -recursive` → exit 0).
- `frontend/Dockerfile` uses classic `next start` (standalone disabled in `next.config.js` due to Windows PWA build race) and accepts `NEXT_PUBLIC_*` build args (inlined at build time).
- Helm chart (`infra/helm`) **rebuilt for the monolith**: removed old `deployment/service/hpa/ingress.yaml`; added `_helpers.tpl`, `serviceaccount.yaml`, `backend.yaml`, `frontend.yaml`, `ingress.yaml` (nginx, API→backend, web→frontend), `externalsecret.yaml`. `values*.yaml` now use a `backend`/`frontend`/`ingress`/`externalSecrets`/`serviceAccount` schema.
- `infra/k8s/nextroof.yaml` rewritten to the same monolith reference manifest.
- CI `deploy-frontend` step changed from SWA → AKS rollout; smoke-test endpoint resolution fixed to the AKS ingress hosts.

### B6 — MEDIUM: Key Vault secret contract (DEPLOY-TIME PREREQ) — sync wired
Workflow + script expect Key Vault secrets with exact names: `database-url`, `redis-url`,
`jwt-secret`, `jwt-refresh-secret`, `encryption-key`, `kafka-brokers`, `kafka-sasl-password`,
`stripe-secret-key`, `google-client-secret`, `sendgrid-api-key`, `twilio-auth-token`,
`anthropic-api-key`, `mapbox-token`, `next-public-api-url`, etc.
- **Local:** `.env.deploy` created from `.env.deploy.template` (git-ignored) and synced via `deploy-azure.sh secrets --env <env>` → `az keyvault secret set`.
- **CI:** new `provision-secrets` job syncs the matching GitHub secrets → Key Vault (`deploy-azure.yml`).
All ExternalSecret `remoteKey` values match these bare lowercase-dashed KV names.

### B7 — MEDIUM: ACR backend state + bootstrap ordering / CI path ✅ DONE
`azure-main.tf` backend uses RG `nextroof-tfstate-rg` / SA `nextroofsatfstate` (created by
`deploy-azure.sh bootstrap`). terraform apply creates the ACR the images push to, so infra applies
**before** build for all envs. **Script** `TERRAFORM_DIR` repointed to `infra/terraform/azure`.
**CI** updated: `infrastructure` job runs for **all** envs (not prod-only) with `environment=${{ env }}`,
working-directory `infra/terraform/azure`; `provision-secrets` runs after infra; `migrate`/`deploy` depend on it.

### B7b — Workload Identity wiring (Terraform-managed)
To avoid manual `az` steps, `azure-main.tf` now creates:
- `azurerm_user_assigned_identity.eso` + `azurerm_role_assignment.eso_kv_secrets_user` (Key Vault Secrets User) + `azurerm_federated_identity_credential.eso` (subject `system:serviceaccount:nextroof:nextroof-eso-sa`).
- `azurerm_federated_identity_credential.backend` (subject `system:serviceaccount:nextroof:nextroof-backend-sa`) bound to the AKS kubelet identity.
The backend identity already receives a Key Vault access policy (Get/List) from the `key_vault` module.

### B8 — MEDIUM: Runtime dependencies / app boot (DEPLOY-TIME PREREQ)
Backend requires valid `DATABASE_URL`, `REDIS_URL`, Kafka brokers, and several API keys at startup.
Missing required config (e.g. `KAFKA_BROKERS`) can prevent the container from becoming ready.
The External Secrets operator projects these into the `nextroof-backend-secrets` K8s Secret consumed by
the backend Deployment, so they must exist in Key Vault (B6) before the pods become Ready.

## 5. Remediation Plan (proposed execution order)
1. **Fix B1** — `backend/Dockerfile`: `npx nest build` (no SERVICE arg).
2. **Fix B2/B3/B4** — isolate Azure Terraform into `infra/terraform/azure/`; rename `module.keyvault`→`module.key_vault`; `local.common_tags`→`local.tags`. 
3. **Decide B5** — frontend host (recommend AKS container). Adjust Helm/ingress + script accordingly.
4. **Verify Terraform**: `terraform init` + `terraform validate` + `terraform plan` in `infra/terraform/azure/` (after setting backend state RG/SA).
5. **Verify image builds**: `az acr build` for backend (and frontend) — or local `docker build` to confirm Dockerfiles work.
6. **Prepare secrets**: create `.env.deploy` from template; document required Key Vault secret names; `deploy-azure.sh secrets`.
7. **Wire CI**: update `deploy-azure.yml` + `deploy-azure.sh` paths to the new Terraform dir; ensure infra runs before build for all envs.
8. **Functional verification**: `terraform apply` (staging), `deploy-azure.sh migrate`, `deploy-azure.sh deploy`, smoke tests.

## 6. Decisions (RESOLVED)
- **Environment target:** **both** (staging + production).
- **Region:** primary `uksouth`, DR `ukwest` (per `azure-variables.tf`).
- **Frontend hosting:** **AKS container** (not SWA).
- **Images:** built with **`az acr build`** (ACR Tasks) — no local Docker Desktop required.
- **Secrets:** Azure Key Vault + **External Secrets Operator** + **Workload Identity** (no static pod secrets).

## 7. Validation Proof (offline gate run 2026-08-02)

| Check | Command | Result |
|-------|---------|--------|
| Terraform formatting | `terraform fmt -check -recursive infra/terraform/azure` | **PASS** (exit 0) |
| Terraform init (providers) | `terraform -chdir=infra/terraform/azure init -input=false -backend=false` | **PASS** (azurerm v3.117.1, azuread, null v3.3.0, kubernetes, helm, random cached/installed) |
| Terraform validate | `terraform -chdir=infra/terraform/azure validate` | **PASS** (exit 0; only deprecation warnings: `zone_redundant` on `azurerm_servicebus_namespace` — non-blocking) |
| Backend build | `npm run build:api-gateway` (NestJS `nest build`) | **PASS** (migration `1700000000120` compiles & loads) |
| SQL lint gate | `npm run lint:sql` | **PASS** (0 violations) |
| Unit tests | `npm run test:unit` | **PASS** (6 suites / 36 tests) |
| Migration dry-run | gap-3 `1700000000120` DROP statements run inside `BEGIN…ROLLBACK` vs local DB | **PASS** (all 6 batches OK; column counts restored — no persistence) |
| Quota (region) | `az vm list-usage -l uksouth` + `az quota` | **PASS** — 65 regional vCPUs available (no increase needed); Standard DSv3 family quota is the constrained one (see AGENTS.md: prefer `Standard_D4s_v5` for backend pool) |
| New-subscription auth match | `az account show` | detected sub `CHANGE_ME` / tenant `96cb1af7-f1d4-4a65-ab32-2d641c985725` |
| **`terraform plan`** | `terraform -chdir=infra/terraform/azure plan -var subscription_id=… -var tenant_id=… -var location=uksouth` | **BLOCKED (env, not code)** — `401 InvalidAuthenticationTokenTenant`: the committed `terraform.tfstate` + `azure-variables.tf` still target the OLD subscription `15178061-4b15-46ed-9c4a-38ce0b485428` (tenant `cbe60f81-8bd5-…`, rg `nextroof-staging-rg`), while `az` is logged into the NEW sub/tenant. This is an **environment/backend-state mismatch**, not a configuration defect. **Resolution belongs to the deploy step:** init a **fresh tfstate backend** in the new subscription (`deploy-azure.sh bootstrap`) and pass `-var environment=<env> -var subscription_id=<NEW> -var tenant_id=<NEW> -var location=uksouth` so plan/apply target the new sub exclusively. The committed stale `terraform.tfstate` must NOT be reused for the new deployment.

> **Validation status:** configuration validated (fmt/init/validate/build/lint/test/dry-run all green). `terraform plan`/`apply` against the new subscription is deferred to `azure-deploy`, which provisions the fresh backend state and targets the new sub/tenant/env — this requires your approval (billable Azure resource creation).

## 8. Notes / ACR
- No new third-party dependencies introduced by the fixes.
- All secrets sourced from Key Vault / `.env.deploy` (git-ignored) — nothing committed.
- Lint still gated by pre-existing missing ESLint config (unrelated).

## 9. Go-Live Runbook (ordered)
**Pre-flight gate (offline-capable, catches every consistency issue):**
```bash
./scripts/pre-flight.sh <staging|production>
# PASS=.. WARN=.. FAIL=..  → fix any FAIL before touching Azure
```
Requires `helm` for the chart-render check (install it where you run this).

**Live steps (need Azure creds + network):**
1. **Auth + state backend.** `az login` (or OIDC in CI). Create the tfstate RG/SA/container
   (`nextroof-tfstate-rg` / `nextroofsatfstate` / `tfstate`) — done by `deploy-azure.sh bootstrap` locally.
2. **Terraform.** `cd infra/terraform/azure && terraform init && terraform validate &&
   terraform plan -var="environment=<env>" -var="subscription_id=..." -var="tenant_id=..." &&
   terraform apply`. Creates AKS, Postgres Flexible Server (FRESH, empty), Redis, ACR, Key Vault,
   and the Workload-Identity federated credentials.
3. **Secrets.**
   - Local: `cp .env.deploy.template .env.deploy` → fill real values → `./scripts/deploy-azure.sh secrets --env <env>`.
   - CI: set the matching GitHub repo secrets (the `provision-secrets` job syncs them to Key Vault).
4. **Migrate.** `deploy-azure.sh migrate` runs `run-migrations.js` against Azure Postgres in order
   (000 → 113 → 114 → 115 → 116 → 117 → 118 → 119 → **120**). On the fresh Azure DB this also
   applies `1700000000120-Gap3OrphanColumns` (the gap-3 destructive drop of 37 confirmed-unused legacy
   columns — safe because InitialSchema(000) created the tables empty first). This migration is
   **not** run against the local prod DB (localhost `nextroof`), which holds real data.
5. **Deploy app.**
   - Local: `./scripts/deploy-azure.sh all --env <env>` (bootstrap → secrets → build → migrate → deploy).
   - CI: push/merge to `develop`/`main` with the `ci:deploy` label →
     `validate → build → terraform → provision-secrets → migrate → helm → e2e → smoke → notify`.
6. **Verify pods + ESO.** `kubectl get pods -n nextroof-<env>`; confirm the operator created the secret:
   `kubectl get secret nextroof-backend-secrets -n nextroof-<env>` and
   `kubectl get externalsecret -n nextroof-<env>`.
7. **DNS + TLS (see §10).**

## 10. DNS + TLS
The frontend/backend are served by the nginx ingress (`nextroof-<env>-ingress`). Required:
1. Get the ingress external IP:
   `kubectl get svc ingress-nginx-controller -n ingress-nginx`.
2. Create **A records** (in your DNS provider) for:
   - `nextroof.co.uk` and `api.nextroof.co.uk` (production)
   - `<env>.nextroof.co.uk` and `api-<env>.nextroof.co.uk` (staging)
   all pointing at that IP.
3. TLS is issued by **cert-manager** (Let's Encrypt) — confirm:
   `kubectl get certificate,clusterissuer -n nextroof-<env>`.
   Until the cert is issued, the app is reachable over HTTP / a self-signed cert
   (`curl -k https://<env>.nextroof.co.uk/`).
4. Smoke: `curl -k https://<env>.nextroof.co.uk/` (200) and
   `curl https://api-<env>.nextroof.co.uk/api/v1/health` (200).

## 11. First-run risk watchlist
- **Key Vault secret contract:** every `remoteKey` in `values-*.yaml` must exist in KV
  (done by `provision-secrets` / `deploy-azure.sh secrets`). Missing one → ESO can't build
  `nextroof-backend-secrets` → backend pod stays pending/error.
- **Backend startup env (`backend/src/main.ts`):** `DATABASE_URL`, `REDIS_URL`, `KAFKA_BROKERS`,
  `JWT_SECRET`, etc. must be present and valid or the container won't become Ready.
- **Workload Identity:** the federated credentials (created by Terraform) must match the SA subjects
  `system:serviceaccount:nextroof-<env>:nextroof-backend-sa` and `:nextroof-eso-sa`. If ESO can't read
  KV, check the `nextroof-eso-sa` annotation + the `Key Vault Secrets User` role assignment.
- **Helm `serviceAccount.create: false`:** the `nextroof-backend-sa` must exist (applied by
  `workload-identity.yaml`) before `helm upgrade`; otherwise the backend pods won't schedule.
