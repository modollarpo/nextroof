#!/usr/bin/env bash
# =============================================================================
# nextroof — Complete Azure Deployment Script  v2.0
# =============================================================================
# COMMANDS: bootstrap | secrets | build | extensions | migrate | pricepaid | verify-pricepaid |
# BUILD:    Uses "az acr build" (Azure Container Registry Tasks)
#           No local Docker / Docker Desktop required.
#           Source code is uploaded to ACR which builds in Azure cloud.
#           mobile | rollback | status | logs | ssl | smoke | destroy | full
# OPTIONS:  --env staging|production  --tag <sha>  --service backend|all
#           --platform ios|android|all  --yes  --dry-run  --confirm-destroy
# =============================================================================
set -euo pipefail; IFS=$'\n\t'; export PATH="$PATH:/mnt/c/Users/USER/AppData/Local/Temp/opencode:/mnt/c/Users/USER/AppData/Local/Temp/helmbin/windows-amd64"; HELM="/mnt/c/Users/USER/AppData/Local/Temp/opencode/helm.exe"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
BLUE='\033[0;34m'; CYAN='\033[0;36m'; BOLD='\033[1m'; DIM='\033[2m'; RESET='\033[0m'

log()     { echo -e "${BLUE}[$(date '+%H:%M:%S')]${RESET} $*"; }
success() { echo -e "${GREEN}  ✓ $*${RESET}"; }
warn()    { echo -e "${YELLOW}  ⚠ $*${RESET}"; }
error()   { echo -e "${RED}  ✗ $*${RESET}"; exit 1; }
step()    { echo -e "\n${BOLD}${CYAN}▸ $*${RESET}"; }
divider() { echo -e "${DIM}────────────────────────────────────────────────────────${RESET}"; }
header()  {
  echo ""
  echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════════════════════╗${RESET}"
  printf  "${BOLD}${CYAN}║  %-56s  ║${RESET}\n" "$*"
  echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════════════════════╝${RESET}"
  echo ""
}

# Parse args
COMMAND="${1:-help}"; shift || true
ENV="staging"; TAG="$(git rev-parse --short HEAD 2>/dev/null || echo 'latest')"
SERVICE="all"; YES=false; DRY_RUN=false; CONFIRM_DESTROY=false; MOBILE_PLATFORM="all"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --env)             ENV="$2";              shift 2 ;;
    --tag)             TAG="$2";              shift 2 ;;
    --service)         SERVICE="$2";          shift 2 ;;
    --platform)        MOBILE_PLATFORM="$2";  shift 2 ;;
    --yes)             YES=true;              shift   ;;
    --dry-run)         DRY_RUN=true;          shift   ;;
    --confirm-destroy) CONFIRM_DESTROY=true;  shift   ;;
    *)                 warn "Unknown option: $1"; shift ;;
  esac
done

# Directories
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
MOBILE_DIR="$ROOT_DIR/mobile"
TERRAFORM_DIR="$ROOT_DIR/infra/terraform/azure"
HELM_DIR="$ROOT_DIR/infra/helm"

# Load .env.deploy
[[ -f "$ROOT_DIR/.env.deploy" ]] && {
  set -o allexport; source "$ROOT_DIR/.env.deploy"; set +o allexport
  log "Loaded .env.deploy"
}

# Derived constants
PREFIX="nextroof"
SUFFIX="s1"
RESOURCE_GROUP="${PREFIX}-${ENV}-rg"
ACR_NAME="${PREFIX}${ENV}${SUFFIX}acr"
AKS_CLUSTER="${PREFIX}-${ENV}-${SUFFIX}-aks"
KEYVAULT_NAME="${PREFIX}-${ENV}-${SUFFIX}-kv2"
NAMESPACE="nextroof-${ENV}"
HELM_RELEASE="nextroof-${ENV}"
STATIC_WEB_APP="${PREFIX}-${ENV}-${SUFFIX}-swa"
STORAGE_ACCOUNT="${PREFIX}${ENV}${SUFFIX}artefacts"
STORAGE_CONTAINER="mobile-builds"
TF_STATE_RG="nextroof-tfstate-rg"
TF_STATE_SA="nextroofsatfstate"

if [[ "$ENV" == "production" ]]; then
  API_DOMAIN="api.nextroof.co.uk"; WEB_DOMAIN="nextroof.co.uk"
else
  API_DOMAIN="api.${ENV}.nextroof.co.uk"; WEB_DOMAIN="${ENV}.nextroof.co.uk"
fi

API_GATEWAY_IMAGE="${ACR_NAME}.azurecr.io/nextroof-api-gateway:${TAG}"
KIKI_SERVICE_IMAGE="${ACR_NAME}.azurecr.io/nextroof-kiki-service:${TAG}"
BLOCKCHAIN_SERVICE_IMAGE="${ACR_NAME}.azurecr.io/nextroof-blockchain-service:${TAG}"
PAYMENTS_SERVICE_IMAGE="${ACR_NAME}.azurecr.io/nextroof-payments-service:${TAG}"
FRONTEND_IMAGE="${ACR_NAME}.azurecr.io/nextroof-frontend:${TAG}"

