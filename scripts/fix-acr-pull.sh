#!/bin/bash
echo "=== AKS Service Principal ==="
SP_ID=$(az aks show -g nextroof-staging-rg -n nextroof-staging-s1-aks --query "servicePrincipalProfile.clientId" -o tsv 2>&1)
echo "SP_ID=$SP_ID"
echo ""
echo "=== ACR ID ==="
ACR_ID=$(az acr show --name nextroofstagings1acr --query id -o tsv 2>&1)
echo "ACR_ID=$ACR_ID"
echo ""
echo "=== Creating AcrPull role assignment ==="
az role assignment create --assignee "$SP_ID" --scope "$ACR_ID" --role "AcrPull" 2>&1
echo ""
echo "=== Verifying ==="
az role assignment list --assignee "$SP_ID" --scope "$ACR_ID" --query "[].{role:roleDefinitionName}" -o tsv 2>&1