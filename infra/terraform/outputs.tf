output "gke_cluster_name"     { value = google_container_cluster.primary.name }
output "gke_endpoint"         { value = google_container_cluster.primary.endpoint; sensitive = true }
output "db_connection_name"   { value = google_sql_database_instance.postgres.connection_name }
output "redis_host"           { value = google_redis_instance.cache.host }
output "vpc_id"               { value = google_compute_network.vpc.id }
output "artifact_registry_url" { value = "gcr.io/${var.project_id}" }

# ── Azure outputs (used by deploy-azure.sh) ──────────────────
output "aks_cluster_name" {
  value       = try(module.aks[0].cluster_name, "")
  description = "AKS cluster name"
}

output "acr_login_server" {
  value       = try(azurerm_container_registry.acr[0].login_server, "")
  description = "ACR login server URL"
}

output "key_vault_uri" {
  value       = try(module.azure_key_vault[0].vault_uri, "")
  description = "Azure Key Vault URI"
}

output "postgres_fqdn" {
  value       = try(module.azure_postgres[0].fqdn, "")
  description = "PostgreSQL Flexible Server FQDN"
  sensitive   = true
}

output "redis_hostname" {
  value       = try(module.azure_redis[0].hostname, "")
  description = "Azure Cache for Redis hostname"
  sensitive   = true
}

output "resource_group_name" {
  value       = try(azurerm_resource_group.main[0].name, "")
  description = "Primary resource group name"
}
