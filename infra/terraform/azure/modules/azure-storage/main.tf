terraform {
  required_version = ">= 1.6.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.95"
    }
  }
}

variable "resource_group_name" { type = string }
variable "location" { type = string }
variable "prefix" { type = string }
variable "tags" { type = map(string) }

# Azure Storage account names must be 3-24 chars, lowercase letters/numbers only (no hyphens).
# Sanitise the prefix (e.g. "nextroof-staging" -> "nextroofstaging").
resource "azurerm_storage_account" "nextroof" {
  name                     = "${replace(var.prefix, "-", "")}storage"
  resource_group_name      = var.resource_group_name
  location                 = var.location
  account_tier             = "Standard"
  account_replication_type = "ZRS"
  account_kind             = "StorageV2"
  access_tier              = "Hot"
  tags                     = var.tags
}

resource "azurerm_storage_container" "uploads" {
  name                  = "uploads"
  storage_account_name  = azurerm_storage_account.nextroof.name
  container_access_type = "private"
}

resource "azurerm_storage_container" "property_images" {
  name                  = "property-images"
  storage_account_name  = azurerm_storage_account.nextroof.name
  container_access_type = "private"
}

resource "azurerm_storage_container" "documents" {
  name                  = "documents"
  storage_account_name  = azurerm_storage_account.nextroof.name
  container_access_type = "private"
}

output "account_name" { value = azurerm_storage_account.nextroof.name }
output "account_id" { value = azurerm_storage_account.nextroof.id }
output "primary_blob_endpoint" { value = azurerm_storage_account.nextroof.primary_blob_endpoint }
