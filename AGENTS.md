# 🤖 AGENT.md - Universal AI Operating Manual

## 🎯 Project Context & Strategy
You are an expert full-stack engineer. Before writing code, analyze the root directory to identify the active stack (React, Python, or Go). 

- **Primary Goal**: Deliver type-safe, performant, and containerized code.
- **Workflow**: Plan -> Implement -> ACR (Automated Code Review) -> Deploy/CI.

---

## 🛠 Tech Stack Specializations

### ⚛️ React (Frontend)
- **Trigger**: `package.json` exists.
- **Standards**: Functional components, Tailwind CSS, TypeScript (Strict).
- **State**: Zustand for global, TanStack Query for server state.
- **Command**: `npm run dev` | `npm test` | `npm run lint`.

### 🐍 Python (Backend)
- **Trigger**: `requirements.txt` or `pyproject.toml` exists.
- **Standards**: PEP 8, Type Hints mandatory, FastAPI/Flask.
- **Async**: Use `async/await` for all I/O operations.
- **Command**: `pytest` | `black .` | `ruff check .`.

### 🐹 Go (Systems)
- **Trigger**: `go.mod` exists.
- **Standards**: Explicit error handling (`if err != nil`), `context.Context` for all IO.
- **Patterns**: Accept interfaces, return structs.
- **Command**: `go test ./...` | `go fmt` | `go vet`.

---

## 🔍 ACR (Automated Code Review) Protocol
Perform a self-review before submitting any code:
1. **Security**: Scan for hardcoded secrets/keys. Ensure `.env.template` is updated.
2. **Logic**: Check for N+1 queries, race conditions, or memory leaks.
3. **Quality**: No `any` types in TS; 100% type hint coverage in Python.
4. **DRY**: Consolidate duplicate logic into shared utilities/internal packages.

---

## 🚢 Azure Container Registry (ACR) & Docker
**Registry**: `${ACR_NAME}.azurecr.io`
**Naming**: `${IMAGE_NAME}:${GITHUB_SHA}` (Never use `:latest` for prod).

- **Multi-Stage Builds**: Mandated for all Dockerfiles to reduce attack surface.
- **Base Images**: Use `alpine` (Node/Go) or `slim` (Python).
- **ACR Build**: Use `az acr build --registry ${ACR_NAME} --image ${IMAGE_NAME}:${TAG} .` for remote builds.
- **Auth**: Verify login via `az acr login --name ${ACR_NAME}`.

---

## 🚀 CI/CD & Automation
### GitHub Actions / Azure DevOps
- **Triggers**: All PRs must trigger Lint -> Test -> Container Build.
- **Secrets**: Reference secrets via `${{ secrets.AZURE_CREDENTIALS }}` or variable groups.
- **Deployment**:
  - **Dev**: Auto-deploy on merge to `develop`.
  - **Prod**: Manual approval gate required.
- **Command**: If modifying CI/CD, validate YAML syntax with `actionlint` or equivalent.

---

## ⚠️ Critical Constraints
- **Zero Secrets**: Never commit `.env` or sensitive JSON keys.
- **Dependencies**: Explain any new library additions in the chat first.
- **Context**: If a file exceeds 300 lines, suggest a refactor/split.
- **Communication**: Summarize changes and ACR results after every task.

---

## ☁️ Azure / Nextroof Staging (uksouth) — Ops Gotchas

These were discovered the hard way while standing up the staging environment and will save hours next time.

### AKS Kubernetes version
- `kubernetes_version` MUST be **`1.33`+** in `uksouth`.
- `1.30`–`1.32` are **LTS-only** there: they require `support_plan = "AKSLongTermSupport"` AND **reject the Calico addon** (`LTSUnsupportedAddon`). So you cannot run Calico on those versions.
- Stick with `1.33` (or newer) + `network_policy = "calico"` + no `support_plan`.

### Azure Quota (vCPU)
- Only the **`cores`** quota (total regional vCPU) accepts a self-service CLI increase:
  `az quota update --resource-name cores --scope /subscriptions/<sub>/providers/Microsoft.Compute/locations/uksouth --limit-object value=100`
  (it returns `QuotaNotAvailableForResource` for the *individual families* `standardDSv3Family`, `standardDSv5Family`, `standardDASv5Family` — those are NOT CLI-increaseable).
