# ============================================================
# NextRoof Enterprise — Terraform Infrastructure (Azure)
# infra/terraform/azure/azure-main.tf
# ============================================================

terraform {
  required_version = ">= 1.6.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.95"
    }
    azuread = {
      source  = "hashicorp/azuread"
      version = "~> 2.47"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.23"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.11"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
  }

  # NOTE: During initial provisioning from the local workstation the remote
  # azurerm state backend had intermittent blob-write failures ("Failed to
  # persist state to backend"). We use a local backend here to get a reliable
  # apply, then migrate state back to the remote backend (see notes in
  # .azure/deployment-plan.md) so CI can share it.
  backend "local" {
    path = "terraform.tfstate"
  }
  # Remote backend (re-enable for CI / shared state, configure key per env
  # via -backend-config, since backend blocks cannot interpolate variables):
  # backend "azurerm" {
  #   resource_group_name  = "nextroof-tfstate-rg"
  #   storage_account_name = "nextroofsatfstate"
  #   container_name       = "tfstate"
  #   key                  = "nextroof/staging.tfstate"
  # }
}

provider "azurerm" {
  features {
    key_vault {
      purge_soft_delete_on_destroy    = false
      recover_soft_deleted_key_vaults = true
    }
    resource_group {
      prevent_deletion_if_contains_resources = true
    }
  }
  # Use Azure AD (not storage account keys) for storage data-plane operations.
  # Avoids the ARM listKeys call that was intermittently resetting from this
  # workstation's network. Requires Storage Blob/Queue Data Contributor on the
  # signed-in identity (assigned out-of-band via `az role assignment create`).
  storage_use_azuread = true
  subscription_id     = var.subscription_id
  tenant_id           = var.tenant_id
}

provider "azuread" {
  tenant_id = var.tenant_id
}

data "azurerm_client_config" "current" {}

resource "azurerm_resource_group" "nextroof" {
  name     = "nextroof-${var.environment}-rg"
  location = var.location
  tags     = local.tags
}

locals {
  prefix = "nextroof-${var.environment}-${var.name_suffix}"
  tags = {
    project     = "nextroof"
    environment = var.environment
    managed_by  = "terraform"
    owner       = "platform-team"
  }
}

module "vnet" {
  source              = "./modules/azure-vnet"
  resource_group_name = azurerm_resource_group.nextroof.name
  location            = var.location
  prefix              = local.prefix
  vnet_cidr           = var.vnet_cidr
  aks_subnet_cidr     = var.aks_subnet_cidr
  db_subnet_cidr      = var.db_subnet_cidr
  tags                = local.tags
}

module "aks" {
  source               = "./modules/aks"
  resource_group_name  = azurerm_resource_group.nextroof.name
  resource_group_id    = azurerm_resource_group.nextroof.id
  location             = var.location
  prefix               = local.prefix
  kubernetes_version   = var.kubernetes_version
  subnet_id            = module.vnet.aks_subnet_id
  system_node_vm_size  = var.system_node_vm_size
  system_node_count    = var.system_node_count
  backend_node_vm_size = var.backend_node_vm_size
  backend_node_count   = var.backend_node_count
  backend_node_max     = var.backend_node_max
  log_analytics_id     = azurerm_log_analytics_workspace.nextroof.id
  acr_id               = azurerm_container_registry.nextroof.id
  key_vault_id         = module.key_vault.key_vault_id
  tags                 = local.tags
}

resource "azurerm_container_registry" "nextroof" {
  name                = "nextroof${var.environment}${var.name_suffix}acr"
  resource_group_name = azurerm_resource_group.nextroof.name
  location            = var.location
  sku                 = "Premium"
  admin_enabled       = false

  georeplications {
    location                = var.dr_location
    zone_redundancy_enabled = false
  }

  network_rule_set {
    default_action = "Allow"
  }

  tags = local.tags
}

resource "azurerm_role_assignment" "aks_acr_pull" {
  principal_id         = module.aks.kubelet_identity_object_id
  role_definition_name = "AcrPull"
  scope                = azurerm_container_registry.nextroof.id
}

