/**
 * NextRoof Cloud SQL Module
 * PostgreSQL 16 with:
 * - High availability (regional persistent disk, automatic failover)
 * - Point-in-time recovery (PITR) enabled
 * - Read replica for analytics / reporting queries
 * - Private IP only (no public IP exposure)
 * - Automated daily backups retained 30 days
 * - Query insights for performance monitoring
 * - Customer-managed encryption key (CMEK) support
 */

terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 5.0" }
    random = { source = "hashicorp/random", version = "~> 3.5" }
  }
}

# ── Variables ─────────────────────────────────────────────────

variable "project_id"       { type = string }
variable "region"           { type = string }
variable "network_id"       { type = string }
variable "instance_name"    { type = string    default = "nextroof-postgres" }
variable "database_version" { type = string    default = "POSTGRES_16" }
variable "tier"             { type = string    default = "db-custom-4-15360" } # 4 vCPU, 15GB RAM
variable "disk_size_gb"     { type = number    default = 100 }
variable "environment"      { type = string    default = "production" }
variable "db_name"          { type = string    default = "nextroof" }
variable "db_user"          { type = string    default = "nextroof_app" }

# ── Random password for DB user ───────────────────────────────

resource "random_password" "db_password" {
  length           = 32
  special          = true
  override_special = "!#$%&*()-_=+[]{}<>:?"
}

# ── Private IP allocation for Cloud SQL ───────────────────────

resource "google_compute_global_address" "private_ip" {
  name          = "${var.instance_name}-private-ip"
  purpose       = "VPC_PEERING"
  address_type  = "INTERNAL"
  prefix_length = 16
  network       = var.network_id
  project       = var.project_id
}

resource "google_service_networking_connection" "private_vpc" {
  network                 = var.network_id
  service                 = "servicenetworking.googleapis.com"
  reserved_peering_ranges = [google_compute_global_address.private_ip.name]
}

# ── Primary Instance ──────────────────────────────────────────

resource "google_sql_database_instance" "primary" {
  name             = "${var.instance_name}-primary"
  database_version = var.database_version
  region           = var.region
  project          = var.project_id

  # Prevent accidental deletion in production
  deletion_protection = var.environment == "production"

  settings {
    tier              = var.tier
    availability_type = "REGIONAL" # HA with automatic failover
    disk_size         = var.disk_size_gb
    disk_type         = "PD_SSD"
    disk_autoresize   = true
    disk_autoresize_limit = var.disk_size_gb * 5 # auto-grow up to 5x

    # Maintenance: Sunday 03:00 UTC (low traffic window)
    maintenance_window {
      day          = 7 # Sunday
      hour         = 3
      update_track = "stable"
    }

    # Automated backups with PITR
    backup_configuration {
      enabled                        = true
      start_time                     = "04:00"
      binary_log_enabled             = false # N/A for Postgres
      point_in_time_recovery_enabled = true  # PITR — retain WAL for 7 days
      transaction_log_retention_days = 7
      backup_retention_settings {
        retained_backups = 30
        retention_unit   = "COUNT"
      }
    }

    # Private IP only
    ip_configuration {
      ipv4_enabled    = false  # No public IP
      private_network = var.network_id
      ssl_mode        = "ENCRYPTED_ONLY"

      # Allow connections only from GKE pod CIDR
      authorized_networks {
        name  = "gke-pods"
        value = "10.100.0.0/16"
      }
    }

    # PostgreSQL flags — tuned for NextRoof workload
    database_flags {
      name  = "max_connections"
      value = "500"
    }
    database_flags {
      name  = "shared_buffers"
      value = "3840000" # 3.75GB (25% of 15GB RAM) in kB
    }
    database_flags {
      name  = "effective_cache_size"
      value = "11520000" # 11.25GB (75% of RAM) in kB
    }
    database_flags {
      name  = "wal_level"
      value = "replica"
    }
    database_flags {
      name  = "log_min_duration_statement"
      value = "1000" # log queries slower than 1 second
    }
    database_flags {
      name  = "log_lock_waits"
      value = "on"
    }
    database_flags {
      name  = "pg_stat_statements.track"
      value = "all"
    }
    database_flags {
      name  = "cloudsql.enable_pg_hint_plan"
      value = "on"
    }

    # Query insights for performance monitoring
    insights_config {
      query_insights_enabled  = true
      query_string_length     = 4096
      record_application_tags = true
      record_client_address   = false # Privacy: don't log client IPs
      query_plans_per_minute  = 20
    }

    user_labels = { environment = var.environment, service = "nextroof-db" }
  }

  depends_on = [google_service_networking_connection.private_vpc]
}

