# ============================================================
# NextRoof Enterprise — Terraform Infrastructure (GCP)
# infra/terraform/main.tf
# ============================================================

terraform {
  required_version = ">= 1.6.0"
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
    google-beta = {
      source  = "hashicorp/google-beta"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.23"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.11"
    }
  }
  backend "gcs" {
    bucket = "nextroof-terraform-state"
    prefix = "terraform/state"
  }
}

provider "google" {
  project = var.project_id
  region  = var.primary_region
}

# ── Variables ─────────────────────────────────────────────────
variable "project_id"      { default = "nextroof-prod" }
variable "primary_region"  { default = "europe-west2" }   # London
variable "secondary_region"{ default = "us-east1" }        # New York
variable "tertiary_region" { default = "africa-south1" }   # Johannesburg
variable "environment"     { default = "production" }
variable "cluster_version" { default = "1.28" }

# ── VPC ───────────────────────────────────────────────────────
resource "google_compute_network" "nextroof_vpc" {
  name                    = "nextroof-vpc"
  auto_create_subnetworks = false
  routing_mode            = "GLOBAL"
}

resource "google_compute_subnetwork" "primary" {
  name          = "nextroof-primary-subnet"
  ip_cidr_range = "10.0.0.0/20"
  region        = var.primary_region
  network       = google_compute_network.nextroof_vpc.id
  secondary_ip_range {
    range_name    = "pods"
    ip_cidr_range = "10.4.0.0/14"
  }
  secondary_ip_range {
    range_name    = "services"
    ip_cidr_range = "10.8.0.0/20"
  }
  private_ip_google_access = true
}

resource "google_compute_subnetwork" "secondary" {
  name          = "nextroof-secondary-subnet"
  ip_cidr_range = "10.16.0.0/20"
  region        = var.secondary_region
  network       = google_compute_network.nextroof_vpc.id
  private_ip_google_access = true
}

# ── GKE Clusters ─────────────────────────────────────────────
resource "google_container_cluster" "primary" {
  name     = "nextroof-primary"
  location = var.primary_region
  network  = google_compute_network.nextroof_vpc.name
  subnetwork = google_compute_subnetwork.primary.name

  # Remove default node pool; use custom one
  remove_default_node_pool = true
  initial_node_count       = 1

  networking_config {
    enable_intra_node_visibility = true
  }

  ip_allocation_policy {
    cluster_secondary_range_name  = "pods"
    services_secondary_range_name = "services"
  }

  workload_identity_config {
    workload_pool = "${var.project_id}.svc.id.goog"
  }

  master_auth {
    client_certificate_config {
      issue_client_certificate = false
    }
  }

  network_policy {
    enabled  = true
    provider = "CALICO"
  }

  addons_config {
    http_load_balancing        { disabled = false }
    horizontal_pod_autoscaling { disabled = false }
    network_policy_config      { disabled = false }
    gce_persistent_disk_csi_driver_config { enabled = true }
  }

  maintenance_policy {
    recurring_window {
      start_time = "2024-01-01T02:00:00Z"
      end_time   = "2024-01-01T06:00:00Z"
      recurrence = "FREQ=WEEKLY;BYDAY=SA"
    }
  }

  release_channel {
    channel = "STABLE"
  }

  lifecycle {
    ignore_changes = [node_config]
  }
}

# ── Node Pools ────────────────────────────────────────────────
resource "google_container_node_pool" "general" {
  name     = "nextroof-general"
  cluster  = google_container_cluster.primary.name
  location = var.primary_region

  initial_node_count = 3
  autoscaling {
    min_node_count = 3
    max_node_count = 20
  }

  management {
    auto_repair  = true
    auto_upgrade = true
  }

  node_config {
    preemptible  = false
    machine_type = "n2-standard-4"
    disk_size_gb = 100
    disk_type    = "pd-ssd"
    image_type   = "COS_CONTAINERD"

    oauth_scopes = [
      "https://www.googleapis.com/auth/cloud-platform",
    ]

    workload_metadata_config {
      mode = "GKE_METADATA"
    }

    shielded_instance_config {
      enable_secure_boot          = true
      enable_integrity_monitoring = true
    }
  }
}

