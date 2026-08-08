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
  }
}

variable "resource_group_name" { type = string }
variable "resource_group_id" { type = string }
variable "location" { type = string }
variable "prefix" { type = string }
variable "kubernetes_version" { type = string }
variable "subnet_id" { type = string }
variable "system_node_vm_size" { type = string }
variable "system_node_count" { type = number }
variable "backend_node_vm_size" { type = string }
variable "backend_node_count" { type = number }
variable "backend_node_max" { type = number }
variable "log_analytics_id" { type = string }
variable "acr_id" { type = string }
variable "key_vault_id" { type = string }
variable "tags" { type = map(string) }

resource "azurerm_user_assigned_identity" "aks" {
  name                = "${var.prefix}-aks-identity"
  resource_group_name = var.resource_group_name
  location            = var.location
}

resource "azurerm_role_assignment" "aks_network_contributor" {
  principal_id         = azurerm_user_assigned_identity.aks.principal_id
  role_definition_name = "Network Contributor"
  scope                = var.resource_group_id
}

resource "azurerm_role_assignment" "aks_acr_pull_identity" {
  principal_id         = azurerm_user_assigned_identity.aks.principal_id
  role_definition_name = "AcrPull"
  scope                = var.acr_id
}

resource "azurerm_kubernetes_cluster" "nextroof" {
  name                = "${var.prefix}-aks"
  location            = var.location
  resource_group_name = var.resource_group_name
  dns_prefix          = var.prefix
  kubernetes_version  = var.kubernetes_version
  tags                = var.tags

  identity {
    type         = "UserAssigned"
    identity_ids = [azurerm_user_assigned_identity.aks.id]
  }

  default_node_pool {
    name                         = "system"
    vm_size                      = var.system_node_vm_size
    node_count                   = var.system_node_count
    vnet_subnet_id               = var.subnet_id
    enable_auto_scaling          = false
    only_critical_addons_enabled = true
  }

  oms_agent {
    log_analytics_workspace_id = var.log_analytics_id
  }

  oidc_issuer_enabled       = true
  workload_identity_enabled = true

  network_profile {
    network_plugin = "azure"
    network_policy = "calico"
  }

  key_vault_secrets_provider {
    secret_rotation_enabled = true
  }
}

resource "azurerm_kubernetes_cluster_node_pool" "backend" {
  name                  = "backend"
  kubernetes_cluster_id = azurerm_kubernetes_cluster.nextroof.id
  vm_size               = var.backend_node_vm_size
  node_count            = var.backend_node_count
  vnet_subnet_id        = var.subnet_id
  enable_auto_scaling   = true
  min_count             = var.backend_node_count
  max_count             = var.backend_node_max
  node_labels = {
    "workload" = "backend"
  }
}

output "cluster_name" { value = azurerm_kubernetes_cluster.nextroof.name }
output "kube_config" {
  value     = azurerm_kubernetes_cluster.nextroof.kube_config_raw
  sensitive = true
}
output "key_vault_id" { value = var.key_vault_id }
output "aks_identity_object_id" { value = azurerm_user_assigned_identity.aks.principal_id }
output "aks_identity_id" { value = azurerm_user_assigned_identity.aks.id }
output "kubelet_identity_object_id" { value = azurerm_kubernetes_cluster.nextroof.kubelet_identity[0].object_id }
output "oidc_issuer_url" { value = azurerm_kubernetes_cluster.nextroof.oidc_issuer_url }