module "postgres" {
  source              = "./modules/azure-postgres"
  resource_group_name = azurerm_resource_group.nextroof.name
  location            = var.location
  prefix              = local.prefix
  subnet_id           = module.vnet.db_subnet_id
  private_dns_zone_id = azurerm_private_dns_zone.postgres.id
  vnet_id             = module.vnet.vnet_id
  sku_name            = var.postgres_sku
  storage_mb          = var.postgres_storage_mb
  postgres_version    = "16"
  key_vault_id        = module.key_vault.key_vault_id
  tags                = local.tags
  depends_on          = [azurerm_private_dns_zone_virtual_network_link.postgres]
}

resource "azurerm_private_dns_zone" "postgres" {
  name                = "nextroof-${var.environment}.private.postgres.database.azure.com"
  resource_group_name = azurerm_resource_group.nextroof.name
  tags                = local.tags
}

resource "azurerm_private_dns_zone_virtual_network_link" "postgres" {
  name                  = "${local.prefix}-postgres-dns-link"
  resource_group_name   = azurerm_resource_group.nextroof.name
  private_dns_zone_name = azurerm_private_dns_zone.postgres.name
  virtual_network_id    = module.vnet.vnet_id
  tags                  = local.tags
}

# module "redis" {
#   source              = "./modules/azure-redis"
#   resource_group_name = azurerm_resource_group.nextroof.name
#   location            = var.location
#   prefix              = local.prefix
#   sku_name            = var.redis_sku
#   tags                = local.tags
# }
# Redis will be deployed as a Helm chart on AKS (see infra/helm/templates/redis.yaml)

module "storage" {
  source              = "./modules/azure-storage"
  resource_group_name = azurerm_resource_group.nextroof.name
  location            = var.location
  prefix              = local.prefix
  tags                = local.tags
}

module "key_vault" {
  source                     = "./modules/azure-key-vault"
  resource_group_name        = azurerm_resource_group.nextroof.name
  location                   = var.location
  prefix                     = local.prefix
  key_vault_name            = "${local.prefix}-kv2"
  tenant_id                  = var.tenant_id
  aks_identity_id            = module.aks.aks_identity_object_id
  deploy_principal_object_id = data.azurerm_client_config.current.object_id
  eso_identity_id            = azurerm_user_assigned_identity.eso.principal_id
  tags                       = local.tags
}

resource "azurerm_log_analytics_workspace" "nextroof" {
  name                = "${local.prefix}-logs"
  resource_group_name = azurerm_resource_group.nextroof.name
  location            = var.location
  sku                 = "PerGB2018"
  retention_in_days   = 90
  tags                = local.tags
}

resource "azurerm_web_application_firewall_policy" "nextroof" {
  name                = "${local.prefix}-waf-policy"
  resource_group_name = azurerm_resource_group.nextroof.name
  location            = var.location

  policy_settings {
    enabled                     = true
    mode                        = "Prevention"
    request_body_check          = true
    max_request_body_size_in_kb = 128
    file_upload_limit_in_mb     = 100
  }

  managed_rules {
    managed_rule_set {
      type    = "OWASP"
      version = "3.2"
    }
    managed_rule_set {
      type    = "Microsoft_BotManagerRuleSet"
      version = "1.0"
    }
  }

  tags = local.tags
}

resource "azurerm_servicebus_namespace" "nextroof" {
  name                         = "${local.prefix}-bus"
  resource_group_name          = azurerm_resource_group.nextroof.name
  location                     = var.location
  sku                          = "Premium"
  capacity                     = 1
  premium_messaging_partitions = 1
  tags                         = local.tags
}

resource "azurerm_servicebus_topic" "property_events" {
  name         = "nextroof-property-events"
  namespace_id = azurerm_servicebus_namespace.nextroof.id
}

resource "azurerm_servicebus_topic" "payment_events" {
  name         = "nextroof-payment-events"
  namespace_id = azurerm_servicebus_namespace.nextroof.id
}

