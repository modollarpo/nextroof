#!/usr/bin/env bash
# ============================================================
# NextRoof — pre-flight validation
# scripts/pre-flight.sh
#
# Runs every check that can be done BEFORE touching Azure:
#   - tool availability (terraform/az/helm/kubectl)
#   - Terraform HCL syntax (fmt)
#   - Terraform validate (if providers are initialised / online)
#   - Helm template render (if helm is installed)
#   - deploy-azure.sh bash syntax
#   - secret-contract consistency (KV names vs chart values vs script)
#   - .env.deploy presence for local deploys
#
# Usage: ./scripts/pre-flight.sh [staging|production]
# ============================================================
set -uo pipefail

ENV="${1:-staging}"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TF_DIR="$REPO_ROOT/infra/terraform/azure"
HELM_DIR="$REPO_ROOT/infra/helm"
PASS=0; WARN=0; FAIL=0

ok()   { echo "  ✅ $*"; PASS=$((PASS+1)); }
warn() { echo "  ⚠️  $*"; WARN=$((WARN+1)); }
fail() { echo "  ❌ $*"; FAIL=$((FAIL+1)); }
sect(){ echo ""; echo "▶ $*"; }

have() { command -v "$1" >/dev/null 2>&1; }

sect "1. Toolchain"
for t in terraform az kubectl helm bash; do
  if have "$t"; then ok "$t found ($(command -v $t))"; else warn "$t not installed (required for live deploy)"; fi
done

sect "2. Terraform HCL syntax (fmt)"
if have terraform; then
  if (cd "$TF_DIR" && terraform fmt -recursive -check >/dev/null 2>&1); then ok "terraform fmt clean"; else fail "terraform fmt reports issues — run 'terraform fmt -recursive'"; fi
  if [ -d "$TF_DIR/.terraform" ]; then
    if (cd "$TF_DIR" && terraform validate >/dev/null 2>&1); then ok "terraform validate passed"; else warn "terraform validate failed (providers may be missing / vars unset)"; fi
  else
    warn "terraform not initialised — run 'terraform init' (needs network + backend)"
  fi
else warn "terraform not installed — skipping HCL checks"; fi

sect "3. deploy-azure.sh syntax"
if bash -n "$REPO_ROOT/scripts/deploy-azure.sh" 2>/dev/null; then ok "bash syntax OK"; else fail "bash syntax error in deploy-azure.sh"; fi

sect "4. Helm chart render"
if have helm; then
  VALS="$HELM_DIR/values-$ENV.yaml"
  [ -f "$VALS" ] || VALS="$HELM_DIR/values-azure.yaml"
  if helm template nextroof "$HELM_DIR" --namespace "nextroof-$ENV" --values "$VALS" >/dev/null 2>&1; then
    ok "helm template rendered ($(basename "$VALS"))"
  else
    fail "helm template failed — run 'helm template' to see the error"
  fi
else warn "helm not installed — skipping chart render (run where helm is available)"; fi

sect "5. Secret-contract consistency"
# Bare KV names expected by the chart
mapfile -t CHART_KEYS < <(grep -rhoE "remoteKey: [a-z0-9-]+" "$HELM_DIR/values-"*.yaml | sed -E 's/remoteKey: //' | sort -u)
# Names created by deploy-azure.sh (VAR -> lowercase, _ -> -)
SCRIPT_KEYS=$(grep -E "^[A-Z_]+=" "$REPO_ROOT/.env.deploy" 2>/dev/null | sed -E 's/=.*//; s/./\L&/g; s/_/-/g' | sort -u)
missing=0
for k in "${CHART_KEYS[@]:-}"; do
  [ -z "$k" ] && continue
  if echo "$SCRIPT_KEYS" | grep -qx "$k"; then :; else
    if [ -f "$REPO_ROOT/.env.deploy" ]; then warn "chart expects KV '$k' but no matching .env.deploy var"; missing=$((missing+1)); fi
  fi
done
[ "$missing" -eq 0 ] && ok "chart remoteKeys match .env.deploy vars (or .env.deploy absent — CI path uses GitHub secrets)"

sect "6. Local secrets (.env.deploy)"
if [ -f "$REPO_ROOT/.env.deploy" ]; then
  placeholders=$(grep -cE "CHANGE_ME|your-" "$REPO_ROOT/.env.deploy" 2>/dev/null || echo 0)
  if [ "$placeholders" -gt 0 ]; then warn "$placeholders placeholder value(s) still in .env.deploy — replace before 'secrets'"; else ok ".env.deploy has no placeholders"; fi
else
  warn "no .env.deploy (local deploy needs it; CI uses GitHub secrets → provision-secrets)"
fi

sect "7. Identity / namespace wiring"
grep -q 'aks_identity_id' "$TF_DIR/modules/aks/main.tf" && ok "AKS identity ID exported for federated credential" || fail "aks_identity_id output missing"
grep -q 'nextroof-${ENV}-eso-identity' "$REPO_ROOT/scripts/deploy-azure.sh" && ok "ESO identity name matches Terraform" || fail "ESO identity name mismatch"
grep -q 'kind: ClusterSecretStore' "$REPO_ROOT/infra/k8s/azure/external-secrets.yaml" && ok "SecretStore is cluster-scoped (cross-namespace)" || fail "SecretStore not cluster-scoped"

echo ""
echo "══════════════════════════════════════════════"
echo "  PASS=$PASS  WARN=$WARN  FAIL=$FAIL"
echo "══════════════════════════════════════════════"
[ "$FAIL" -eq 0 ] && exit 0 || exit 1