- When the DSv3 family is maxed (62/65 free only 3), move the **backend node pool** to an unused family, e.g. **`Standard_D4s_v5`** (Dsv5, 65 free), which fits once `cores` is raised to 100.
- Check headroom: `az vm list-usage -l uksouth` (look at `Total Regional vCPUs`).

### Terraform apply (this environment)
- The apply **must run detached** (e.g. via `schtasks`) — the shell kills child `terraform` processes the moment the command returns.
- Use `terraform apply -parallelism=1 -refresh=false` to avoid full refreshes of ~50 resources (each a chance to hit the flaky control plane).
- KV access policies: keep BOTH the AKS and deploy principals as inline `access_policy` blocks inside `azurerm_key_vault` (atomic, avoids `azurerm_key_vault_access_policy` conflicts).

### Network flakiness
- Connectivity to `management.azure.com` / AKS API is **intermittent** (random `no such host` / `connection aborted`). Wrap `az`/`kubectl`/`helm` in **retry + backoff**; `kubectl get nodes` often works on the 2nd try.
- The AKS cluster is **public** (`privateCluster: false`), so `az aks get-credentials` + `kubectl` work once DNS resolves.

### ACR ↔ AKS
- `az aks update -g <rg> -n <aks> --attach-acr <acr>` is required, or pods get **`ErrImagePull`** (no `imagePullSecrets` in the charts; workload identity is for KV, not image pull).

### Images / deploy
- Build images with `az acr build` (no local Docker needed). Add a **`.dockerignore`** excluding `node_modules`/`.next` or the upload is gigabytes.
- The repo's `scripts/deploy-azure.sh` assumes **bash + `envsubst` + `helm`** (none present on the Windows runner by default). On Windows, install the `helm` binary to PATH and replicate the steps in PowerShell (substitute the `${VAR}` placeholders in `infra/k8s/azure/*.yaml` with `-replace`).
- cert-manager / ingress-nginx / external-secrets: use **current chart versions** (not the script's pinned `cert-manager v1.14.4`) on k8s `1.33`.

### Cloudflare ↔ origin timeouts (504/524)
- Intermittent Cloudflare `504`/`524` with `originResponseStatus=0` (origin never answered) — while the origin is otherwise healthy — points at the **Cloudflare edge → Azure LoadBalancer** path, not the app. Confirm with: (a) nginx controller access log has no 5xx / `upstream` errors, (b) direct `curl --resolve <host>:443:<ingress-ip>` is 100% OK, (c) Cloudflare GraphQL `httpRequestsAdaptiveGroups` filtered on `edgeResponseStatus:504` grouped by `coloCode` (failures often cluster on one colo, e.g. `AMS`).
- Root cause seen here: **single-replica `ingress-nginx-controller` on one node** with `externalTrafficPolicy=Local`. Fix: runner replicas ≥3 spread across nodes + longer Azure LB idle timeout:
  `kubectl -n ingress-nginx patch deploy ingress-nginx-controller --type merge -p '{"spec":{"replicas":3,"template":{"spec":{"topologySpreadConstraints":[{"maxSkew":1,"topologyKey":"kubernetes.io/hostname","whenUnsatisfiable":"ScheduleAnyway","labelSelector":{"matchLabels":{"app.kubernetes.io/name":"ingress-nginx","app.kubernetes.io/component":"controller","app.kubernetes.io/instance":"ingress-nginx"}}}]}}}}'`
  `kubectl -n ingress-nginx annotate svc ingress-nginx-controller --overwrite service.beta.kubernetes.io/azure-load-balancer-tcp-idle-timeout=30`
- **Do NOT put a Cloudflare Page Rule with `cache_everything` + long `edge_cache_ttl` on the site root.** It freezes SSR HTML between deploys; after a manual `kubectl set image` (which skips the script's `cf_purge`) Cloudflare serves stale HTML referencing deleted `/_next/static/chunks/*` → `Failed to find Server Action` + `/login` request storms → timeouts. Always purge the zone after a frontend deploy.

### Secrets
- `scripts/deploy-azure.sh secrets` syncs `.env.deploy` → Key Vault (keys lowercased/dashed, e.g. `DATABASE_URL` → `database-url`). The Helm `ExternalSecret` pulls these via a `ClusterSecretStore` (`nextroof-azure-kv`).
- TLS: `cert-manager` `ClusterIssuer` `letsencrypt-staging` needs DNS for `api.staging.nextroof.co.uk` / `staging.nextroof.co.uk` pointed at the ingress public IP (HTTP01 challenge) or the cert stays `Pending`.
