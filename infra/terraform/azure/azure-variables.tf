# ============================================================
# NextRoof Azure — Terraform Variables
# infra/terraform/azure/azure-variables.tf
# ============================================================

variable "subscription_id" {
  type        = string
  description = "Azure subscription ID"
}

variable "tenant_id" {
  type        = string
  description = "Azure AD tenant ID"
}

variable "environment" {
  type        = string
  default     = "prod"
  description = "prod | staging | dev"
}

variable "location" {
  type        = string
  default     = "swedencentral"
  description = "Primary Azure region"
}

variable "dr_location" {
  type        = string
  default     = "northeurope"
  description = "DR region for geo-replication"
}

# Network
variable "vnet_cidr" {
  type    = string
  default = "10.0.0.0/8"
}

variable "aks_subnet_cidr" {
  type    = string
  default = "10.240.0.0/16"
}

variable "db_subnet_cidr" {
  type    = string
  default = "10.241.0.0/24"
}

# AKS (use non-LTS version for uksouth)
variable "kubernetes_version" {
  type    = string
  default = "1.34.9"
}

# Unique suffix for globally unique resource names (ACR, Storage, Key Vault, etc.)
variable "name_suffix" {
  type    = string
  default = "s1"
  description = "Short unique suffix appended to globally unique resource names to avoid conflicts"
}

variable "system_node_vm_size" {
  type    = string
  default = "Standard_D2s_v5"
}

variable "system_node_count" {
  type    = number
  default = 1
}

variable "backend_node_vm_size" {
  type    = string
  default = "Standard_D4s_v5"
}

variable "backend_node_count" {
  type    = number
  default = 3
}

variable "backend_node_max" {
  type    = number
  default = 20
}

# PostgreSQL
variable "postgres_sku" {
  type    = string
  default = "GP_Standard_D4s_v3"
}

variable "postgres_storage_mb" {
  type    = number
  default = 131072 # 128 GB
}

# Redis will be deployed as a Helm chart on AKS
# variable "redis_sku" {
#   type    = string
#   default = "Enterprise_E5"
# }