output "aks_cluster_name" { value = module.aks.cluster_name }
output "aks_resource_group" { value = azurerm_resource_group.nextroof.name }
output "aks_kube_config" {
  value     = module.aks.kube_config
  sensitive = true
}
output "acr_login_server" { value = azurerm_container_registry.nextroof.login_server }
output "postgres_host" { value = module.postgres.server_fqdn }
output "postgres_db_name" { value = module.postgres.database_name }
# Redis will be deployed as a Helm chart on AKS
# output "redis_host" { value = module.redis.hostname }
# output "redis_port" { value = module.redis.port }
output "storage_account_name" { value = module.storage.account_name }
output "key_vault_uri" { value = module.key_vault.vault_uri }
output "log_analytics_id" { value = azurerm_log_analytics_workspace.nextroof.id }

# ── AKS Workload Identity (backend + External Secrets Operator) ──
# Creates the managed identities + federated credentials so pods use
# Azure AD tokens instead of static secrets. No manual `az` steps required.
resource "azurerm_user_assigned_identity" "eso" {
  name                = "${local.prefix}-eso-identity"
  resource_group_name = azurerm_resource_group.nextroof.name
  location            = var.location
  tags                = local.tags
}

resource "azurerm_federated_identity_credential" "eso" {
  name                = "${local.prefix}-eso-federated"
  resource_group_name = azurerm_resource_group.nextroof.name
  audience            = ["api://AzureADTokenExchange"]
  issuer              = module.aks.oidc_issuer_url
  parent_id           = azurerm_user_assigned_identity.eso.id
  subject             = "system:serviceaccount:external-secrets:nextroof-eso-sa"
}

resource "azurerm_federated_identity_credential" "backend" {
  name                = "${local.prefix}-backend-federated"
  resource_group_name = azurerm_resource_group.nextroof.name
  audience            = ["api://AzureADTokenExchange"]
  issuer              = module.aks.oidc_issuer_url
  parent_id           = module.aks.aks_identity_id
  subject             = "system:serviceaccount:nextroof-staging:nextroof-backend-sa"
}

# Event Hubs (Kafka-compatible)
resource "azurerm_eventhub_namespace" "nextroof" {
  name                = "${local.prefix}-eh"
  location            = var.location
  resource_group_name = azurerm_resource_group.nextroof.name
  sku                 = "Standard"
  capacity            = var.environment == "production" ? 2 : 1

  auto_inflate_enabled     = var.environment == "production"
  maximum_throughput_units = var.environment == "production" ? 10 : 0

  tags = local.tags
}

locals {
  event_hubs = [
    "payments",
    "maintenance",
    "notifications",
    "audit",
    "ai-jobs",
    "property-events",
    "tenancy-events",
  ]
}

resource "azurerm_eventhub" "nextroof" {
  for_each            = toset(local.event_hubs)
  name                = each.value
  namespace_name      = azurerm_eventhub_namespace.nextroof.name
  resource_group_name = azurerm_resource_group.nextroof.name
  partition_count     = var.environment == "production" ? 8 : 2
  message_retention   = var.environment == "production" ? 7 : 1
}

resource "azurerm_eventhub_consumer_group" "nextroof_backend" {
  for_each            = toset(local.event_hubs)
  name                = "nextroof-backend"
  namespace_name      = azurerm_eventhub_namespace.nextroof.name
  eventhub_name       = azurerm_eventhub.nextroof[each.key].name
  resource_group_name = azurerm_resource_group.nextroof.name
}

resource "azurerm_eventhub_namespace_authorization_rule" "nextroof_backend" {
  name                = "nextroof-backend"
  namespace_name      = azurerm_eventhub_namespace.nextroof.name
  resource_group_name = azurerm_resource_group.nextroof.name
  listen              = true
  send                = true
  manage              = false
}

resource "azurerm_key_vault_secret" "kafka_connection" {
  name         = "kafka-sasl-password"
  value        = azurerm_eventhub_namespace_authorization_rule.nextroof_backend.primary_connection_string
  key_vault_id = module.key_vault.id
  depends_on   = [module.key_vault]
}

resource "azurerm_key_vault_secret" "kafka_brokers" {
  name         = "kafka-brokers"
  value        = "${azurerm_eventhub_namespace.nextroof.name}.servicebus.windows.net:9093"
  key_vault_id = module.key_vault.id
  depends_on   = [module.key_vault]
}
