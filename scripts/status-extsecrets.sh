#!/bin/bash
HELM="/mnt/c/Users/USER/AppData/Local/Temp/opencode/helm.exe"
"$HELM" list -A 2>&1
echo "---"
kubectl get events -n external-secrets --sort-by=.lastTimestamp 2>&1 | tail -20