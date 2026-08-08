#!/bin/bash

echo "=== 1. Azure OpenAI - check available regions ==="
az cognitiveservices account list-locations --kind AzureOpenAI -o tsv 2>&1 | head -20

echo ""
echo "=== 2. Azure Communication Services (global) ==="
az communication create \
  --name nextroof-comm \
  --resource-group nextroof-staging-rg \
  --location global \
  --data-location europe \
  2>&1
echo "ACS EXIT: $?"

echo ""
echo "=== 3. Notification Hubs namespace ==="
az notification-hub namespace create \
  --name nextroof-notifications \
  --resource-group nextroof-staging-rg \
  --location swedencentral \
  --sku Free \
  2>&1
echo "NH NS EXIT: $?"

echo ""
echo "=== 4. Notification Hub ==="
az notification-hub create \
  --name nextroof-hub \
  --namespace-name nextroof-notifications \
  --resource-group nextroof-staging-rg \
  --enable-push \
  2>&1
echo "NH EXIT: $?"