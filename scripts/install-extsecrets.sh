#!/bin/bash
HELM="/mnt/c/Users/USER/AppData/Local/Temp/opencode/helm.exe"
"$HELM" repo add external-secrets https://charts.external-secrets.io 2>/dev/null || true
"$HELM" repo update external-secrets 2>&1 | tail -2
"$HELM" upgrade --install external-secrets external-secrets/external-secrets \
  --namespace external-secrets --create-namespace --wait --timeout 5m
echo "EXIT: $?"