#!/bin/bash
echo "=== Deploy status ==="
kubectl get deploy -n nextroof-staging nextroof-api-gateway 2>&1
echo ""
echo "=== Image pull secrets ==="
kubectl get deploy -n nextroof-staging nextroof-api-gateway -o jsonpath='{.spec.template.spec.imagePullSecrets}' 2>&1
echo ""
echo "=== ACR list ==="
az acr list --resource-group nextroof-staging-rg --query "[].{name:name,loginServer:loginServer}" -o tsv 2>&1
echo ""
echo "=== AKS ACR attach ==="
az aks show -g nextroof-staging-rg -n nextroof-staging-s1-aks --query "agentPoolProfiles[].name" -o tsv 2>&1
echo ""
echo "=== ACR credentials test ==="
az acr login --name nextroofstagings1acr --expose-token 2>&1 | head -5