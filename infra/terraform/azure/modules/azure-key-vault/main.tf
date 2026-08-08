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
variable "location" { type = string }
variable "prefix" { type = string }
variable "key_vault_name" { type = string }
variable "tenant_id" { type = string }
variable "aks_identity_id" { type = string }
variable "tags" { type = map(string) }
variable "deploy_principal_object_id" { type = string }
variable "eso_identity_id" { type = string }

resource "azurerm_key_vault" "nextroof" {
  name                        = var.key_vault_name != "" ? var.key_vault_name : "${var.prefix}-kv"
  location                    = var.location
  resource_group_name         = var.resource_group_name
  tenant_id                   = var.tenant_id
  sku_name                    = "standard"
  enabled_for_disk_encryption = true
  purge_protection_enabled    = true
  soft_delete_retention_days  = 7

  access_policy {
    tenant_id          = var.tenant_id
    object_id          = var.aks_identity_id
    secret_permissions = ["Get", "List"]
  }

  access_policy {
    tenant_id          = var.tenant_id
    object_id          = var.deploy_principal_object_id
    secret_permissions = ["Get", "List", "Set", "Delete"]
  }

  access_policy {
    tenant_id          = var.tenant_id
    object_id          = var.eso_identity_id
    secret_permissions = ["Get", "List"]
  }

  tags = var.tags
}

output "key_vault_id" { value = azurerm_key_vault.nextroof.id }
output "vault_uri" { value = azurerm_key_vault.nextroof.vault_uri }
output "id" { value = azurerm_key_vault.nextroof.id }
