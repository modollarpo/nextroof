#!/bin/bash
NS="nextroof-staging"
TENANT="96cb1af7-f1d4-4a65-ab32-2d641c985725"
WI_CLIENT="68fdc2d3-21ff-4e41-9b1e-b0d19dfc58b9"

kubectl create namespace "$NS" 2>/dev/null || true
cat <<EOF | kubectl apply -f -
apiVersion: v1
kind: ServiceAccount
metadata:
  name: nextroof-backend-sa
  namespace: ${NS}
  annotations:
    azure.workload.identity/client-id: "${WI_CLIENT}"
    azure.workload.identity/tenant-id: "${TENANT}"
  labels:
    azure.workload.identity/use: "true"
---
apiVersion: v1
kind: ConfigMap
metadata:
  name: nextroof-cloud-config
  namespace: ${NS}
data:
  CLOUD_PROVIDER: "azure"
  AZURE_TENANT_ID: "${TENANT}"
  AZURE_KEY_VAULT_URI: "https://nextroof-staging-s1-kv2.vault.azure.net/"
EOF
echo "EXIT: $?"