resource "google_container_node_pool" "ai_pool" {
  name     = "nextroof-ai"
  cluster  = google_container_cluster.primary.name
  location = var.primary_region

  initial_node_count = 1
  autoscaling {
    min_node_count = 1
    max_node_count = 5
  }

  node_config {
    machine_type = "n1-highmem-8"
    disk_size_gb = 200
    preemptible  = false
    image_type   = "COS_CONTAINERD"

    taint {
      key    = "workload"
      value  = "ai"
      effect = "NO_SCHEDULE"
    }

    labels = { workload = "ai" }
  }
}

# ── Cloud SQL (PostgreSQL) ────────────────────────────────────
resource "google_sql_database_instance" "primary" {
  name             = "nextroof-postgres-primary"
  region           = var.primary_region
  database_version = "POSTGRES_16"
  deletion_protection = true

  settings {
    tier              = "db-custom-8-32768"
    availability_type = "REGIONAL"
    disk_size         = 500
    disk_type         = "PD_SSD"
    disk_autoresize   = true

    backup_configuration {
      enabled                        = true
      start_time                     = "03:00"
      point_in_time_recovery_enabled = true
      backup_retention_settings {
        retained_backups = 30
      }
    }

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.nextroof_vpc.id
      require_ssl     = true
    }

    database_flags {
      name  = "max_connections"
      value = "500"
    }
    database_flags {
      name  = "shared_buffers"
      value = "2048"
    }
    database_flags {
      name  = "log_min_duration_statement"
      value = "500"
    }
    database_flags {
      name  = "pg_stat_statements.track"
      value = "all"
    }

    insights_config {
      query_insights_enabled  = true
      record_application_tags = true
      record_client_address   = false
    }

    maintenance_window {
      day  = 7  # Sunday
      hour = 3
    }
  }
}

resource "google_sql_database_instance" "replica" {
  name                 = "nextroof-postgres-replica"
  region               = var.secondary_region
  database_version     = "POSTGRES_16"
  master_instance_name = google_sql_database_instance.primary.name
  deletion_protection  = true

  settings {
    tier              = "db-custom-4-16384"
    availability_type = "ZONAL"
    disk_size         = 200
    disk_type         = "PD_SSD"

    ip_configuration {
      ipv4_enabled    = false
      private_network = google_compute_network.nextroof_vpc.id
      require_ssl     = true
    }
  }

  replica_configuration {
    failover_target = false
  }
}

# ── Redis (Memorystore) ───────────────────────────────────────
resource "google_redis_instance" "primary" {
  name           = "nextroof-redis"
  memory_size_gb = 8
  region         = var.primary_region
  tier           = "STANDARD_HA"
  redis_version  = "REDIS_7_0"
  auth_enabled   = true
  transit_encryption_mode = "SERVER_AUTHENTICATION"

  authorized_network = google_compute_network.nextroof_vpc.id

  maintenance_policy {
    weekly_maintenance_window {
      day = "SUNDAY"
      start_time { hours = 3; minutes = 0 }
    }
  }
}

# ── Elasticsearch (via GCE or Cloud) ─────────────────────────
resource "google_compute_instance_template" "elasticsearch" {
  name_prefix  = "nextroof-es-"
  machine_type = "n2-highmem-4"
  region       = var.primary_region

  disk {
    source_image = "debian-cloud/debian-12"
    disk_size_gb = 500
    disk_type    = "pd-ssd"
  }

  network_interface {
    network    = google_compute_network.nextroof_vpc.name
    subnetwork = google_compute_subnetwork.primary.name
  }

  metadata_startup_script = <<-EOT
    #!/bin/bash
    apt-get update && apt-get install -y elasticsearch
    systemctl enable elasticsearch
    systemctl start elasticsearch
  EOT

  service_account {
    email  = google_service_account.nextroof_sa.email
    scopes = ["cloud-platform"]
  }

  lifecycle {
    create_before_destroy = true
  }
}

