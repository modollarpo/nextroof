/**
 * NextRoof VPC Module
 * Creates a private, GKE-ready VPC with secondary ranges, Cloud NAT, and
 * hardened firewall rules suitable for a PCI-DSS / FCA compliant environment.
 */

terraform {
  required_providers {
    google = { source = "hashicorp/google", version = "~> 5.0" }
  }
}

# ── Variables ─────────────────────────────────────────────────

variable "project_id"    { type = string }
variable "region"        { type = string }
variable "network_name"  { type = string    default = "nextroof-vpc" }
variable "subnet_cidr"   { type = string    default = "10.0.0.0/20" }
variable "pods_cidr"     { type = string    default = "10.100.0.0/16" }
variable "services_cidr" { type = string    default = "10.200.0.0/16" }
variable "environment"   { type = string    default = "production" }

# ── VPC Network ───────────────────────────────────────────────

resource "google_compute_network" "main" {
  name                    = var.network_name
  auto_create_subnetworks = false
  routing_mode            = "REGIONAL"
  project                 = var.project_id

  description = "NextRoof ${var.environment} VPC — private, GKE-optimised"
}

# ── Subnet with secondary ranges (GKE pods + services) ────────

resource "google_compute_subnetwork" "main" {
  name          = "${var.network_name}-subnet"
  ip_cidr_range = var.subnet_cidr
  region        = var.region
  network       = google_compute_network.main.id
  project       = var.project_id

  # Enable private Google access so pods can reach GCP APIs without public IPs
  private_ip_google_access = true

  # VPC flow logs for security audit compliance (PCI DSS requirement 10.6)
  log_config {
    aggregation_interval = "INTERVAL_5_SEC"
    flow_sampling        = 0.5
    metadata             = "INCLUDE_ALL_METADATA"
  }

  secondary_ip_range {
    range_name    = "gke-pods"
    ip_cidr_range = var.pods_cidr
  }

  secondary_ip_range {
    range_name    = "gke-services"
    ip_cidr_range = var.services_cidr
  }
}

# ── Cloud Router + NAT (for private nodes to reach internet) ──

resource "google_compute_router" "main" {
  name    = "${var.network_name}-router"
  region  = var.region
  network = google_compute_network.main.id
  project = var.project_id
}

resource "google_compute_router_nat" "main" {
  name                               = "${var.network_name}-nat"
  router                             = google_compute_router.main.name
  region                             = var.region
  project                            = var.project_id
  nat_ip_allocate_option             = "AUTO_ONLY"
  source_subnetwork_ip_ranges_to_nat = "ALL_SUBNETWORKS_ALL_IP_RANGES"

  log_config {
    enable = true
    filter = "ERRORS_ONLY"
  }
}

# ── Firewall Rules ─────────────────────────────────────────────

# Allow internal traffic (pod-to-pod, service-to-service)
resource "google_compute_firewall" "allow_internal" {
  name    = "${var.network_name}-allow-internal"
  network = google_compute_network.main.id
  project = var.project_id

  direction = "INGRESS"
  priority  = 1000

  allow { protocol = "tcp" }
  allow { protocol = "udp" }
  allow { protocol = "icmp" }

  source_ranges = [var.subnet_cidr, var.pods_cidr, var.services_cidr]
  description   = "Allow all internal traffic between nodes, pods, and services"
}

# Allow GKE health checks from Google load balancers
resource "google_compute_firewall" "allow_lb_health_checks" {
  name    = "${var.network_name}-allow-lb-healthchecks"
  network = google_compute_network.main.id
  project = var.project_id

  direction = "INGRESS"
  priority  = 1000

  allow { protocol = "tcp" }

  # Google's LB health check IP ranges
  source_ranges = ["130.211.0.0/22", "35.191.0.0/16"]
  target_tags   = ["gke-node"]
  description   = "Allow GCP load balancer health check probes"
}

# Allow GKE master to communicate with nodes (webhooks, API)
resource "google_compute_firewall" "allow_master_to_nodes" {
  name    = "${var.network_name}-allow-master-nodes"
  network = google_compute_network.main.id
  project = var.project_id

  direction = "INGRESS"
  priority  = 1000

  allow { protocol = "tcp"; ports = ["443", "10250", "8443"] }

  source_ranges = ["172.16.0.32/28"] # GKE master CIDR
  target_tags   = ["gke-node"]
  description   = "Allow GKE control plane to communicate with worker nodes"
}

# Deny all other ingress (default deny)
resource "google_compute_firewall" "deny_all_ingress" {
  name    = "${var.network_name}-deny-all-ingress"
  network = google_compute_network.main.id
  project = var.project_id

  direction = "INGRESS"
  priority  = 65534

  deny { protocol = "all" }
  source_ranges = ["0.0.0.0/0"]
  description   = "Default deny all ingress — explicit allow rules take priority"
}

# ── Outputs ───────────────────────────────────────────────────

output "network_id"        { value = google_compute_network.main.id }
output "network_name"      { value = google_compute_network.main.name }
output "network_self_link" { value = google_compute_network.main.self_link }
output "subnet_name"       { value = google_compute_subnetwork.main.name }
output "subnet_self_link"  { value = google_compute_subnetwork.main.self_link }
output "pods_range_name"   { value = "gke-pods" }
output "services_range_name" { value = "gke-services" }
output "router_name"       { value = google_compute_router.main.name }
