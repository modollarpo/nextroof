# nextroof — GitHub Secrets Setup Guide

Required for `deploy-azure.yml` CI/CD pipeline.

## Azure Identity (OIDC — no passwords stored)

| Secret | Description | Where to get it |
|--------|-------------|-----------------|
| `AZURE_CLIENT_ID` | App Registration Client ID | Azure AD → App Registrations → nextroof-github-actions |
| `AZURE_TENANT_ID` | Azure Tenant ID | Azure AD → Overview |
| `AZURE_SUBSCRIPTION_ID` | Subscription ID | Subscriptions → "Azure subscription 1" |

### OIDC Setup (already applied for repo `modollarpo/nextroof`)
App Registration: **`nextroof-github-actions`** (appId `6449e95f-946c-4521-9f89-62913798bb81`).

Federated identity credentials (issuer `https://token.actions.githubusercontent.com`,
audience `api://AzureADTokenExchange`):
- `nextroof-env-staging` → subject `repo:modollarpo/nextroof:environment:staging`
- `nextroof-main` → subject `repo:modollarpo/nextroof:ref:refs/heads/main`
- `nextroof-pr` → subject `repo:modollarpo/nextroof:pull_request`

Least-privilege role assignments (SP `d3121bb2-0cd8-4755-a07c-6066a15fa11b`):
- `AcrPush` on `/…/resourceGroups/nextroof-staging-rg/providers/Microsoft.ContainerRegistry/registries/nextroofstagings1acr`
- `Azure Kubernetes Service Cluster Admin Role` on `/…/managedClusters/nextroof-staging-s1-aks`
- Key Vault **access policy** (`get`, `list` secrets) on `nextroof-staging-s1-kv2`
  (KV has RBAC disabled, so a role assignment alone is not sufficient)

To recreate in a fresh tenant:
```bash
az ad app create --display-name "nextroof-github-actions"
az ad app federated-credential create --id <app-id> --parameters '<{name,issuer,subject,audiences} json>'
az ad sp create --id <app-id>
az role assignment create --assignee <sp-object-id> --role AcrPush --scope <acr-scope>
az role assignment create --assignee <sp-object-id> --role "Azure Kubernetes Service Cluster Admin Role" --scope <aks-scope>
az keyvault set-policy --name nextroof-staging-s1-kv2 --object-id <sp-object-id> --secret-permissions get list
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
