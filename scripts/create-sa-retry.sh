#!/bin/bash
NS="nextroof-staging"
TENANT="96cb1af7-f1d4-4a65-ab32-2d641c985725"
WI_CLIENT="68fdc2d3-21ff-4e41-9b1e-b0d19dfc58b9"
for i in 1 2 3 4 5 6 7 8 9 10; do
  out=$(cat <<EOF | kubectl apply -f - 2>&1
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
)
  if [ $? -eq 0 ]; then echo "$out"; echo "DONE"; exit 0; fi
  sleep 10
done
echo "FAILED: $out"
exit 1