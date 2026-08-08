terraform {
  required_version = ">= 1.6.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.95"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.5"
    }
  }
}

variable "resource_group_name" { type = string }
variable "location" { type = string }
variable "prefix" { type = string }
variable "subnet_id" { type = string }
variable "private_dns_zone_id" { type = string }
variable "sku_name" { type = string }
variable "storage_mb" { type = number }
variable "postgres_version" { type = string }
variable "key_vault_id" { type = string }
variable "vnet_id" { type = string }
variable "tags" { type = map(string) }

resource "random_password" "postgres_admin" {
  length  = 24
  special = false
}

resource "azurerm_postgresql_flexible_server" "nextroof" {
  name                          = "${var.prefix}-pg"
  resource_group_name           = var.resource_group_name
  location                      = var.location
  version                       = var.postgres_version
  delegated_subnet_id           = var.subnet_id
  private_dns_zone_id           = var.private_dns_zone_id
  sku_name                      = var.sku_name
  storage_mb                    = var.storage_mb
  administrator_login           = "nextroof_admin"
  administrator_password        = random_password.postgres_admin.result
  zone                          = "1"
  public_network_access_enabled = false
  tags                          = var.tags
}

# ── PostgreSQL server configuration ──────────────────────────
resource "azurerm_postgresql_flexible_server_configuration" "shared_preload" {
  name      = "shared_preload_libraries"
  value     = "pg_cron"
  server_id = azurerm_postgresql_flexible_server.nextroof.id
}

resource "azurerm_postgresql_flexible_server_configuration" "log_checkpoints" {
  name      = "log_checkpoints"
  value     = "on"
  server_id = azurerm_postgresql_flexible_server.nextroof.id
}

resource "azurerm_postgresql_flexible_server_configuration" "log_connections" {
  name      = "log_connections"
  value     = "on"
  server_id = azurerm_postgresql_flexible_server.nextroof.id
}

resource "azurerm_postgresql_flexible_server_configuration" "log_disconnections" {
  name      = "log_disconnections"
  value     = "on"
  server_id = azurerm_postgresql_flexible_server.nextroof.id
}

resource "azurerm_postgresql_flexible_server_configuration" "log_lock_waits" {
  name      = "log_lock_waits"
  value     = "on"
  server_id = azurerm_postgresql_flexible_server.nextroof.id
}

# ── Extensions (installed after allow-list approved) ─────────
# uuid-ossp: UUID v4 generation (TypeORM primary keys)
# pgcrypto:  cryptographic functions (data encryption, hashing)
resource "azurerm_postgresql_flexible_server_configuration" "azure_extensions" {
  name      = "azure.extensions"
  value     = "uuid-ossp,pgcrypto,pg_cron,postgis,pg_trgm,btree_gin"
  server_id = azurerm_postgresql_flexible_server.nextroof.id
}

# ── Init script: install extensions + create schema ──────────
resource "null_resource" "install_extensions" {
  depends_on = [
    azurerm_postgresql_flexible_server_database.nextroof,
    azurerm_postgresql_flexible_server_configuration.azure_extensions,
  ]

  triggers = {
    server_id = azurerm_postgresql_flexible_server.nextroof.id
    db_name   = azurerm_postgresql_flexible_server_database.nextroof.name
  }

provisioner "local-exec" {
    command     = <<-EOT
      $env:PGPASSWORD = "${random_password.postgres_admin.result}"
      $connStr = "host=${azurerm_postgresql_flexible_server.nextroof.fqdn} port=5432 dbname=nextroof user=nextroof_admin sslmode=require"

      Write-Host "Installing PostgreSQL extensions..."
      psql $connStr -c "CREATE EXTENSION IF NOT EXISTS `\"pgcrypto\"`;"
      psql $connStr -c "CREATE EXTENSION IF NOT EXISTS `\"pg_cron`\";"
      psql $connStr -c "CREATE EXTENSION IF NOT EXISTS `\"postgis`\";"
      psql $connStr -c "CREATE EXTENSION IF NOT EXISTS `\"pg_trgm`\";"
      psql $connStr -c "CREATE EXTENSION IF NOT EXISTS `\"btree_gin`\";"

      Write-Host "Creating application schema..."
      psql $connStr -c "CREATE SCHEMA IF NOT EXISTS app;"
      psql $connStr -c "ALTER DATABASE nextroof SET search_path TO app, public;"

      Write-Host "Extensions installed successfully."
    EOT
    interpreter = ["powershell.exe", "-Command"]
  }
}

resource "azurerm_postgresql_flexible_server_database" "nextroof" {
  name      = "nextroof"
  server_id = azurerm_postgresql_flexible_server.nextroof.id
  collation = "en_US.utf8"
  charset   = "UTF8"
}

resource "azurerm_key_vault_secret" "postgres_connection" {
  name         = "postgres-connection-string"
  value        = "postgresql://${azurerm_postgresql_flexible_server.nextroof.administrator_login}:${random_password.postgres_admin.result}@${azurerm_postgresql_flexible_server.nextroof.fqdn}:5432/nextroof?sslmode=require"
  key_vault_id = var.key_vault_id
  depends_on   = [azurerm_postgresql_flexible_server.nextroof]
}

resource "azurerm_key_vault_secret" "database_url" {
  name         = "database-url"
  value        = "postgresql://${azurerm_postgresql_flexible_server.nextroof.administrator_login}:${random_password.postgres_admin.result}@${azurerm_postgresql_flexible_server.nextroof.fqdn}:5432/nextroof?sslmode=require"
  key_vault_id = var.key_vault_id
  depends_on   = [azurerm_postgresql_flexible_server.nextroof]
}

output "server_fqdn" { value = azurerm_postgresql_flexible_server.nextroof.fqdn }
output "database_name" { value = azurerm_postgresql_flexible_server_database.nextroof.name }
output "admin_login" { value = azurerm_postgresql_flexible_server.nextroof.administrator_login }
output "server_id" { value = azurerm_postgresql_flexible_server.nextroof.id }
output "connection_string" {
  value     = "postgresql://${azurerm_postgresql_flexible_server.nextroof.administrator_login}:${random_password.postgres_admin.result}@${azurerm_postgresql_flexible_server.nextroof.fqdn}:5432/nextroof?sslmode=require"
  sensitive = true
}