# Helpers
run() {
  if [[ "$DRY_RUN" == "true" ]]; then echo -e "${DIM}[dry-run] $*${RESET}"; return; fi
  eval "$*"
}
# Convert an MSYS/Git-Bash path (/mnt/c/...) to a Windows-native path (C:/...)
# so that Windows-native binaries (helm.exe) can resolve local chart dirs.
winpath() {
  local p="$1"
  if [[ "$p" == /mnt/* ]]; then
    local drive rest
    drive="$(echo "${p#/mnt/}" | cut -d/ -f1)"
    rest="${p#/mnt/$drive}"
    echo "${drive^^}:$rest"
  else
    echo "$p"
  fi
}
confirm() {
  [[ "$YES" == "true" ]] && return 0
  echo -en "${YELLOW}${1:-Continue?} [y/N] ${RESET}"; read -r -n1 a; echo ""
  [[ "${a,,}" == "y" ]] || { log "Aborted."; exit 0; }
}
need() { command -v "$1" &>/dev/null || error "Required tool missing: $1"; }
need_vars() { for v in "$@"; do [[ -z "${!v:-}" ]] && error "Required env var not set: $v"; done; }

az_auth() {
  az account show &>/dev/null && { run "az account set --subscription '${AZURE_SUBSCRIPTION_ID:-}'"; return; }
  step "Authenticating with Azure..."
  if [[ -n "${AZURE_CLIENT_SECRET:-}" ]]; then
    run "az login --service-principal -u '${AZURE_CLIENT_ID}' -p '${AZURE_CLIENT_SECRET}' --tenant '${AZURE_TENANT_ID}' --output none"
  else
    run "az login --output none"
  fi
  run "az account set --subscription '${AZURE_SUBSCRIPTION_ID}'"
  success "Azure authenticated"
}

get_creds() {
  step "Fetching AKS credentials..."
  run "az aks get-credentials --resource-group '$RESOURCE_GROUP' --name '$AKS_CLUSTER' --overwrite-existing --output none"
  success "kubectl context: $AKS_CLUSTER"
}

# ─────────────────────────────────────────────────────────────
# CLOUDFLARE — Purge CDN cache (Next.js HTML is CDN-cached ~1yr)
# ─────────────────────────────────────────────────────────────
# Credentials from .env.deploy:
#   CLOUDFLARE_EMAIL            account email (X-Auth-Email)
#   CLOUDFLARE_API_KEY          Global API key (cfk_...) or API token
#   CLOUDFLARE_ZONE_ID_PRODUCTION / CLOUDFLARE_ZONE_ID_STAGING
cf_purge() {
  command -v curl &>/dev/null || { warn "curl not found — skipping Cloudflare purge"; return 0; }
  command -v jq  &>/dev/null || { warn "jq not found — skipping Cloudflare purge"; return 0; }
  local zone_id
  if [[ "$ENV" == "production" ]]; then
    zone_id="${CLOUDFLARE_ZONE_ID_PRODUCTION:-}"
  else
    zone_id="${CLOUDFLARE_ZONE_ID_STAGING:-}"
  fi
  if [[ -z "${CLOUDFLARE_EMAIL:-}" || -z "${CLOUDFLARE_API_KEY:-}" || "${CLOUDFLARE_EMAIL}" == "CHANGE_ME" || "${CLOUDFLARE_API_KEY}" == "CHANGE_ME" ]]; then
    warn "Cloudflare credentials missing or set to CHANGE_ME. Skipping cache purge."
    return 0
  fi
  if [[ -z "$zone_id" || "$zone_id" == "CHANGE_ME" ]]; then
    warn "Cloudflare zone ID missing or set to CHANGE_ME for $ENV. Skipping cache purge."
    return 0
  fi
  step "Purging Cloudflare cache for $WEB_DOMAIN (zone $zone_id)..."
  local body
  body=$(curl -sS -X POST "https://api.cloudflare.com/client/v4/zones/${zone_id}/purge_cache" \
    -H "X-Auth-Email: ${CLOUDFLARE_EMAIL}" \
    -H "X-Auth-Key: ${CLOUDFLARE_API_KEY}" \
    -H "Content-Type: application/json" \
    --data '{"purge_everything":true}' 2>/dev/null) || true
  if echo "$body" | jq -e '.success == true' &>/dev/null; then
    success "Cloudflare cache purged: https://$WEB_DOMAIN"
  else
    warn "Cloudflare cache purge failed: $(echo "$body" | jq -r '.errors[0].message // "unknown error"' 2>/dev/null || echo "$body")"
  fi
}

cmd_cache() {
  header "nextroof Cloudflare Cache Purge ($ENV)"
  cf_purge
  success "Cache command complete"
}

# ─────────────────────────────────────────────────────────────
# BOOTSTRAP — Terraform + SWA + mobile artefact storage
# ─────────────────────────────────────────────────────────────
cmd_bootstrap() {
  header "nextroof Bootstrap ($ENV)"
  for t in az terraform kubectl jq; do need "$t"; done
  need_vars AZURE_SUBSCRIPTION_ID AZURE_TENANT_ID AZURE_CLIENT_ID
  az_auth

  step "Terraform state backend..."
  az group create --name "$TF_STATE_RG" --location uksouth --output none 2>/dev/null || true
  az storage account show --name "$TF_STATE_SA" --resource-group "$TF_STATE_RG" --output none 2>/dev/null || {
    run "az storage account create --name '$TF_STATE_SA' --resource-group '$TF_STATE_RG' --sku Standard_LRS --kind StorageV2 --min-tls-version TLS1_2 --allow-blob-public-access false --output none"
    run "az storage container create --name tfstate --account-name '$TF_STATE_SA' --output none"
    success "Terraform state storage created"
  }

  step "Terraform init + plan + apply..."
  cd "$TERRAFORM_DIR"
  run "terraform init -reconfigure \
    -backend-config='resource_group_name=$TF_STATE_RG' \
    -backend-config='storage_account_name=$TF_STATE_SA' \
    -backend-config='container_name=tfstate' \
    -backend-config='key=nextroof/${ENV}.tfstate'"
  run "terraform workspace select '$ENV' 2>/dev/null || terraform workspace new '$ENV'"
  run "terraform plan -compact-warnings -var='environment=$ENV' -var='subscription_id=${AZURE_SUBSCRIPTION_ID:-}' -var='tenant_id=${AZURE_TENANT_ID:-}' -out=tfplan"
  confirm "Apply Terraform plan?"
  run "terraform apply -auto-approve tfplan"
  success "Terraform applied"

  step "Mobile build artefact storage..."
  az storage account show --name "$STORAGE_ACCOUNT" --resource-group "$RESOURCE_GROUP" --output none 2>/dev/null || {
    run "az storage account create --name '$STORAGE_ACCOUNT' --resource-group '$RESOURCE_GROUP' --sku Standard_LRS --kind StorageV2 --allow-blob-public-access false --min-tls-version TLS1_2 --output none"
    run "az storage container create --name '$STORAGE_CONTAINER' --account-name '$STORAGE_ACCOUNT' --output none"
    success "Mobile artefact storage created"
  }

  cd "$ROOT_DIR"
  success "Bootstrap complete → next: ./scripts/deploy-azure.sh secrets --env $ENV"
}

# ─────────────────────────────────────────────────────────────
# SECRETS — .env.deploy → Azure Key Vault
# ─────────────────────────────────────────────────────────────
cmd_secrets() {
  header "nextroof Secrets Sync ($ENV)"
  az_auth
  [[ -f "$ROOT_DIR/.env.deploy" ]] || error ".env.deploy not found. Copy .env.deploy.template and fill in values."
  local synced=0 skipped=0
  step "Syncing to Key Vault: $KEYVAULT_NAME..."
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" || "$line" =~ ^[[:space:]]*# ]] && continue
    [[ "$line" =~ ^([A-Z_][A-Z0-9_]*)=(.*)$ ]] || continue
    local k="${BASH_REMATCH[1]}" v="${BASH_REMATCH[2]}"
    v="${v#\"}"; v="${v%\"}"; v="${v#\'}"; v="${v%\'}"
    [[ -z "$v" || "$v" == *"your-"* || "$v" == *"CHANGE_ME"* ]] && { skipped=$((skipped+1)); continue; }
    local sn="${k,,}"; sn="${sn//_/-}"
    run "az keyvault secret set --vault-name '$KEYVAULT_NAME' --name '$sn' --value '$v' --output none 2>/dev/null" && synced=$((synced+1)) || true
  done < "$ROOT_DIR/.env.deploy"
  success "Synced $synced secrets | Skipped $skipped (empty/placeholder)"
}

# ─────────────────────────────────────────────────────────────
# BUILD — Docker images → ACR
# ─────────────────────────────────────────────────────────────
build_svc() {
  local svc="$1" img="$2" dir="$3"; shift 3
  local extra=()
  for a in "$@"; do extra+=( --build-arg "$a" ); done
  step "Building $svc via ACR Tasks (no local Docker required)..."

  # az acr build uploads source to ACR and builds in Azure cloud
  # --no-logs streams build output; remove for silent mode
  cd "$dir"
  local cmd="az acr build \
    --registry '$ACR_NAME' \
    --image 'nextroof-${svc}:${TAG}' \
    --image 'nextroof-${svc}:latest' \
    --file Dockerfile \
    --no-logs \
    --build-arg NODE_ENV=production \
    --build-arg GIT_COMMIT='$TAG' \
    --build-arg BUILD_DATE='$(date -u +%Y-%m-%dT%H:%M:%SZ)'"
  
  for a in "$@"; do cmd="$cmd --build-arg '$a'"; done
  cmd="$cmd --platform linux/amd64 ."

  run "$cmd"
  cd - > /dev/null

  success "$svc built and pushed: ${ACR_NAME}.azurecr.io/nextroof-${svc}:${TAG}"
}

cmd_build() {
  # ── ACR Build (no local Docker required) ─────────────────────────────────
  # Uses Azure Container Registry Tasks: source code is uploaded directly to ACR
  # which builds the image in Azure. No Docker Desktop or local daemon needed.
  header "nextroof ACR Build & Push ($ENV, $TAG)"
  az_auth

  [[ "$SERVICE" == "api-gateway" || "$SERVICE" == "backend" || "$SERVICE" == "all" ]] && build_svc api-gateway "${ACR_NAME}.azurecr.io/nextroof-api-gateway:${TAG}" "$BACKEND_DIR" "APP_NAME=api-gateway"
  [[ "$SERVICE" == "kiki-service" || "$SERVICE" == "backend" || "$SERVICE" == "all" ]] && build_svc kiki-service "${ACR_NAME}.azurecr.io/nextroof-kiki-service:${TAG}" "$BACKEND_DIR" "APP_NAME=kiki-service"
  [[ "$SERVICE" == "blockchain-service" || "$SERVICE" == "backend" || "$SERVICE" == "all" ]] && build_svc blockchain-service "${ACR_NAME}.azurecr.io/nextroof-blockchain-service:${TAG}" "$BACKEND_DIR" "APP_NAME=blockchain-service"
  [[ "$SERVICE" == "payments-service" || "$SERVICE" == "backend" || "$SERVICE" == "all" ]] && build_svc payments-service "${ACR_NAME}.azurecr.io/nextroof-payments-service:${TAG}" "$BACKEND_DIR" "APP_NAME=payments-service"
  
  [[ "$SERVICE" == "frontend" || "$SERVICE" == "all" ]] && build_svc frontend "$FRONTEND_IMAGE" "$FRONTEND_DIR" \
    "NEXT_PUBLIC_API_URL=https://${API_DOMAIN}/api/v1" \
    "NEXT_PUBLIC_ENVIRONMENT=${ENV}" \
    "NEXT_PUBLIC_APP_URL=https://${WEB_DOMAIN}"
}

# ─────────────────────────────────────────────────────────────
# EXTENSIONS — Install PostgreSQL extensions (uuid-ossp, pgcrypto, etc.)
# ─────────────────────────────────────────────────────────────
cmd_extensions() {
  header "nextroof PostgreSQL Extensions ($ENV)"
  az_auth; get_creds
  run "kubectl get namespace '$NAMESPACE' &>/dev/null || kubectl create namespace '$NAMESPACE'"

  local JOB="nextroof-extensions-${TAG//[^a-z0-9]/-}"
  step "Creating extension install job: $JOB..."
  kubectl apply -f - << YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NAMESPACE}
spec:
  ttlSecondsAfterFinished: 3600
  backoffLimit: 3
  template:
    spec:
      restartPolicy: OnFailure
      serviceAccountName: nextroof-backend-sa
      containers:
      - name: extensions
        image: ${API_GATEWAY_IMAGE}
        command: ["node","dist/apps/api-gateway/scripts/run-migrations.js"]
        envFrom:
        - secretRef:
            name: nextroof-backend-secrets
        resources:
          requests: {cpu: 250m, memory: 512Mi}
          limits: {cpu: 500m, memory: 1Gi}
        securityContext:
          allowPrivilegeEscalation: false
          runAsNonRoot: true
          runAsUser: 1001
YAML
  run "kubectl wait job/'$JOB' --for=condition=complete --timeout=300s -n '$NAMESPACE'"
  run "kubectl logs job/'$JOB' -n '$NAMESPACE' --tail=100"
  success "Extensions installed"
}

# ─────────────────────────────────────────────────────────────
# MIGRATE — Run DB migrations in AKS job
# ─────────────────────────────────────────────────────────────
cmd_migrate() {
  header "nextroof DB Migration ($ENV)"
  az_auth; get_creds
  run "kubectl get namespace '$NAMESPACE' &>/dev/null || kubectl create namespace '$NAMESPACE'"
  local JOB="nextroof-migrate-${TAG//[^a-z0-9]/-}"
  step "Creating migration job: $JOB..."
  kubectl apply -f - << YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NAMESPACE}
spec:
  ttlSecondsAfterFinished: 3600
  backoffLimit: 3
  template:
    spec:
      restartPolicy: OnFailure
      serviceAccountName: nextroof-backend-sa
      containers:
      - name: migrate
        image: ${API_GATEWAY_IMAGE}
        command: ["node","dist/apps/api-gateway/scripts/run-migrations.js"]
        envFrom:
        - secretRef:
            name: nextroof-backend-secrets
        resources:
          requests: {cpu: 250m, memory: 512Mi}
          limits: {cpu: 500m, memory: 1Gi}
        securityContext:
          allowPrivilegeEscalation: false
          runAsNonRoot: true
          runAsUser: 1001
YAML
  run "kubectl wait job/'$JOB' --for=condition=complete --timeout=300s -n '$NAMESPACE'"
  run "kubectl logs job/'$JOB' -n '$NAMESPACE' --tail=100"
  success "Migration complete"
}

# ─────────────────────────────────────────────────────────────
# PRICE PAID — Full HM Land Registry backfill (pp-complete.csv, ~25M rows)
# One-time operation. Runs as an AKS Job with the api-gateway image.
# Overrides via env: PPD_LIMIT (smoke-test row cap), PPD_SOURCE (custom URL)
# ─────────────────────────────────────────────────────────────
cmd_pricepaid() {
  header "nextroof Price Paid Backfill ($ENV, $TAG)"
  az_auth; get_creds
  run "kubectl get namespace '$NAMESPACE' &>/dev/null || kubectl create namespace '$NAMESPACE'"
  local JOB="nextroof-pricepaid-${TAG//[^a-z0-9]/-}"
  step "Creating Price Paid backfill job: $JOB..."
  kubectl apply -f - << YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NAMESPACE}
spec:
  ttlSecondsAfterFinished: 86400
  backoffLimit: 2
  template:
    spec:
      restartPolicy: OnFailure
      serviceAccountName: nextroof-backend-sa
      containers:
      - name: pricepaid
        image: ${API_GATEWAY_IMAGE}
        command: ["sh","-c","node --max-old-space-size=1536 scripts/load-price-paid-complete.js${PPD_LIMIT:+ --limit $PPD_LIMIT}${PPD_SOURCE:+ --source $PPD_SOURCE}"]
        envFrom:
        - secretRef:
            name: nextroof-backend-secrets
        resources:
          requests: {cpu: 500m, memory: 1Gi}
          limits: {cpu: 1, memory: 2Gi}
        securityContext:
          allowPrivilegeEscalation: false
          runAsNonRoot: true
          runAsUser: 1001
YAML
  log "Waiting for job (may take up to 1 hour — monitoring in background)..."
  kubectl wait job/"$JOB" --for=condition=complete --timeout=3600s -n "$NAMESPACE" 2>&1 || true
  local STATUS=$(kubectl get job "$JOB" -n "$NAMESPACE" -o jsonpath='{.status.conditions[0].type}' 2>/dev/null)
  run "kubectl logs job/'$JOB' -n '$NAMESPACE' --tail=200"
  if [[ "$STATUS" == "Complete" ]]; then
    success "Price Paid backfill complete"
  else
    error "Price Paid backfill finished with status: $STATUS"
  fi
}

# ─────────────────────────────────────────────────────────────
# VERIFY PRICE PAID — quick row-count + sample sanity check
# ─────────────────────────────────────────────────────────────
cmd_verify_pricepaid() {
  header "nextroof Price Paid Verification ($ENV, $TAG)"
  az_auth; get_creds
  run "kubectl get namespace '$NAMESPACE' &>/dev/null || kubectl create namespace '$NAMESPACE'"
  local JOB="nextroof-verify-pricepaid-${TAG//[^a-z0-9]/-}"
  step "Creating Price Paid verification job: $JOB..."
  kubectl apply -f - << YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NAMESPACE}
spec:
  ttlSecondsAfterFinished: 3600
  backoffLimit: 2
  template:
    spec:
      restartPolicy: OnFailure
      serviceAccountName: nextroof-backend-sa
      containers:
      - name: verify
        image: ${API_GATEWAY_IMAGE}
        command: ["node","scripts/verify-price-paid.js"]
        envFrom:
        - secretRef:
            name: nextroof-backend-secrets
        resources:
          requests: {cpu: 100m, memory: 128Mi}
          limits: {cpu: 250m, memory: 256Mi}
        securityContext:
          allowPrivilegeEscalation: false
          runAsNonRoot: true
          runAsUser: 1001
YAML
  run "kubectl wait job/'$JOB' --for=condition=complete --timeout=300s -n '$NAMESPACE'"
  run "kubectl logs job/'$JOB' -n '$NAMESPACE' --tail=50"
  success "Price Paid verification complete"
}

# ─────────────────────────────────────────────────────────────
# HPI — HM Land Registry UK House Price Index backfill
# Creates/populates the `hpi` table from HMLR UKHPI CSVs.
# ─────────────────────────────────────────────────────────────
cmd_hpi() {
  header "nextroof HPI Backfill ($ENV, $TAG)"
  az_auth; get_creds
  run "kubectl get namespace '$NAMESPACE' &>/dev/null || kubectl create namespace '$NAMESPACE'"
  local JOB="nextroof-hpi-${TAG//[^a-z0-9]/-}"
  step "Creating HPI backfill job: $JOB..."
  kubectl apply -f - << YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NAMESPACE}
spec:
  ttlSecondsAfterFinished: 86400
  backoffLimit: 2
  template:
    spec:
      restartPolicy: OnFailure
      serviceAccountName: nextroof-backend-sa
      containers:
      - name: hpi
        image: ${API_GATEWAY_IMAGE}
        command: ["sh","-c","node --max-old-space-size=1536 scripts/load-hpi.js"]
        envFrom:
        - secretRef:
            name: nextroof-backend-secrets
        resources:
          requests: {cpu: 500m, memory: 1Gi}
          limits: {cpu: 1, memory: 2Gi}
        securityContext:
          allowPrivilegeEscalation: false
          runAsNonRoot: true
          runAsUser: 1001
YAML
  log "Waiting for HPI job (may take ~20-30 min — monitoring in background)..."
  kubectl wait job/"$JOB" --for=condition=complete --timeout=3600s -n "$NAMESPACE" 2>&1 || true
  local STATUS=$(kubectl get job "$JOB" -n "$NAMESPACE" -o jsonpath='{.status.conditions[0].type}' 2>/dev/null)
  run "kubectl logs job/'$JOB' -n '$NAMESPACE' --tail=200"
  if [[ "$STATUS" == "Complete" ]]; then
    success "HPI backfill complete"
  else
    error "HPI backfill finished with status: $STATUS"
  fi
}

# ─────────────────────────────────────────────────────────────
# CC0D — Commercial & Corporate Ownership Data backfill
# Resolves + downloads the latest CCOD FULL zip via the ULPD API.
# ─────────────────────────────────────────────────────────────
cmd_ccod() {
  header "nextroof CCOD Backfill ($ENV, $TAG)"
  az_auth; get_creds
  run "kubectl get namespace '$NAMESPACE' &>/dev/null || kubectl create namespace '$NAMESPACE'"
  local JOB="nextroof-ccod-${TAG//[^a-z0-9]/-}"
  step "Creating CCOD backfill job: $JOB..."
  kubectl apply -f - << YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NAMESPACE}
spec:
  ttlSecondsAfterFinished: 86400
  backoffLimit: 2
  template:
    spec:
      restartPolicy: OnFailure
      serviceAccountName: nextroof-backend-sa
      containers:
      - name: ccod
        image: ${API_GATEWAY_IMAGE}
        command: ["sh","-c","node --max-old-space-size=1536 scripts/load-ccod.js"]
        envFrom:
        - secretRef:
            name: nextroof-backend-secrets
        resources:
          requests: {cpu: 500m, memory: 1Gi}
          limits: {cpu: 1, memory: 2Gi}
        securityContext:
          allowPrivilegeEscalation: false
          runAsNonRoot: true
          runAsUser: 1001
YAML
  log "Waiting for CCOD job (may take ~30-45 min — monitoring in background)..."
  kubectl wait job/"$JOB" --for=condition=complete --timeout=3600s -n "$NAMESPACE" 2>&1 || true
  local STATUS=$(kubectl get job "$JOB" -n "$NAMESPACE" -o jsonpath='{.status.conditions[0].type}' 2>/dev/null)
  run "kubectl logs job/'$JOB' -n '$NAMESPACE' --tail=200"
  if [[ "$STATUS" == "Complete" ]]; then
    success "CCOD backfill complete"
  else
    error "CCOD backfill finished with status: $STATUS"
  fi
}

# ─────────────────────────────────────────────────────────────
# LEASES — Registered Leases full backfill
# Resolves + downloads the latest LEASES_FULL zip via the ULPD API.
# ─────────────────────────────────────────────────────────────
cmd_leases() {
  header "nextroof Registered Leases Backfill ($ENV, $TAG)"
  az_auth; get_creds
  run "kubectl get namespace '$NAMESPACE' &>/dev/null || kubectl create namespace '$NAMESPACE'"
  local JOB="nextroof-leases-${TAG//[^a-z0-9]/-}"
  step "Creating Registered Leases backfill job: $JOB..."
  kubectl apply -f - << YAML
apiVersion: batch/v1
kind: Job
metadata:
  name: ${JOB}
  namespace: ${NAMESPACE}
spec:
  ttlSecondsAfterFinished: 86400
  backoffLimit: 2
  template:
    spec:
      restartPolicy: OnFailure
      serviceAccountName: nextroof-backend-sa
      containers:
      - name: leases
        image: ${API_GATEWAY_IMAGE}
        command: ["sh","-c","node --max-old-space-size=1536 scripts/load-leases-full.js"]
        envFrom:
        - secretRef:
            name: nextroof-backend-secrets
        resources:
          requests: {cpu: 500m, memory: 1Gi}
          limits: {cpu: 1, memory: 2Gi}
        securityContext:
          allowPrivilegeEscalation: false
          runAsNonRoot: true
          runAsUser: 1001
YAML
  log "Waiting for Registered Leases job (may take ~30-45 min — monitoring in background)..."
  kubectl wait job/"$JOB" --for=condition=complete --timeout=3600s -n "$NAMESPACE" 2>&1 || true
  local STATUS=$(kubectl get job "$JOB" -n "$NAMESPACE" -o jsonpath='{.status.conditions[0].type}' 2>/dev/null)
  run "kubectl logs job/'$JOB' -n '$NAMESPACE' --tail=200"
  if [[ "$STATUS" == "Complete" ]]; then
    success "Registered Leases backfill complete"
  else
    error "Registered Leases backfill finished with status: $STATUS"
  fi
}

# ─────────────────────────────────────────────────────────────
# SCHEDULE — Install/update the periodic market-data CronJobs
# (UKHPI monthly; CCOD + Registered Leases quarterly). Each runs
# the idempotent loader from the api-gateway image inside the
# same namespace/secret conventions as the one-shot backfills.
# ─────────────────────────────────────────────────────────────
cmd_schedule() {
  header "nextroof Data CronJobs ($ENV, $TAG)"
  az_auth; get_creds
  run "kubectl get namespace '$NAMESPACE' &>/dev/null || kubectl create namespace '$NAMESPACE'"
  export NAMESPACE API_GATEWAY_IMAGE
  step "Applying data-loader CronJobs from infra/k8s/azure/cronjobs.yaml..."
  envsubst < "$ROOT_DIR/infra/k8s/azure/cronjobs.yaml" | run "kubectl apply -f -"
  run "kubectl get cronjobs -n '$NAMESPACE' -o wide"
  success "Scheduled loads installed (HPI monthly, CCOD + Leases quarterly)"
  log "Run manually any time with, e.g.: kubectl -n '$NAMESPACE' create job --from=cronjob/nextroof-hpi-load nextroof-hpi-load-manual"
}

# ─────────────────────────────────────────────────────────────
# DEPLOY — Helm deploy backend to AKS
# ─────────────────────────────────────────────────────────────
cmd_deploy() {
  header "nextroof AKS Deploy ($ENV, $TAG)"
  az_auth; get_creds

  step "Ensuring cert-manager..."
  run "$HELM repo add jetstack https://charts.jetstack.io 2>/dev/null || true"
  run "$HELM repo update 2>/dev/null || true"
  $HELM status cert-manager -n cert-manager &>/dev/null || \
    run "$HELM upgrade --install cert-manager jetstack/cert-manager \
      --namespace cert-manager --create-namespace \
      --version v1.14.4 --set installCRDs=true --wait --timeout 5m"

  step "Ensuring ingress-nginx..."
  run "$HELM repo add ingress-nginx https://kubernetes.github.io/ingress-nginx 2>/dev/null || true"
  run "$HELM repo update 2>/dev/null || true"
  # Hardened for production: >=3 controller replicas + longer Azure LB TCP idle timeout
  # (a single-replica ingress on one node caused intermittent origin=0 Cloudflare 504s).
  # Pod anti-affinity / topology-spread are applied via kubectl; the chart has no flag for them.
  $HELM status ingress-nginx -n ingress-nginx &>/dev/null || \
    run "$HELM upgrade --install ingress-nginx ingress-nginx/ingress-nginx \
      --namespace ingress-nginx --create-namespace \
      --set controller.service.externalTrafficPolicy=Local \
      --set controller.replicaCount=3 \
      --set controller.service.annotations.service\\.beta\\.kubernetes\\.io/azure-load-balancer-tcp-idle-timeout=30 \
      --wait --timeout 5m"

  step "Ensuring External Secrets Operator..."
  run "$HELM repo add external-secrets https://charts.external-secrets.io 2>/dev/null || true"
  $HELM status external-secrets -n external-secrets &>/dev/null || \
    run "$HELM upgrade --install external-secrets external-secrets/external-secrets \
      --namespace external-secrets --create-namespace --wait --timeout 5m"

  # Resolve Azure identities + Key Vault URI for Workload Identity / External Secrets
  local KV_URI WI_CLIENT ESO_CLIENT
  KV_URI=$(az keyvault show --name "$KEYVAULT_NAME" --resource-group "$RESOURCE_GROUP" \
    --query properties.vaultUri -o tsv 2>/dev/null | tr -d '[:space:]' || true)
  WI_CLIENT=$(az identity show --name "nextroof-${ENV}-${SUFFIX}-aks-identity" --resource-group "$RESOURCE_GROUP" \
    --query clientId -o tsv 2>/dev/null || true)
  ESO_CLIENT=$(az identity show --name "nextroof-${ENV}-${SUFFIX}-eso-identity" --resource-group "$RESOURCE_GROUP" \
    --query clientId -o tsv 2>/dev/null || true)

  step "Applying AKS Workload Identity + Azure Key Vault SecretStore..."
  run "kubectl create namespace 'external-secrets' 2>/dev/null || true"
  run "kubectl create namespace '$NAMESPACE' 2>/dev/null || true"
  export NAMESPACE AZURE_TENANT_ID AZURE_KEY_VAULT_URI="$KV_URI" \
         AZURE_WORKLOAD_IDENTITY_CLIENT_ID="$WI_CLIENT" AZURE_ESO_CLIENT_ID="$ESO_CLIENT"
  envsubst < "$ROOT_DIR/infra/k8s/azure/workload-identity.yaml" | run "kubectl apply -f -"
  envsubst < "$ROOT_DIR/infra/k8s/azure/external-secrets.yaml" | run "kubectl apply -f -"

  local VALS="$HELM_DIR/values-azure.yaml"
  [[ -f "$HELM_DIR/values-${ENV}.yaml" ]] && VALS="$HELM_DIR/values-${ENV}.yaml"

  step "Helm upgrade: $HELM_RELEASE..."
  local HELM_CHART HELM_VALS
  HELM_CHART="$(winpath "$HELM_DIR")"
  HELM_VALS="$(winpath "$VALS")"
  run "$HELM upgrade --install '$HELM_RELEASE' '$HELM_CHART' \
    --namespace '$NAMESPACE' \
    --values '$HELM_VALS' \
    --set global.environment='$ENV' \
    --set global.imageTag='$TAG' \
    --set global.acrLoginServer='${ACR_NAME}.azurecr.io' \
    --set global.tenantId='${AZURE_TENANT_ID:-}' \
    --set serviceAccount.workloadIdentityClientId='${WI_CLIENT:-}' \
    --set api-gateway.image.tag='$TAG' \
    --set kiki-service.image.tag='$TAG' \
    --set blockchain-service.image.tag='$TAG' \
    --set payments-service.image.tag='$TAG' \
    --set frontend.image.tag='$TAG' \
    --set ingress.apiHost='$API_DOMAIN' \
    --set ingress.appHost='$WEB_DOMAIN' \
    --set keyVault.name='$KEYVAULT_NAME' \
    --atomic --timeout 10m --wait"

  run "kubectl rollout status deployment/nextroof-api-gateway -n '$NAMESPACE' --timeout=5m"
  run "kubectl rollout status deployment/nextroof-kiki-service -n '$NAMESPACE' --timeout=5m"
  run "kubectl rollout status deployment/nextroof-blockchain-service -n '$NAMESPACE' --timeout=5m"
  run "kubectl rollout status deployment/nextroof-payments-service -n '$NAMESPACE' --timeout=5m"
  run "kubectl rollout status deployment/nextroof-frontend -n '$NAMESPACE' --timeout=5m"
  success "Deployed: API https://$API_DOMAIN | Web https://$WEB_DOMAIN"
}

# ─────────────────────────────────────────────────────────────
# FRONTEND — Next.js → AKS container (ACR build, no local Docker)
# ─────────────────────────────────────────────────────────────
cmd_frontend() {
  header "nextroof Frontend Deploy — AKS container ($ENV)"
  az_auth

  # Build the frontend image in ACR (NEXT_PUBLIC_* inlined at build time)
  build_svc frontend "$FRONTEND_IMAGE" "$FRONTEND_DIR" \
    "NEXT_PUBLIC_API_URL=https://${API_DOMAIN}/api/v1" \
    "NEXT_PUBLIC_ENVIRONMENT=${ENV}" \
    "NEXT_PUBLIC_APP_URL=https://${WEB_DOMAIN}"

  get_creds
  step "Rolling frontend deployment..."
  run "kubectl rollout restart deployment/nextroof-frontend -n '$NAMESPACE'"
  run "kubectl rollout status deployment/nextroof-frontend -n '$NAMESPACE' --timeout=5m"
  success "Frontend deployed: https://$WEB_DOMAIN"
  cf_purge
}

# ─────────────────────────────────────────────────────────────
# MOBILE — EAS Build iOS + Android → Azure Blob artefacts
# ─────────────────────────────────────────────────────────────
cmd_mobile() {
  header "nextroof Mobile Build via EAS ($ENV, $MOBILE_PLATFORM)"
  need eas; need jq
  need_vars EXPO_TOKEN
  az_auth

  cd "$MOBILE_DIR"
  export EXPO_TOKEN

  step "EAS authentication check..."
  run "eas whoami" || error "EAS auth failed — check EXPO_TOKEN"

  # Map deploy env to EAS profile
  local PROFILE="preview"; [[ "$ENV" == "production" ]] && PROFILE="production"

  # Write runtime env vars
  cat > .env.production << EOF_ENV
EXPO_PUBLIC_API_URL=https://${API_DOMAIN}/api/v1
EXPO_PUBLIC_WS_URL=https://${API_DOMAIN}
EXPO_PUBLIC_ENVIRONMENT=${ENV}
EXPO_PUBLIC_APP_VERSION=${TAG}
EOF_ENV
  success "Build env vars written"

  trigger() {
    local plat="$1"
    step "Triggering EAS $plat build (profile: $PROFILE)..."
    local out
    out=$(eas build --platform "$plat" --profile "$PROFILE" --non-interactive --json 2>/dev/null || echo '{}')
    echo "$out" | jq -r '.[0].id // .id // ""' 2>/dev/null
  }

  store_artefact() {
    local plat="$1" bid="$2"
    [[ -z "$bid" ]] && { warn "$plat: no build ID captured — check https://expo.dev"; return; }
    step "Waiting for $plat build: $bid..."
    local url; url=$(eas build:view "$bid" --json 2>/dev/null | \
      jq -r '.artifacts.buildUrl // .artifacts.applicationArchiveUrl // ""' 2>/dev/null)
    [[ -z "$url" ]] && { warn "$plat: artefact URL not available yet — build may still be in queue"; return; }

    local ext="ipa"; [[ "$plat" == "android" ]] && ext="aab"
    local name="nextroof-${ENV}-${TAG}-${plat}.${ext}"
    step "Downloading and storing $plat artefact..."
    run "curl -fsSL '$url' -o '/tmp/$name'"
    run "az storage blob upload \
      --account-name '$STORAGE_ACCOUNT' \
      --container-name '$STORAGE_CONTAINER' \
      --name '${ENV}/${name}' \
      --file '/tmp/$name' \
      --overwrite --output none"
    success "$plat artefact → ${STORAGE_ACCOUNT}.blob.core.windows.net/${STORAGE_CONTAINER}/${ENV}/${name}"

    # Auto-submit for production
    if [[ "$ENV" == "production" ]]; then
      step "Submitting $plat to ${plat == 'ios' && echo 'App Store' || echo 'Google Play'}..."
      run "eas submit --platform '$plat' --id '$bid' --non-interactive" || \
        warn "$plat store submission failed — submit manually from https://expo.dev"
    fi
  }

  local IOS_ID="" ANDROID_ID=""
  [[ "$MOBILE_PLATFORM" == "ios"     || "$MOBILE_PLATFORM" == "all" ]] && IOS_ID=$(trigger ios)
  [[ "$MOBILE_PLATFORM" == "android" || "$MOBILE_PLATFORM" == "all" ]] && ANDROID_ID=$(trigger android)
  [[ -n "$IOS_ID"     ]] && store_artefact ios     "$IOS_ID"
  [[ -n "$ANDROID_ID" ]] && store_artefact android "$ANDROID_ID"

  cd "$ROOT_DIR"
  success "Mobile build pipeline queued — track at https://expo.dev"
}

# ─────────────────────────────────────────────────────────────
# ROLLBACK
# ─────────────────────────────────────────────────────────────
cmd_rollback() {
  header "nextroof Rollback ($ENV)"
  az_auth; get_creds
  run "$HELM history '$HELM_RELEASE' -n '$NAMESPACE' --max 5"
  confirm "Roll back to previous release?"
  run "$HELM rollback '$HELM_RELEASE' -n '$NAMESPACE' --wait --timeout 5m"
  success "Rollback complete"
}

# ─────────────────────────────────────────────────────────────
# STATUS
# ─────────────────────────────────────────────────────────────
cmd_status() {
  header "nextroof Status ($ENV)"
  az_auth; get_creds
  step "Helm release...";   $HELM status "$HELM_RELEASE" -n "$NAMESPACE" 2>/dev/null || echo "Not deployed"
  step "Pods...";           kubectl get pods -n "$NAMESPACE" -o wide --sort-by='.metadata.creationTimestamp' || echo "No pods"
  step "Services/Ingress..."; kubectl get svc,ingress -n "$NAMESPACE" 2>/dev/null || echo "No services"
  step "HPAs...";           kubectl get hpa -n "$NAMESPACE" 2>/dev/null || echo "None"
  step "Static Web App..."; az staticwebapp show --name "$STATIC_WEB_APP" --resource-group "$RESOURCE_GROUP" --output table 2>/dev/null || warn "SWA not found"
  step "Recent warnings..."; kubectl get events -n "$NAMESPACE" --sort-by='.lastTimestamp' --field-selector type=Warning 2>/dev/null | tail -15 || true
  divider
  echo -e "\n  ${BOLD}API${RESET}      https://${API_DOMAIN}"
  echo -e "  ${BOLD}Web${RESET}      https://${WEB_DOMAIN}"
  echo -e "  ${BOLD}Swagger${RESET}  https://${API_DOMAIN}/api/docs\n"
}

# ─────────────────────────────────────────────────────────────
# LOGS
# ─────────────────────────────────────────────────────────────
cmd_logs() {
  az_auth; get_creds
  local SVC="${SERVICE:-backend}"
  log "Streaming logs: nextroof-$SVC in $NAMESPACE..."
  kubectl logs -l "app=nextroof-$SVC" -n "$NAMESPACE" --follow --since=1h --max-log-requests=10 --prefix=true
}

# ─────────────────────────────────────────────────────────────
# SSL — cert-manager ClusterIssuer
# ─────────────────────────────────────────────────────────────
cmd_ssl() {
  header "nextroof TLS ($ENV)"
  az_auth; get_creds
  local ACME_SERVER="https://acme-v02.api.letsencrypt.org/directory"
  [[ "$ENV" != "production" ]] && ACME_SERVER="https://acme-staging-v02.api.letsencrypt.org/directory"
  step "Applying ClusterIssuer..."
  kubectl apply -f - << YAML
apiVersion: cert-manager.io/v1
kind: ClusterIssuer
metadata:
  name: letsencrypt-${ENV}
spec:
  acme:
    server: ${ACME_SERVER}
    email: ops@nextroof.co.uk
    privateKeySecretRef:
      name: letsencrypt-${ENV}-key
    solvers:
    - http01:
        ingress:
          class: nginx
YAML
  kubectl get certificate -n "$NAMESPACE" 2>/dev/null | head -20 || echo "No certificates yet"
  success "ClusterIssuer applied"
}

# ─────────────────────────────────────────────────────────────
# SMOKE TESTS
# ─────────────────────────────────────────────────────────────
cmd_smoke() {
  header "nextroof Smoke Tests ($ENV)"
  local API="https://${API_DOMAIN}" WEB="https://${WEB_DOMAIN}"
  local PASS=0 FAIL=0

  chk() {
    local label="$1" url="$2" want="${3:-200}"
    local got; got=$(curl -s -o /dev/null -w "%{http_code}" --max-time 15 "$url" 2>/dev/null)
    if [[ "$got" == "$want" ]]; then success "$label (HTTP $got)"; PASS=$((PASS+1))
    else warn "$label — want $want got $got ($url)"; FAIL=$((FAIL+1)); fi
  }
  chk_json() {
    local label="$1" url="$2" jq="$3"
    local body; body=$(curl -s --max-time 15 "$url" 2>/dev/null)
    if echo "$body" | jq -e "$jq" &>/dev/null; then success "$label (JSON ok)"; PASS=$((PASS+1))
    else warn "$label — JSON check failed: $jq"; FAIL=$((FAIL+1)); fi
  }

  divider
  step "API..."
  chk "API health"      "$API/api/v1/health"  200
  chk_json "API status" "$API/api/v1/health"  '.status == "ok"'
  chk "Swagger UI"      "$API/api/docs"       200

  step "Frontend..."
  chk "Homepage"    "$WEB"               200
  chk "Rent page"   "$WEB/rent"          200
  chk "Login"       "$WEB/login"         200
  chk "Sitemap"     "$WEB/sitemap.xml"   200
  chk "Robots"      "$WEB/robots.txt"    200
  chk "PWA Manifest" "$WEB/manifest.webmanifest" 200

  step "Security headers..."
  local H; H=$(curl -sI --max-time 10 "$WEB" 2>/dev/null)
  for hdr in "x-content-type-options" "strict-transport-security" "x-frame-options"; do
    if echo "$H" | grep -qi "$hdr"; then success "Header: $hdr"; PASS=$((PASS+1))
    else warn "Missing header: $hdr"; FAIL=$((FAIL+1)); fi
  done

  divider
  if [[ $FAIL -eq 0 ]]; then success "All $PASS tests passed"
  else warn "$FAIL/$((PASS+FAIL)) tests failed"; [[ "$ENV" == "production" ]] && exit 1 || true; fi
}

# ─────────────────────────────────────────────────────────────
# DESTROY
# ─────────────────────────────────────────────────────────────
cmd_destroy() {
  header "nextroof DESTROY ($ENV)"
  [[ "$CONFIRM_DESTROY" != "true" ]] && error "Destroy requires --confirm-destroy. This is IRREVERSIBLE."
  echo -e "${RED}${BOLD}Destroying ALL nextroof infrastructure in: $ENV${RESET}"
  echo -e "${RED}Resource group: $RESOURCE_GROUP${RESET}"
  confirm "Are you ABSOLUTELY sure? Type yes to continue."
  az_auth
  $HELM uninstall "$HELM_RELEASE" -n "$NAMESPACE" 2>/dev/null || true
  cd "$TERRAFORM_DIR"
  terraform workspace select "$ENV" 2>/dev/null || true
  run "terraform destroy -auto-approve \
    -var='environment=$ENV' \
    -var='subscription_id=${AZURE_SUBSCRIPTION_ID:-}' \
    -var='tenant_id=${AZURE_TENANT_ID:-}'"
  cd "$ROOT_DIR"
  success "Infrastructure destroyed"
}

# ─────────────────────────────────────────────────────────────
# FULL — Complete first-time deployment pipeline
# ─────────────────────────────────────────────────────────────
cmd_full() {
  header "nextroof Full Deployment ($ENV)"
  local T0; T0=$(date +%s)
  cmd_bootstrap
  cmd_secrets
  cmd_build
  cmd_extensions
  cmd_migrate
  cmd_deploy
  cmd_frontend
  [[ "${SKIP_MOBILE:-false}" != "true" ]] && cmd_mobile || warn "Mobile skipped (SKIP_MOBILE=true)"
  cmd_ssl
  cmd_smoke
  local DUR=$(( $(date +%s) - T0 ))
  divider
  success "Full pipeline complete in ${DUR}s"
  echo -e "\n  ${BOLD}API${RESET}     https://${API_DOMAIN}"
  echo -e "  ${BOLD}Web${RESET}     https://${WEB_DOMAIN}"
  echo -e "  ${BOLD}Swagger${RESET} https://${API_DOMAIN}/api/docs\n"
}

# ─────────────────────────────────────────────────────────────
# HELP
# ─────────────────────────────────────────────────────────────
cmd_help() {
  cat << HELP

${BOLD}nextroof — Azure Deployment Script v2.0${RESET}

${BOLD}USAGE${RESET}
  ./scripts/deploy-azure.sh <command> [options]

${BOLD}COMMANDS${RESET}
  ${CYAN}bootstrap${RESET}    Provision all Azure infrastructure via Terraform
  ${CYAN}secrets${RESET}      Sync .env.deploy → Azure Key Vault
  ${CYAN}build${RESET}        Build & push images via ACR Tasks (no Docker Desktop)
  ${CYAN}extensions${RESET}   Install PostgreSQL extensions (uuid-ossp, pgcrypto, pg_cron)
  ${CYAN}migrate${RESET}      Run database migrations in AKS job
  ${CYAN}pricepaid${RESET}    One-time full HM Land Registry Price Paid backfill (~25M rows, AKS job)
  ${CYAN}verify-pricepaid${RESET} Sanity-check the Price Paid table (row count + sample)
  ${CYAN}hpi${RESET}          HM Land Registry UK House Price Index backfill into the hpi table (AKS job)
  ${CYAN}ccod${RESET}         Commercial & Corporate Ownership Data full backfill via ULPD API (AKS job)
  ${CYAN}leases${RESET}       Registered Leases full backfill via ULPD API (AKS job)
  ${CYAN}schedule${RESET}     Install/update data-loading CronJobs (HPI monthly, CCOD+Leases quarterly)
  ${CYAN}deploy${RESET}       Deploy backend to AKS via Helm
  ${CYAN}frontend${RESET}     Build & deploy Next.js to AKS (container)
  ${CYAN}cache${RESET}        Purge Cloudflare CDN cache (auto-runs after 'frontend')
  ${CYAN}mobile${RESET}       EAS build iOS + Android, store artefacts in Azure Blob
  ${CYAN}rollback${RESET}     Roll back to previous Helm release
  ${CYAN}status${RESET}       Live status of all services
  ${CYAN}logs${RESET}         Stream pod logs
  ${CYAN}ssl${RESET}          Apply cert-manager ClusterIssuer for TLS
  ${CYAN}smoke${RESET}        Smoke tests against deployed environment
  ${CYAN}destroy${RESET}      Destroy all Azure infrastructure (DANGEROUS)
  ${CYAN}full${RESET}         Complete pipeline: bootstrap→secrets→build→extensions→migrate→deploy→frontend→mobile→ssl→smoke

${BOLD}OPTIONS${RESET}
  --env staging|production     Target environment (default: staging)
  --tag <sha|semver>           Image tag (default: current git SHA)
  --service backend|frontend   Service scope for build/deploy (default: all)
  --platform ios|android|all   Mobile platform (default: all)
  --yes                        Skip confirmation prompts
  --dry-run                    Print commands without executing
  --confirm-destroy            Required alongside 'destroy'

${BOLD}AZURE SERVICES DEPLOYED${RESET}
  Backend     → AKS (Kubernetes) via Helm
  Frontend    → AKS container (Nginx ingress, TLS via cert-manager)
  Database    → Azure Database for PostgreSQL Flexible Server
  Cache       → Azure Cache for Redis
  Storage     → Azure Blob Storage (media, documents, mobile artefacts)
  Secrets     → Azure Key Vault
  Registry    → Azure Container Registry (Premium, geo-replicated)
  Ingress     → NGINX Ingress Controller + Azure WAF
  TLS         → cert-manager + Let's Encrypt
  Monitoring  → Azure Log Analytics + Prometheus + Grafana
  Events      → Azure Service Bus (Kafka-compatible)

${BOLD}MOBILE (EAS)${RESET}
  iOS         → EAS Build (cloud) → IPA → Azure Blob → App Store (prod)
  Android     → EAS Build (cloud) → AAB → Azure Blob → Play Store (prod)

${BOLD}EXAMPLES${RESET}
  # First-time staging deployment
  ./scripts/deploy-azure.sh full --env staging

  # One-time HM Land Registry full backfill (smoke test first with PPD_LIMIT)
  PPD_LIMIT=100000 ./scripts/deploy-azure.sh pricepaid --env staging
  ./scripts/deploy-azure.sh pricepaid --env staging
  ./scripts/deploy-azure.sh verify-pricepaid --env staging

  # Deploy specific tag to production
  ./scripts/deploy-azure.sh deploy --env production --tag v1.2.3 --yes

  # Frontend only (after a hotfix)
  ./scripts/deploy-azure.sh frontend --env production --yes

  # iOS build only
  ./scripts/deploy-azure.sh mobile --env production --platform ios

  # Check production status
  ./scripts/deploy-azure.sh status --env production

  # Emergency rollback
  ./scripts/deploy-azure.sh rollback --env production --yes

${BOLD}REQUIRED ENVIRONMENT VARIABLES${RESET}  (in .env.deploy or CI secrets)
  AZURE_SUBSCRIPTION_ID    Azure subscription
  AZURE_TENANT_ID          Azure Active Directory tenant
  AZURE_CLIENT_ID          Service Principal / Workload Identity
  AZURE_CLIENT_SECRET      Local runs only (CI uses OIDC)
  EXPO_TOKEN               EAS Personal Access Token (mobile only)
  SENTRY_AUTH_TOKEN        Source map upload (optional)

HELP
}

# ─────────────────────────────────────────────────────────────
# DISPATCH
# ─────────────────────────────────────────────────────────────
case "$COMMAND" in
  bootstrap)  cmd_bootstrap ;;
  secrets)    cmd_secrets   ;;
  build)      cmd_build     ;;
  extensions) cmd_extensions ;;
  migrate)    cmd_migrate   ;;
  pricepaid)  cmd_pricepaid ;;
  verify-pricepaid) cmd_verify_pricepaid ;;
  hpi)        cmd_hpi ;;
  ccod)       cmd_ccod ;;
  leases)     cmd_leases ;;
  schedule)   cmd_schedule ;;
  deploy)     cmd_deploy    ;;
  frontend)   cmd_frontend  ;;
  cache)      cmd_cache     ;;
  mobile)     cmd_mobile    ;;
  rollback)   cmd_rollback  ;;
  status)     cmd_status    ;;
  logs)       cmd_logs      ;;
  ssl)        cmd_ssl       ;;
  smoke)      cmd_smoke     ;;
  destroy)    cmd_destroy   ;;
  full)       cmd_full      ;;
  help|--help|-h) cmd_help  ;;
  *) error "Unknown command: $COMMAND. Run './scripts/deploy-azure.sh help'" ;;
esac