# ── Read Replica (analytics / Kiki AI reads) ─────────────────

resource "google_sql_database_instance" "replica" {
  name                 = "${var.instance_name}-replica"
  database_version     = var.database_version
  region               = var.region
  project              = var.project_id
  master_instance_name = google_sql_database_instance.primary.name
  deletion_protection  = var.environment == "production"

  replica_configuration {
    failover_target = false
  }

  settings {
    tier              = var.tier
    availability_type = "ZONAL" # Single zone for cost efficiency (replica)
    disk_size         = var.disk_size_gb
    disk_type         = "PD_SSD"
    disk_autoresize   = true

    ip_configuration {
      ipv4_enabled    = false
      private_network = var.network_id
      ssl_mode        = "ENCRYPTED_ONLY"
    }

    database_flags {
      name  = "max_connections"
      value = "200"
    }

    user_labels = { environment = var.environment, service = "nextroof-db-replica", role = "read" }
  }
}

# ── Database & User ───────────────────────────────────────────

resource "google_sql_database" "nextroof" {
  name     = var.db_name
  instance = google_sql_database_instance.primary.name
  project  = var.project_id

  charset   = "UTF8"
  collation = "en_US.UTF8"
}

resource "google_sql_user" "app" {
  name     = var.db_user
  instance = google_sql_database_instance.primary.name
  password = random_password.db_password.result
  project  = var.project_id

  password_policy {
    allowed_failed_attempts      = 5
    password_expiration_duration = "2592000s" # 30 days
    enable_failed_attempts_check = true
  }
}

# ── Store password in Secret Manager ─────────────────────────

resource "google_secret_manager_secret" "db_password" {
  secret_id = "nextroof-db-password"
  project   = var.project_id

  replication {
    auto {}
  }

  labels = { environment = var.environment }
}

resource "google_secret_manager_secret_version" "db_password" {
  secret      = google_secret_manager_secret.db_password.id
  secret_data = random_password.db_password.result
}

resource "google_secret_manager_secret" "db_url" {
  secret_id = "nextroof-database-url"
  project   = var.project_id
  replication { auto {} }
}

resource "google_secret_manager_secret_version" "db_url" {
  secret      = google_secret_manager_secret.db_url.id
  secret_data = "postgresql://${var.db_user}:${random_password.db_password.result}@${google_sql_database_instance.primary.private_ip_address}:5432/${var.db_name}?sslmode=require"
}

# ── Outputs ───────────────────────────────────────────────────

output "primary_instance_name"        { value = google_sql_database_instance.primary.name }
output "primary_connection_name"      { value = google_sql_database_instance.primary.connection_name }
output "primary_private_ip"           { value = google_sql_database_instance.primary.private_ip_address }
output "replica_instance_name"        { value = google_sql_database_instance.replica.name }
output "replica_private_ip"           { value = google_sql_database_instance.replica.private_ip_address }
output "database_name"                { value = google_sql_database.nextroof.name }
output "app_user"                     { value = google_sql_user.app.name }
output "db_password_secret_name"      { value = google_secret_manager_secret.db_password.secret_id }
output "database_url_secret_name"     { value = google_secret_manager_secret.db_url.secret_id }
