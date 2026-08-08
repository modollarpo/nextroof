variable "project_id" { type = string }
variable "region"     { type = string; default = "europe-west2" }
variable "environment" { type = string; default = "production" }
variable "gke_node_count" { type = number; default = 3 }
variable "gke_machine_type" { type = string; default = "e2-standard-4" }
variable "db_tier" { type = string; default = "db-custom-4-16384" }
variable "redis_memory_gb" { type = number; default = 5 }
variable "enable_deletion_protection" { type = bool; default = true }
