#!/bin/bash
HELM="/mnt/c/Users/USER/AppData/Local/Temp/opencode/helm.exe"
CHART="C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/infra/helm"
VALS="C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/infra/helm/values-staging.yaml"
RELEASE="nextroof-staging"
NS="nextroof-staging"
ACR="nextroofstagings1acr"
TAG="latest"
TENANT="96cb1af7-f1d4-4a65-ab32-2d641c985725"

kubectl create namespace "$NS" 2>/dev/null || true

"$HELM" upgrade --install "$RELEASE" "$CHART" \
  --namespace "$NS" \
  --values "$VALS" \
  --set global.environment=staging \
  --set global.imageTag="$TAG" \
  --set global.acrLoginServer="$ACR.azurecr.io" \
  --set global.tenantId="$TENANT" \
  --set serviceAccount.workloadIdentityClientId="" \
  --set api-gateway.image.tag="$TAG" \
  --set kiki-service.image.tag="$TAG" \
  --set blockchain-service.image.tag="$TAG" \
  --set payments-service.image.tag="$TAG" \
  --set frontend.image.tag="$TAG" \
  --set ingress.apiHost=api.staging.nextroof.co.uk \
  --set ingress.appHost=staging.nextroof.co.uk \
  --set keyVault.name=nextroof-staging-s1-kv2 \
  --set externalSecrets.enabled=false \
  --timeout 5m
echo "HELM EXIT: $?"