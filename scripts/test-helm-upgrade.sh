#!/bin/bash
cd "/mnt/c/Users/USER/Downloads/nextroof-v24-final (1)/nextroof" || exit 1
export HELM="/mnt/c/Users/USER/AppData/Local/Temp/opencode/helm.exe"
ROOT_DIR="/mnt/c/Users/USER/Downloads/nextroof-v24-final (1)/nextroof"
HELM_DIR="$ROOT_DIR/infra/helm"
HELM_RELEASE="nextroof-staging"
NAMESPACE="nextroof-staging"
VALS="$HELM_DIR/values-staging.yaml"
ENV="staging"
TAG="latest"
ACR_NAME="nextroofstagings1acr"
AZURE_TENANT_ID="96cb1af7-f1d4-4a65-ab32-2d641c985725"
WI_CLIENT=""
API_DOMAIN="api.staging.nextroof.co.uk"
WEB_DOMAIN="staging.nextroof.co.uk"
KEYVAULT_NAME="nextroof-staging-s1-kv2"

# Test with Windows-native chart path
WIN_HELM_DIR="C:/Users/USER/Downloads/nextroof-v24-final (1)/nextroof/infra/helm"
WIN_VALS="$WIN_HELM_DIR/values-staging.yaml"
echo "== [TEST] helm template with WINDOWS path =="
"$HELM" template test-win "$WIN_HELM_DIR" --namespace nextroof-staging --values "$WIN_VALS" > /tmp/win-template.out 2>&1
echo "WIN template exit: $?"
echo "== HELM_DIR = $HELM_DIR =="

CMD="$HELM upgrade --install '$HELM_RELEASE' '$WIN_HELM_DIR' \
    --namespace '$NAMESPACE' \
    --values '$WIN_VALS' \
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

echo "== COMMAND =="
echo "$CMD"
echo "== RUNNING =="
eval "$CMD"
echo "== EXIT: $? =="
