#!/usr/bin/env bash
kubectl patch secret nextroof-backend-secrets -n nextroof-staging \
  --type merge \
  -p '{"stringData":{"AZURE_STORAGE_ACCOUNT_NAME":"nextroofstagingstorage","AZURE_STORAGE_ACCOUNT_KEY":"placeholder_key","AZURE_STORAGE_CONNECTION_STRING":"DefaultEndpointsProtocol=https;AccountName=nextroofstagingstorage;AccountKey=placeholder_key;EndpointSuffix=core.windows.net"}}'
