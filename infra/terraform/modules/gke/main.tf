/**
 * NextRoof GKE Module
 * Private GKE Standard cluster with:
 * - Workload Identity (no service account keys on nodes)
 * - Shielded nodes (secure boot, vTPM, integrity monitoring)
 * - Binary Authorization (only signed images from Artifact Registry)
 * - Dataplane V2 (eBPF networking, network policies)
 * - Separate node pools: system, backend, frontend
 */

terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 5.0" }
  }
}

# ── Variables ─────────────────────────────────────────────────

variable "project_id"           { type = string }
variable "region"               { type = string }
variable "zones"                { type = list(string) }
variable "cluster_name"         { type = string    default = "nextroof-gke" }
variable "network_id"           { type = string }
variable "subnet_name"          { type = string }
variable "pods_range_name"      { type = string }
variable "services_range_name"  { type = string }
variable "master_ipv4_cidr"     { type = string    default = "172.16.0.32/28" }
variable "k8s_version"          { type = string    default = "1.30" }

variable "backend_machine_type"  { type = string   default = "n2-standard-4" }
variable "frontend_machine_type" { type = string   default = "e2-standard-2" }
variable "system_machine_type"   { type = string   default = "e2-standard-2" }

variable "backend_min_nodes"   { type = number     default = 2 }
variable "backend_max_nodes"   { type = number     default = 20 }
variable "frontend_min_nodes"  { type = number     default = 2 }
variable "frontend_max_nodes"  { type = number     default = 10 }

variable "environment" { type = string default = "production" }

# ── GKE Cluster ───────────────────────────────────────────────

resource "google_container_cluster" "main" {
  name     = var.cluster_name
  location = var.region
  project  = var.project_id

  # We manage node pools separately
  remove_default_node_pool = true
  initial_node_count       = 1

  network    = var.network_id
  subnetwork = var.subnet_name

  min_master_version = var.k8s_version

  # Private cluster — no public node IPs
  private_cluster_config {
    enable_private_nodes    = true
    enable_private_endpoint = false   # Allow kubectl from authorised networks
    master_ipv4_cidr_block  = var.master_ipv4_cidr

    master_global_access_config { enabled = true }
  }

  # IP allocation (alias IPs)
  ip_allocation_policy {
    cluster_secondary_range_name  = var.pods_range_name
    services_secondary_range_name = var.services_range_name
  }

  # Workload Identity — pods get GCP IAM identities without key files
  workload_identity_config {
    workload_pool = "${var.project_id}.svc.id.goog"
  }

  # Dataplane V2 — eBPF for network policies and observability
  datapath_provider = "ADVANCED_DATAPATH"

  network_policy { enabled = true }

  # Binary Authorization — only signed images can run
  binary_authorization {
    evaluation_mode = "PROJECT_SINGLETON_POLICY_ENFORCE"
  }

  # Shielded nodes for supply chain security
  enable_shielded_nodes = true

  # Logging and monitoring
  logging_service    = "logging.googleapis.com/kubernetes"
  monitoring_service = "monitoring.googleapis.com/kubernetes"

  monitoring_config {
    enable_components = ["SYSTEM_COMPONENTS", "WORKLOADS", "APISERVER", "CONTROLLER_MANAGER", "SCHEDULER"]
    managed_prometheus { enabled = true }
  }

  logging_config {
    enable_components = ["SYSTEM_COMPONENTS", "WORKLOADS", "API_SERVER"]
  }

  # Addons
  addons_config {
    http_load_balancing         { disabled = false }
    horizontal_pod_autoscaling  { disabled = false }
    gce_persistent_disk_csi_driver_config { enabled = true }
    gcs_fuse_csi_driver_config  { enabled = true }
    config_connector_config     { enabled = false } # not needed
  }

  # Cluster maintenance window — Sunday 02:00 UTC
  maintenance_policy {
    recurring_window {
      start_time = "2024-01-07T02:00:00Z"
      end_time   = "2024-01-07T06:00:00Z"
      recurrence = "FREQ=WEEKLY;BYDAY=SU"
    }
  }

  lifecycle { ignore_changes = [initial_node_count] }
}

# ── Node Pool: System (Kafka, Redis, ES operators) ────────────

resource "google_container_node_pool" "system" {
  name       = "system-pool"
  location   = var.region
  cluster    = google_container_cluster.main.name
  project    = var.project_id

  node_count = 2

  node_config {
    machine_type = var.system_machine_type
    disk_size_gb = 100
    disk_type    = "pd-ssd"
    image_type   = "COS_CONTAINERD"

    shielded_instance_config {
      enable_secure_boot          = true
      enable_integrity_monitoring = true
    }

    workload_metadata_config { mode = "GKE_METADATA" }

    oauth_scopes = [
      "https://www.googleapis.com/auth/cloud-platform",
    ]

    labels = { role = "system", environment = var.environment }
    taint  = [{ key = "role", value = "system", effect = "NO_SCHEDULE" }]
  }

  management {
    auto_repair  = true
    auto_upgrade = true
  }

  upgrade_settings {
    strategy        = "SURGE"
    max_surge       = 1
    max_unavailable = 0
  }
}

# ── Node Pool: Backend (NestJS API services) ─────────────────

resource "google_container_node_pool" "backend" {
  name     = "backend-pool"
  location = var.region
  cluster  = google_container_cluster.main.name
  project  = var.project_id

  autoscaling {
    min_node_count = var.backend_min_nodes
    max_node_count = var.backend_max_nodes
  }

  node_config {
    machine_type = var.backend_machine_type
    disk_size_gb = 50
    disk_type    = "pd-ssd"
    image_type   = "COS_CONTAINERD"

    shielded_instance_config {
      enable_secure_boot          = true
      enable_integrity_monitoring = true
    }

    workload_metadata_config { mode = "GKE_METADATA" }

    oauth_scopes = ["https://www.googleapis.com/auth/cloud-platform"]

    labels = { role = "backend", environment = var.environment }
    taint  = [{ key = "role", value = "backend", effect = "NO_SCHEDULE" }]
  }

  management { auto_repair = true; auto_upgrade = true }

  upgrade_settings {
    strategy        = "SURGE"
    max_surge       = 2
    max_unavailable = 0
  }
}

# ── Node Pool: Frontend (Next.js SSR) ─────────────────────────

resource "google_container_node_pool" "frontend" {
  name     = "frontend-pool"
  location = var.region
  cluster  = google_container_cluster.main.name
  project  = var.project_id

  autoscaling {
    min_node_count = var.frontend_min_nodes
    max_node_count = var.frontend_max_nodes
  }

  node_config {
    machine_type = var.frontend_machine_type
    disk_size_gb = 30
    disk_type    = "pd-balanced"
    image_type   = "COS_CONTAINERD"

    shielded_instance_config {
      enable_secure_boot          = true
      enable_integrity_monitoring = true
    }

    workload_metadata_config { mode = "GKE_METADATA" }
    oauth_scopes = ["https://www.googleapis.com/auth/cloud-platform"]
    labels = { role = "frontend", environment = var.environment }
  }

  management { auto_repair = true; auto_upgrade = true }

  upgrade_settings { max_surge = 2; max_unavailable = 0 }
}

# ── Outputs ───────────────────────────────────────────────────

output "cluster_name"      { value = google_container_cluster.main.name }
output "cluster_endpoint"  { value = google_container_cluster.main.endpoint }
output "cluster_ca_cert"   { value = google_container_cluster.main.master_auth[0].cluster_ca_certificate; sensitive = true }
output "workload_pool"     { value = google_container_cluster.main.workload_identity_config[0].workload_pool }
