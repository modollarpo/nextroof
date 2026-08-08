#!/bin/bash
echo "=== ACR ID ==="
ACR_ID=$(az acr show --name nextroofstagings1acr --query id -o tsv 2>&1)
echo "$ACR_ID"
echo ""
echo "=== ACR Role Assignments ==="
az role assignment list --scope "$ACR_ID" --query "[].{principal:principalName,role:roleDefinitionName}" -o tsv 2>&1
echo ""
echo "=== AKS Identity ==="
az aks show -g nextroof-staging-rg -n nextroof-staging-s1-aks --query "identityProfile" -o tsv 2>&1
echo ""
echo "=== ACR Admin ==="
az acr show --name nextroofstagings1acr --query "adminUserEnabled" -o tsv 2>&1