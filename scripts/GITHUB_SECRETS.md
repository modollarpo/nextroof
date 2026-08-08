# nextroof — GitHub Secrets Setup Guide

Required for `deploy-azure.yml` CI/CD pipeline.

## Azure Identity (OIDC — no passwords stored)

| Secret | Description | Where to get it |
|--------|-------------|-----------------|
| `AZURE_CLIENT_ID` | App Registration Client ID | Azure AD → App Registrations → nextroof-cicd |
| `AZURE_TENANT_ID` | Azure Tenant ID | Azure AD → Overview |
| `AZURE_SUBSCRIPTION_ID` | Subscription ID | Subscriptions → nextroof |

### OIDC Setup (one-time)
```bash
# Create App Registration
az ad app create --display-name "nextroof-github-actions"

# Create federated credential for main branch
az ad app federated-credential create \
  --id <app-id> \
  --parameters '{
    "name": "nextroof-main",
    "issuer": "https://token.actions.githubusercontent.com",
    "subject": "repo:nextroof-org/nextroof:ref:refs/heads/main",
    "audiences": ["api://AzureADTokenExchange"]
  }'

# Also add for release branches and workflow_dispatch
az ad app federated-credential create \
  --id <app-id> \
  --parameters '{
    "name": "nextroof-release",
    "issuer": "https://token.actions.githubusercontent.com",
    "subject": "repo:nextroof-org/nextroof:ref:refs/heads/release/*",
    "audiences": ["api://AzureADTokenExchange"]
  }'

# Grant Contributor role
az role assignment create \
  --assignee <app-id> \
  --role Contributor \
  --scope /subscriptions/<subscription-id>
```

## Deployment

| Secret | Description |
|--------|-------------|
| `AZURE_STATIC_WEB_APPS_API_TOKEN` | SWA deployment token (fallback if OIDC unavailable) |

## Application Secrets (sync to Key Vault via deploy script)

These are in `.env.deploy` and synced with:
```bash
./scripts/deploy-azure.sh secrets --env staging
```
They do NOT need to be in GitHub Secrets individually — Key Vault handles them.

## E2E Testing

| Secret | Description |
|--------|-------------|
| `STAGING_URL` | e.g. `https://staging.nextroof.co.uk` |
| `E2E_AGENT_EMAIL` | Test agent account email |
| `E2E_AGENT_PASSWORD` | Test agent account password |
| `E2E_TENANT_EMAIL` | Test tenant account email |
| `E2E_TENANT_PASSWORD` | Test tenant account password |

## Mobile Builds (EAS)

| Secret | Description | Where to get it |
|--------|-------------|-----------------|
| `EXPO_TOKEN` | EAS access token | expo.dev → Account Settings → Access Tokens |

## Notifications

| Secret | Description |
|--------|-------------|
| `SLACK_WEBHOOK_URL` | Incoming webhook for deployment notifications |

## Adding Secrets

```bash
# Via GitHub CLI
gh secret set AZURE_CLIENT_ID --body "your-client-id"
gh secret set AZURE_TENANT_ID --body "your-tenant-id"
gh secret set AZURE_SUBSCRIPTION_ID --body "your-subscription-id"
gh secret set EXPO_TOKEN --body "your-expo-token"
gh secret set SLACK_WEBHOOK_URL --body "https://hooks.slack.com/..."

# Or add via GitHub UI:
# Settings → Secrets and variables → Actions → New repository secret
```

## Environment Secrets vs Repository Secrets

The workflow uses GitHub Environments (`staging`, `production`).
Put sensitive production secrets (like database credentials if needed) in the **production** environment,
which can require manual approval before use.

```
Repository Secrets:     AZURE_CLIENT_ID, AZURE_TENANT_ID, AZURE_SUBSCRIPTION_ID, EXPO_TOKEN, SLACK_WEBHOOK_URL
Staging Environment:    AZURE_STATIC_WEB_APPS_API_TOKEN, STAGING_URL, E2E_* credentials
Production Environment: AZURE_STATIC_WEB_APPS_API_TOKEN (production SWA token)
```
