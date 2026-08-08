#!/bin/bash
echo "=== Creating Azure OpenAI ==="
az cognitiveservices account create \
  --name nextroof-oai \
  --resource-group nextroof-staging-rg \
  --location swedencentral \
  --kind AzureOpenAI \
  --sku S0 \
  --yes 2>&1
echo "EXIT: $?"

echo "=== Creating Azure Communication Services ==="
az communication create \
  --name nextroof-comm \
  --resource-group nextroof-staging-rg \
  --location swedencentral \
  --data-location europe \
  2>&1
echo "EXIT: $?"

echo "=== Creating Notification Hubs namespace ==="
az notificationhubs namespace create \
  --name nextroof-notifications \
  --resource-group nextroof-staging-rg \
  --location swedencentral \
  --sku Free \
  2>&1
echo "EXIT: $?"

echo "=== Creating Notification Hub ==="
az notificationhubs hub create \
  --name nextroof-hub \
  --namespace-name nextroof-notifications \
  --resource-group nextroof-staging-rg \
  --enable-push \
  2>&1
echo "EXIT: $?"