# ── Cloud Storage (for MinIO replacement) ────────────────────
resource "google_storage_bucket" "documents" {
  name     = "nextroof-documents-${var.project_id}"
  location = "EU"
  project  = var.project_id

  uniform_bucket_level_access = true
  public_access_prevention    = "enforced"

  versioning {
    enabled = true
  }

  encryption {
    default_kms_key_name = google_kms_crypto_key.nextroof_key.id
  }

  lifecycle_rule {
    condition { age = 365 }
    action    { type = "SetStorageClass"; storage_class = "NEARLINE" }
  }

  lifecycle_rule {
    condition { age = 2555 } # 7 years (legal requirement)
    action    { type = "Delete" }
  }

  cors {
    origin          = ["https://nextroof.co.uk", "https://app.nextroof.co.uk"]
    method          = ["GET", "HEAD"]
    response_header = ["Content-Type", "Content-Disposition"]
    max_age_seconds = 3600
  }
}

resource "google_storage_bucket" "media" {
  name     = "nextroof-media-${var.project_id}"
  location = "EU"
  project  = var.project_id

  uniform_bucket_level_access = true

  cdn_policy {
    cache_mode        = "CACHE_ALL_STATIC"
    client_ttl        = 86400
    default_ttl       = 86400
    max_ttl           = 604800
  }
}

# ── KMS ───────────────────────────────────────────────────────
resource "google_kms_key_ring" "nextroof" {
  name     = "nextroof-keyring"
  location = var.primary_region
}

resource "google_kms_crypto_key" "nextroof_key" {
  name            = "nextroof-encryption-key"
  key_ring        = google_kms_key_ring.nextroof.id
  rotation_period = "7776000s" # 90 days

  lifecycle {
    prevent_destroy = true
  }
}

# ── Service Accounts ──────────────────────────────────────────
resource "google_service_account" "nextroof_sa" {
  account_id   = "nextroof-backend"
  display_name = "NextRoof Backend Service Account"
}

resource "google_project_iam_member" "cloudsql" {
  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${google_service_account.nextroof_sa.email}"
}

resource "google_project_iam_member" "storage" {
  project = var.project_id
  role    = "roles/storage.objectAdmin"
  member  = "serviceAccount:${google_service_account.nextroof_sa.email}"
}

resource "google_project_iam_member" "kms" {
  project = var.project_id
  role    = "roles/cloudkms.cryptoKeyEncrypterDecrypter"
  member  = "serviceAccount:${google_service_account.nextroof_sa.email}"
}

# ── Pub/Sub (Kafka backup) ────────────────────────────────────
resource "google_pubsub_topic" "property_events" {
  name = "nextroof-property-events"
  message_retention_duration = "604800s" # 7 days
}

resource "google_pubsub_topic" "payment_events" {
  name = "nextroof-payment-events"
  message_retention_duration = "2592000s" # 30 days
}

# ── Cloud Armor (WAF) ────────────────────────────────────────
resource "google_compute_security_policy" "nextroof_waf" {
  name = "nextroof-waf"

  rule {
    action   = "rate_based_ban"
    priority = 1000
    match {
      versioned_expr = "SRC_IPS_V1"
      config { src_ip_ranges = ["*"] }
    }
    rate_limit_options {
      rate_limit_threshold { count = 1000; interval_sec = 60 }
      ban_duration_sec = 300
      enforce_on_key   = "IP"
    }
    description = "Rate limiting rule"
  }

  rule {
    action   = "deny(403)"
    priority = 900
    match {
      expr {
        expression = "evaluatePreconfiguredWaf('sqli-v33-stable', {'sensitivity': 1})"
      }
    }
    description = "SQL injection protection"
  }

  rule {
    action   = "deny(403)"
    priority = 901
    match {
      expr {
        expression = "evaluatePreconfiguredWaf('xss-v33-stable', {'sensitivity': 1})"
      }
    }
    description = "XSS protection"
  }

  rule {
    action   = "allow"
    priority = 2147483647
    match {
      versioned_expr = "SRC_IPS_V1"
      config { src_ip_ranges = ["*"] }
    }
    description = "Default allow"
  }
}

# ── Outputs ───────────────────────────────────────────────────
output "cluster_name"        { value = google_container_cluster.primary.name }
output "cluster_endpoint"    { value = google_container_cluster.primary.endpoint }
output "postgres_ip"         { value = google_sql_database_instance.primary.private_ip_address }
output "redis_host"          { value = google_redis_instance.primary.host }
output "documents_bucket"    { value = google_storage_bucket.documents.name }
output "media_bucket"        { value = google_storage_bucket.media.name }
output "kms_key_id"          { value = google_kms_crypto_key.nextroof_key.id }
