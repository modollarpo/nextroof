#!/bin/bash
echo "=== Azure Storage usage ==="
find nextroof/backend -name "*.ts" | xargs grep -l "AZURE_STORAGE\|BlobServiceClient\|StorageSharedKeyCredential\|azure-storage" 2>/dev/null | sort -u
echo ""
echo "=== Azure Key Vault usage ==="
find nextroof/backend -name "*.ts" | xargs grep -l "azure-keyvault\|DefaultAzureCredential\|@azure/keyvault\|@azure/identity" 2>/dev/null | sort -u
echo ""
echo "=== Azure Identity usage ==="
find nextroof/backend -name "*.ts" | xargs grep -l "azure-identity\|DefaultAzureCredential\|ManagedIdentityCredential\|ClientSecretCredential" 2>/dev/null | sort -u
echo ""
echo "=== CLOUD_PROVIDER usage ==="
find nextroof/backend -name "*.ts" | xargs grep -l "CLOUD_PROVIDER\|cloud.provider\|azure.*provider" 2>/dev/null | sort -u