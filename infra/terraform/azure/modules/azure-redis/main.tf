terraform {
  required_version = ">= 1.6.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.117"
    }
  }
}

variable "resource_group_name" { type = string }
variable "location" { type = string }
variable "prefix" { type = string }
variable "sku_name" { type = string }
variable "tags" { type = map(string) }

# Azure Managed Redis (Enterprise tier) - replaces retired Azure Cache for Redis
resource "azurerm_redis_enterprise" "nextroof" {
  name                = "${var.prefix}-redis"
  location            = var.location
  resource_group_name = var.resource_group_name
  sku_name            = var.sku_name
  tags                = var.tags

  minimum_tls_version = "1.2"
  zones               = [] # uksouth has no zones
}

output "hostname" { value = azurerm_redis_enterprise.nextroof.hostname }
output "redis_id"  { value = azurerm_redis_enterprise.nextroof.id }