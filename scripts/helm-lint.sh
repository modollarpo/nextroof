#!/bin/bash
cd "/mnt/c/Users/USER/Downloads/nextroof-v24-final (1)/nextroof" || exit 1
HELM="/mnt/c/Users/USER/AppData/Local/Temp/opencode/helm.exe"
echo "== helm lint =="
"$HELM" lint infra/helm
echo "== helm template test =="
"$HELM" template test-release infra/helm --namespace nextroof-staging --values infra/helm/values-staging.yaml > /tmp/helm-template.out 2>&1
echo "exit: $?"
head -30 /tmp/helm-template.out
