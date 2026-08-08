#!/bin/bash
kubectl get deploy,svc,pods -n nextroof-staging 2>&1
echo "== helm status =="
"/mnt/c/Users/USER/AppData/Local/Temp/opencode/helm.exe" status nextroof-staging -n nextroof-staging 2>&1 | head -20