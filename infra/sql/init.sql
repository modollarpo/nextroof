-- ============================================================
--  NextRoof Enterprise — Master Database Schema v3.0
--  PostgreSQL 16 + PostGIS + pgcrypto
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";
CREATE EXTENSION IF NOT EXISTS "tablefunc";

-- ============================================================
-- SCHEMA ORGANISATION
-- ============================================================
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS crm;
CREATE SCHEMA IF NOT EXISTS portal;
CREATE SCHEMA IF NOT EXISTS tenancy;
CREATE SCHEMA IF NOT EXISTS payments;
CREATE SCHEMA IF NOT EXISTS contracts;
CREATE SCHEMA IF NOT EXISTS kiki;
CREATE SCHEMA IF NOT EXISTS region;
CREATE SCHEMA IF NOT EXISTS contractors;
CREATE SCHEMA IF NOT EXISTS marketplace;
CREATE SCHEMA IF NOT EXISTS audit;

-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE auth.user_role AS ENUM (
  'super_admin','admin','agent','landlord','tenant','buyer','contractor','partner'
);
CREATE TYPE auth.kyc_status AS ENUM (
  'not_started','pending','in_review','approved','rejected','expired'
);
CREATE TYPE crm.lead_stage AS ENUM (
  'new','contacted','qualified','proposal','negotiation','won','lost','dormant'
);
CREATE TYPE crm.property_status AS ENUM (
  'draft','pending_kyc','ready','published','under_offer',
  'sold','let','withdrawn','archived'
);
CREATE TYPE crm.property_type AS ENUM (
  'detached','semi_detached','terraced','flat','bungalow',
  'studio','hmo','commercial','new_build','land','overseas'
);
CREATE TYPE crm.tenure_type AS ENUM ('freehold','leasehold','share_of_freehold','commonhold');
CREATE TYPE crm.listing_type AS ENUM ('sale','lettings','commercial','new_build','overseas');
CREATE TYPE tenancy.tenancy_status AS ENUM (
  'application','referencing','offer_made','offer_accepted',
  'signing','active','notice_given','expired','ended','disputed'
);
CREATE TYPE tenancy.rent_cycle AS ENUM (
  'weekly','fortnightly','monthly','quarterly','annually'
);
CREATE TYPE payments.wallet_owner_type AS ENUM (
  'tenant','landlord','agency','contractor','platform'
);
CREATE TYPE payments.tx_type AS ENUM (
  'rent','deposit','deposit_release','management_fee','maintenance',
  'refund','topup','withdrawal','transfer','escrow_hold','escrow_release',
  'penalty','subscription','virtual_card_spend'
);
CREATE TYPE payments.tx_status AS ENUM (
  'pending','processing','settled','failed','refunded','disputed','cancelled'
);
CREATE TYPE payments.psp AS ENUM (
  'stripe','paystack','flutterwave','mpesa','open_banking','faster_payments',
  'direct_debit','bacs','ach','paypal','sepa','sepa_instant','npp','bpay',
  'ussd','qr','crypto','manual'
);
CREATE TYPE contracts.contract_status AS ENUM (
  'draft','pending_signatures','partially_signed','executed',
  'expired','terminated','disputed'
);
CREATE TYPE contracts.signature_status AS ENUM (
  'pending','viewed','signed','declined','expired'
);
CREATE TYPE contractors.job_status AS ENUM (
  'created','assigned','accepted','in_progress','on_hold',
  'completed','verified','paid','cancelled','disputed'
);
CREATE TYPE kiki.prediction_type AS ENUM (
  'property_valuation','rent_price','lead_score','offer_probability',
  'arrears_risk','maintenance_risk','fraud_score','market_trend'
);

-- ============================================================
-- AUTH SCHEMA
-- ============================================================
CREATE TABLE auth.agencies (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name              VARCHAR(255) NOT NULL,
  slug              VARCHAR(100) UNIQUE NOT NULL,
  plan              VARCHAR(50) NOT NULL DEFAULT 'starter',
  region_codes      CHAR(2)[] NOT NULL DEFAULT '{GB}',
  kiki_enabled      BOOLEAN NOT NULL DEFAULT FALSE,
  blockchain_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  marketplace_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  logo_url          TEXT,
  brand_color       CHAR(6),
  settings          JSONB NOT NULL DEFAULT '{}',
  subscription_ends_at TIMESTAMPTZ,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE auth.users (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id         UUID REFERENCES auth.agencies(id) ON DELETE SET NULL,
  email             VARCHAR(320) UNIQUE NOT NULL,
  email_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  phone             VARCHAR(30),
  phone_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  password_hash     TEXT,                          -- null for OAuth users
  role              auth.user_role NOT NULL DEFAULT 'tenant',
  kyc_status        auth.kyc_status NOT NULL DEFAULT 'not_started',
  kyc_data          JSONB,                         -- encrypted KYC payload
  mfa_secret        TEXT,                          -- TOTP secret (encrypted)
  mfa_enabled       BOOLEAN NOT NULL DEFAULT FALSE,
  webauthn_creds    JSONB,                         -- FIDO2 credentials
  first_name        VARCHAR(100),
  last_name         VARCHAR(100),
  avatar_url        TEXT,
  timezone          VARCHAR(50) NOT NULL DEFAULT 'UTC',
  locale            VARCHAR(10) NOT NULL DEFAULT 'en-GB',
  preferred_currency CHAR(3) NOT NULL DEFAULT 'GBP',
  region_code       CHAR(2) NOT NULL DEFAULT 'GB',
  metadata          JSONB NOT NULL DEFAULT '{}',
  last_login_at     TIMESTAMPTZ,
  login_count       INT NOT NULL DEFAULT 0,
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE auth.refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL,
  device_info JSONB,
  ip_address  INET,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE auth.oauth_accounts (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider     VARCHAR(50) NOT NULL,
  provider_id  VARCHAR(255) NOT NULL,
  access_token TEXT,
  refresh_token TEXT,
  expires_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(provider, provider_id)
);

CREATE TABLE auth.api_keys (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id    UUID REFERENCES auth.agencies(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name         VARCHAR(100) NOT NULL,
  key_hash     TEXT NOT NULL UNIQUE,
  key_prefix   CHAR(8) NOT NULL,
  scopes       TEXT[] NOT NULL DEFAULT '{}',
  rate_limit   INT NOT NULL DEFAULT 1000,
  last_used_at TIMESTAMPTZ,
  expires_at   TIMESTAMPTZ,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- CRM SCHEMA
-- ============================================================
CREATE TABLE crm.agents (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id) ON DELETE CASCADE,
  employee_id     VARCHAR(50),
  title           VARCHAR(50),
  bio             TEXT,
  specialisms     TEXT[] DEFAULT '{}',
  region_codes    CHAR(2)[] NOT NULL DEFAULT '{GB}',
  calendar_link   TEXT,
  kpi_score       NUMERIC(5,2) DEFAULT 0,
  active_leads    INT DEFAULT 0,
  closed_deals_ytd INT DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.clients (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  first_name      VARCHAR(100) NOT NULL,
  last_name       VARCHAR(100) NOT NULL,
  email           VARCHAR(320),
  phone           VARCHAR(30),
  nationality     CHAR(2),
  kyc_status      auth.kyc_status NOT NULL DEFAULT 'not_started',
  kyc_tier        SMALLINT NOT NULL DEFAULT 0,
  annual_income   NUMERIC(14,2),
  income_currency CHAR(3) DEFAULT 'GBP',
  max_budget      NUMERIC(14,2),
  preferred_areas TEXT[],
  preferences     JSONB NOT NULL DEFAULT '{}',
  source          VARCHAR(50),
  notes           TEXT,
  tags            TEXT[] DEFAULT '{}',
  do_not_contact  BOOLEAN NOT NULL DEFAULT FALSE,
  gdpr_consent    BOOLEAN NOT NULL DEFAULT FALSE,
  gdpr_consent_at TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.properties (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id           UUID NOT NULL REFERENCES auth.agencies(id),
  agent_id            UUID REFERENCES crm.agents(id) ON DELETE SET NULL,
  landlord_id         UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  external_ref        VARCHAR(50),
  status              crm.property_status NOT NULL DEFAULT 'draft',
  listing_type        crm.listing_type NOT NULL DEFAULT 'lettings',
  property_type       crm.property_type NOT NULL DEFAULT 'flat',
  tenure_type         crm.tenure_type,
  -- Address
  address_line1       VARCHAR(255) NOT NULL,
  address_line2       VARCHAR(255),
  city                VARCHAR(100) NOT NULL,
  county              VARCHAR(100),
  postcode            VARCHAR(15) NOT NULL,
  country_code        CHAR(2) NOT NULL DEFAULT 'GB',
  region_code         CHAR(2) NOT NULL DEFAULT 'GB',
  geo_point           GEOGRAPHY(POINT, 4326),
  -- Details
  bedrooms            SMALLINT,
  bathrooms           SMALLINT,
  reception_rooms     SMALLINT,
  floor_area_sqm      NUMERIC(8,2),
  floor_number        SMALLINT,
  total_floors        SMALLINT,
  year_built          SMALLINT,
  -- Pricing
  price               NUMERIC(14,2) NOT NULL,
  currency            CHAR(3) NOT NULL DEFAULT 'GBP',
  price_on_application BOOLEAN NOT NULL DEFAULT FALSE,
  service_charge      NUMERIC(10,2),
  ground_rent         NUMERIC(10,2),
  deposit_amount      NUMERIC(14,2),
  -- Features
  features            TEXT[] DEFAULT '{}',
  council_tax_band    CHAR(1),
  epc_rating          CHAR(1),
  epc_expires_at      DATE,
  -- AI / Content
  ai_description      TEXT,
  manual_description  TEXT,
  area_guide          TEXT,
  ai_valuation        NUMERIC(14,2),
  ai_valuation_conf   NUMERIC(4,3),
  ai_valuation_at     TIMESTAMPTZ,
  -- Media
  media_ids           UUID[] DEFAULT '{}',
  floor_plan_url      TEXT,
  virtual_tour_url    TEXT,
  -- Search
  es_index_id         VARCHAR(100),
  published_at        TIMESTAMPTZ,
  -- Blockchain
  blockchain_hash     VARCHAR(128),
  ownership_verified  BOOLEAN NOT NULL DEFAULT FALSE,
  -- Meta
  views_count         INT NOT NULL DEFAULT 0,
  saves_count         INT NOT NULL DEFAULT 0,
  enquiries_count     INT NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.leads (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  agent_id        UUID REFERENCES crm.agents(id) ON DELETE SET NULL,
  client_id       UUID REFERENCES crm.clients(id) ON DELETE SET NULL,
  property_id     UUID REFERENCES crm.properties(id) ON DELETE SET NULL,
  stage           crm.lead_stage NOT NULL DEFAULT 'new',
  source          VARCHAR(50),
  source_ref      VARCHAR(100),
  ai_score        NUMERIC(5,2),
  ai_score_reason TEXT,
  ai_scored_at    TIMESTAMPTZ,
  budget_min      NUMERIC(14,2),
  budget_max      NUMERIC(14,2),
  notes           TEXT,
  next_action     TEXT,
  next_action_at  TIMESTAMPTZ,
  won_at          TIMESTAMPTZ,
  lost_at         TIMESTAMPTZ,
  lost_reason     VARCHAR(100),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.viewings (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  property_id     UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  agent_id        UUID REFERENCES crm.agents(id) ON DELETE SET NULL,
  client_id       UUID NOT NULL REFERENCES crm.clients(id) ON DELETE CASCADE,
  lead_id         UUID REFERENCES crm.leads(id) ON DELETE SET NULL,
  scheduled_at    TIMESTAMPTZ NOT NULL,
  duration_mins   SMALLINT NOT NULL DEFAULT 30,
  type            VARCHAR(20) NOT NULL DEFAULT 'in_person',
  status          VARCHAR(20) NOT NULL DEFAULT 'scheduled',
  notes           TEXT,
  feedback        TEXT,
  ai_feedback     TEXT,
  outcome         VARCHAR(20),
  calendar_event_id TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.offers (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id         UUID NOT NULL REFERENCES auth.agencies(id),
  property_id       UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  client_id         UUID NOT NULL REFERENCES crm.clients(id) ON DELETE CASCADE,
  agent_id          UUID REFERENCES crm.agents(id) ON DELETE SET NULL,
  lead_id           UUID REFERENCES crm.leads(id) ON DELETE SET NULL,
  amount            NUMERIC(14,2) NOT NULL,
  currency          CHAR(3) NOT NULL DEFAULT 'GBP',
  type              VARCHAR(20) NOT NULL DEFAULT 'purchase',
  status            VARCHAR(20) NOT NULL DEFAULT 'submitted',
  ai_score          NUMERIC(5,2),
  ai_accept_prob    NUMERIC(4,3),
  conditions        TEXT[],
  notes             TEXT,
  counter_amount    NUMERIC(14,2),
  accepted_at       TIMESTAMPTZ,
  rejected_at       TIMESTAMPTZ,
  withdrawn_at      TIMESTAMPTZ,
  expires_at        TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.sale_progressions (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id         UUID NOT NULL REFERENCES auth.agencies(id),
  property_id       UUID NOT NULL REFERENCES crm.properties(id),
  offer_id          UUID REFERENCES crm.offers(id),
  buyer_id          UUID NOT NULL REFERENCES crm.clients(id),
  seller_id         UUID REFERENCES auth.users(id),
  current_milestone VARCHAR(50) NOT NULL DEFAULT 'offer_accepted',
  milestones        JSONB NOT NULL DEFAULT '[]',
  solicitor_buyer   JSONB,
  solicitor_seller  JSONB,
  surveyor          JSONB,
  mortgage_ref      VARCHAR(100),
  chain_above       UUID REFERENCES crm.sale_progressions(id),
  chain_below       UUID REFERENCES crm.sale_progressions(id),
  exchange_date     DATE,
  completion_date   DATE,
  completed_at      TIMESTAMPTZ,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.communications (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id     UUID NOT NULL REFERENCES auth.agencies(id),
  thread_id     UUID,
  sender_id     UUID REFERENCES auth.users(id),
  recipient_id  UUID REFERENCES auth.users(id),
  client_id     UUID REFERENCES crm.clients(id),
  property_id   UUID REFERENCES crm.properties(id),
  lead_id       UUID REFERENCES crm.leads(id),
  channel       VARCHAR(20) NOT NULL,
  direction     VARCHAR(10) NOT NULL DEFAULT 'outbound',
  subject       TEXT,
  body          TEXT NOT NULL,
  ai_drafted    BOOLEAN NOT NULL DEFAULT FALSE,
  ai_model      VARCHAR(50),
  status        VARCHAR(20) NOT NULL DEFAULT 'sent',
  read_at       TIMESTAMPTZ,
  external_id   VARCHAR(255),
  metadata      JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE crm.media (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id     UUID NOT NULL REFERENCES auth.agencies(id),
  property_id   UUID REFERENCES crm.properties(id) ON DELETE CASCADE,
  uploader_id   UUID REFERENCES auth.users(id),
  type          VARCHAR(20) NOT NULL,
  filename      VARCHAR(255) NOT NULL,
  mime_type     VARCHAR(100) NOT NULL,
  size_bytes    BIGINT,
  storage_path  TEXT NOT NULL,
  cdn_url       TEXT,
  width         INT,
  height        INT,
  duration_secs NUMERIC(8,2),
  sort_order    SMALLINT NOT NULL DEFAULT 0,
  is_primary    BOOLEAN NOT NULL DEFAULT FALSE,
  ai_tags       TEXT[],
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PORTAL SCHEMA (saved searches, alerts)
-- ============================================================
CREATE TABLE portal.saved_searches (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          VARCHAR(100),
  filters       JSONB NOT NULL,
  region_code   CHAR(2) NOT NULL DEFAULT 'GB',
  alert_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  alert_freq    VARCHAR(20) NOT NULL DEFAULT 'instant',
  last_run_at   TIMESTAMPTZ,
  result_count  INT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE portal.saved_properties (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id  UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, property_id)
);

CREATE TABLE portal.property_views (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id  UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id   VARCHAR(100),
  ip_address   INET,
  user_agent   TEXT,
  source       VARCHAR(50),
  duration_secs SMALLINT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TENANCY SCHEMA
-- ============================================================
CREATE TABLE tenancy.tenancies (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id           UUID NOT NULL REFERENCES auth.agencies(id),
  property_id         UUID NOT NULL REFERENCES crm.properties(id),
  landlord_id         UUID NOT NULL REFERENCES auth.users(id),
  agent_id            UUID REFERENCES crm.agents(id) ON DELETE SET NULL,
  status              tenancy.tenancy_status NOT NULL DEFAULT 'application',
  listing_type        crm.listing_type NOT NULL DEFAULT 'lettings',
  region_code         CHAR(2) NOT NULL DEFAULT 'GB',
  -- Terms
  rent_amount         NUMERIC(14,2) NOT NULL,
  rent_currency       CHAR(3) NOT NULL DEFAULT 'GBP',
  rent_cycle          tenancy.rent_cycle NOT NULL DEFAULT 'monthly',
  deposit_amount      NUMERIC(14,2),
  deposit_scheme      VARCHAR(50),
  deposit_ref         VARCHAR(100),
  -- Dates
  start_date          DATE NOT NULL,
  end_date            DATE,
  notice_period_days  SMALLINT,
  break_clause_date   DATE,
  -- Payment
  management_fee_pct  NUMERIC(5,2) DEFAULT 0,
  first_payment_due   DATE,
  next_payment_due    DATE,
  payment_day         SMALLINT,
  -- Wallets & Escrow
  escrow_wallet_id    UUID,
  -- Inventory
  inventory_url       TEXT,
  meter_reads         JSONB,
  keys_issued         SMALLINT DEFAULT 0,
  -- Linked
  contract_id         UUID,
  move_in_report_id   UUID,
  move_out_report_id  UUID,
  -- Meta
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tenancy.tenants (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenancy_id      UUID NOT NULL REFERENCES tenancy.tenancies(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_lead_tenant  BOOLEAN NOT NULL DEFAULT FALSE,
  guarantor_id    UUID REFERENCES auth.users(id),
  referencing_status VARCHAR(30) NOT NULL DEFAULT 'pending',
  referencing_ref VARCHAR(100),
  move_in_date    DATE,
  move_out_date   DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tenancy.rent_schedule (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenancy_id      UUID NOT NULL REFERENCES tenancy.tenancies(id) ON DELETE CASCADE,
  due_date        DATE NOT NULL,
  amount          NUMERIC(14,2) NOT NULL,
  currency        CHAR(3) NOT NULL DEFAULT 'GBP',
  status          VARCHAR(20) NOT NULL DEFAULT 'scheduled',
  payment_id      UUID,
  paid_at         TIMESTAMPTZ,
  late_fee        NUMERIC(10,2) DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tenancy.maintenance_requests (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenancy_id      UUID NOT NULL REFERENCES tenancy.tenancies(id) ON DELETE CASCADE,
  property_id     UUID NOT NULL REFERENCES crm.properties(id),
  raised_by       UUID NOT NULL REFERENCES auth.users(id),
  category        VARCHAR(50) NOT NULL,
  priority        VARCHAR(20) NOT NULL DEFAULT 'normal',
  title           VARCHAR(255) NOT NULL,
  description     TEXT NOT NULL,
  status          VARCHAR(30) NOT NULL DEFAULT 'open',
  ai_matched      BOOLEAN NOT NULL DEFAULT FALSE,
  ai_cost_estimate NUMERIC(10,2),
  ai_duration_hrs  NUMERIC(5,1),
  contractor_id   UUID,
  job_id          UUID,
  resolved_at     TIMESTAMPTZ,
  photos          TEXT[],
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- PAYMENTS SCHEMA
-- ============================================================
CREATE TABLE payments.wallets (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID REFERENCES auth.agencies(id),
  owner_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_type      payments.wallet_owner_type NOT NULL,
  balance         NUMERIC(18,6) NOT NULL DEFAULT 0,
  pending_in      NUMERIC(18,6) NOT NULL DEFAULT 0,
  pending_out     NUMERIC(18,6) NOT NULL DEFAULT 0,
  currency        CHAR(3) NOT NULL DEFAULT 'GBP',
  region_code     CHAR(2) NOT NULL DEFAULT 'GB',
  status          VARCHAR(20) NOT NULL DEFAULT 'active',
  frozen_reason   TEXT,
  daily_limit     NUMERIC(14,2),
  monthly_limit   NUMERIC(14,2),
  ledger_ref      VARCHAR(100) UNIQUE NOT NULL DEFAULT gen_random_uuid()::TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payments.transactions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID REFERENCES auth.agencies(id),
  wallet_id       UUID NOT NULL REFERENCES payments.wallets(id),
  counterparty_wallet_id UUID REFERENCES payments.wallets(id),
  tenancy_id      UUID REFERENCES tenancy.tenancies(id),
  type            payments.tx_type NOT NULL,
  direction       VARCHAR(10) NOT NULL,
  amount          NUMERIC(18,6) NOT NULL,
  fee             NUMERIC(18,6) NOT NULL DEFAULT 0,
  net_amount      NUMERIC(18,6) NOT NULL,
  currency        CHAR(3) NOT NULL DEFAULT 'GBP',
  fx_rate         NUMERIC(12,6),
  fx_from         CHAR(3),
  psp             payments.psp,
  psp_reference   VARCHAR(255),
  psp_metadata    JSONB,
  status          payments.tx_status NOT NULL DEFAULT 'pending',
  description     TEXT,
  region_code     CHAR(2) NOT NULL DEFAULT 'GB',
  ledger_entry_id VARCHAR(100),
  settled_at      TIMESTAMPTZ,
  failed_at       TIMESTAMPTZ,
  failure_reason  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payments.ledger_entries (
  id              BIGSERIAL PRIMARY KEY,
  wallet_id       UUID NOT NULL REFERENCES payments.wallets(id),
  transaction_id  UUID NOT NULL REFERENCES payments.transactions(id),
  entry_type      VARCHAR(10) NOT NULL,
  amount          NUMERIC(18,6) NOT NULL,
  balance_after   NUMERIC(18,6) NOT NULL,
  currency        CHAR(3) NOT NULL,
  description     TEXT,
  posted_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payments.escrow_accounts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID REFERENCES auth.agencies(id),
  tenancy_id      UUID REFERENCES tenancy.tenancies(id),
  type            VARCHAR(30) NOT NULL,
  amount          NUMERIC(14,2) NOT NULL,
  currency        CHAR(3) NOT NULL DEFAULT 'GBP',
  status          VARCHAR(20) NOT NULL DEFAULT 'held',
  smart_release_trigger VARCHAR(50),
  held_from       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  released_at     TIMESTAMPTZ,
  release_to_wallet_id UUID REFERENCES payments.wallets(id),
  dispute_id      UUID,
  blockchain_tx   VARCHAR(128),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payments.virtual_cards (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wallet_id       UUID NOT NULL REFERENCES payments.wallets(id),
  owner_id        UUID NOT NULL REFERENCES auth.users(id),
  type            VARCHAR(20) NOT NULL DEFAULT 'debit',
  last_four       CHAR(4) NOT NULL,
  expiry_month    SMALLINT NOT NULL,
  expiry_year     SMALLINT NOT NULL,
  encrypted_pan   TEXT NOT NULL,
  encrypted_cvv   TEXT NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'active',
  daily_limit     NUMERIC(14,2),
  monthly_limit   NUMERIC(14,2),
  spent_today     NUMERIC(14,2) NOT NULL DEFAULT 0,
  spent_month     NUMERIC(14,2) NOT NULL DEFAULT 0,
  mcc_whitelist   VARCHAR(4)[],
  mcc_blacklist   VARCHAR(4)[],
  merchant_whitelist TEXT[],
  tokenized_pan   TEXT,
  apple_pay_token TEXT,
  google_pay_token TEXT,
  is_campaign_card BOOLEAN NOT NULL DEFAULT FALSE,
  campaign_ref    VARCHAR(100),
  expires_at      TIMESTAMPTZ,
  frozen_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE payments.card_transactions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  card_id         UUID NOT NULL REFERENCES payments.virtual_cards(id),
  transaction_id  UUID REFERENCES payments.transactions(id),
  merchant_name   VARCHAR(255),
  merchant_id     VARCHAR(100),
  mcc             VARCHAR(4),
  amount          NUMERIC(14,2) NOT NULL,
  currency        CHAR(3) NOT NULL,
  status          VARCHAR(20) NOT NULL,
  fraud_score     NUMERIC(4,3),
  declined_reason TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- CONTRACTS SCHEMA
-- ============================================================
CREATE TABLE contracts.contracts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  tenancy_id      UUID REFERENCES tenancy.tenancies(id),
  property_id     UUID REFERENCES crm.properties(id),
  offer_id        UUID REFERENCES crm.offers(id),
  type            VARCHAR(50) NOT NULL,
  template_code   VARCHAR(50) NOT NULL,
  region_code     CHAR(2) NOT NULL DEFAULT 'GB',
  version         SMALLINT NOT NULL DEFAULT 1,
  status          contracts.contract_status NOT NULL DEFAULT 'draft',
  -- Parties
  parties         JSONB NOT NULL DEFAULT '[]',
  -- Content
  content_hash    VARCHAR(128) NOT NULL,
  content_url     TEXT NOT NULL,
  watermark_text  TEXT,
  -- Blockchain
  blockchain_tx   VARCHAR(128),
  blockchain_at   TIMESTAMPTZ,
  blockchain_block BIGINT,
  -- Dates
  effective_date  DATE,
  expiry_date     DATE,
  executed_at     TIMESTAMPTZ,
  terminated_at   TIMESTAMPTZ,
  -- Meta
  metadata        JSONB NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contracts.signatures (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contract_id     UUID NOT NULL REFERENCES contracts.contracts(id) ON DELETE CASCADE,
  party_user_id   UUID NOT NULL REFERENCES auth.users(id),
  party_role      VARCHAR(50) NOT NULL,
  status          contracts.signature_status NOT NULL DEFAULT 'pending',
  ip_address      INET,
  user_agent      TEXT,
  biometric_ref   VARCHAR(255),
  signed_hash     VARCHAR(128),
  signed_at       TIMESTAMPTZ,
  declined_at     TIMESTAMPTZ,
  decline_reason  TEXT,
  reminder_sent_at TIMESTAMPTZ,
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contracts.contract_versions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  contract_id     UUID NOT NULL REFERENCES contracts.contracts(id) ON DELETE CASCADE,
  version         SMALLINT NOT NULL,
  content_hash    VARCHAR(128) NOT NULL,
  content_url     TEXT NOT NULL,
  changed_by      UUID REFERENCES auth.users(id),
  change_summary  TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contracts.templates (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code            VARCHAR(50) UNIQUE NOT NULL,
  name            VARCHAR(200) NOT NULL,
  type            VARCHAR(50) NOT NULL,
  region_code     CHAR(2) NOT NULL,
  version         SMALLINT NOT NULL DEFAULT 1,
  content         TEXT NOT NULL,
  variables       JSONB NOT NULL DEFAULT '[]',
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from  DATE,
  effective_to    DATE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- KIKI AI SCHEMA
-- ============================================================
CREATE TABLE kiki.predictions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID REFERENCES auth.agencies(id),
  entity_type     VARCHAR(50) NOT NULL,
  entity_id       UUID NOT NULL,
  prediction_type kiki.prediction_type NOT NULL,
  model_name      VARCHAR(100) NOT NULL,
  model_version   VARCHAR(20) NOT NULL,
  score           NUMERIC(10,4),
  confidence      NUMERIC(4,3),
  features        JSONB NOT NULL DEFAULT '{}',
  explanation     JSONB,
  recommendation  TEXT,
  actioned        BOOLEAN NOT NULL DEFAULT FALSE,
  actioned_at     TIMESTAMPTZ,
  valid_until     TIMESTAMPTZ,
  region_code     CHAR(2),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kiki.fraud_alerts (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID REFERENCES auth.agencies(id),
  entity_type     VARCHAR(50) NOT NULL,
  entity_id       UUID NOT NULL,
  alert_type      VARCHAR(50) NOT NULL,
  severity        VARCHAR(20) NOT NULL DEFAULT 'medium',
  score           NUMERIC(4,3) NOT NULL,
  signals         JSONB NOT NULL DEFAULT '[]',
  status          VARCHAR(20) NOT NULL DEFAULT 'open',
  reviewed_by     UUID REFERENCES auth.users(id),
  reviewed_at     TIMESTAMPTZ,
  resolution      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kiki.content_generations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID REFERENCES auth.agencies(id),
  entity_type     VARCHAR(50) NOT NULL,
  entity_id       UUID NOT NULL,
  content_type    VARCHAR(50) NOT NULL,
  prompt          TEXT NOT NULL,
  output          TEXT NOT NULL,
  model           VARCHAR(50) NOT NULL,
  tokens_used     INT,
  approved        BOOLEAN,
  approved_by     UUID REFERENCES auth.users(id),
  approved_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE kiki.dynamic_prices (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  property_id     UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  suggested_price NUMERIC(14,2) NOT NULL,
  current_price   NUMERIC(14,2) NOT NULL,
  delta_pct       NUMERIC(6,3),
  reasoning       TEXT,
  market_data     JSONB,
  applied_at      TIMESTAMPTZ,
  valid_until     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- REGION SCHEMA
-- ============================================================
CREATE TABLE region.profiles (
  code                  CHAR(2) PRIMARY KEY,
  name                  VARCHAR(100) NOT NULL,
  currency              CHAR(3) NOT NULL,
  rent_cycles           TEXT[] NOT NULL,
  default_rent_cycle    tenancy.rent_cycle NOT NULL DEFAULT 'monthly',
  deposit_cap_weeks     NUMERIC(4,1),
  deposit_cap_months    NUMERIC(4,1),
  notice_period_days    SMALLINT NOT NULL DEFAULT 30,
  eviction_notice_days  SMALLINT,
  stamp_duty_rules      JSONB NOT NULL DEFAULT '{}',
  vat_rate              NUMERIC(5,4) NOT NULL DEFAULT 0,
  withholding_tax_rate  NUMERIC(5,4) NOT NULL DEFAULT 0,
  kyc_level_required    SMALLINT NOT NULL DEFAULT 1,
  aml_threshold         NUMERIC(14,2),
  supported_psps        TEXT[] NOT NULL,
  default_psp           TEXT NOT NULL,
  virtual_card_limit    NUMERIC(14,2),
  daily_transfer_limit  NUMERIC(14,2),
  data_residency        VARCHAR(50),
  language_codes        TEXT[] NOT NULL DEFAULT '{en}',
  timezone              VARCHAR(50) NOT NULL DEFAULT 'UTC',
  is_active             BOOLEAN NOT NULL DEFAULT TRUE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE region.tax_rules (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  region_code     CHAR(2) NOT NULL REFERENCES region.profiles(code),
  tax_type        VARCHAR(50) NOT NULL,
  name            VARCHAR(100) NOT NULL,
  brackets        JSONB NOT NULL DEFAULT '[]',
  flat_rate       NUMERIC(6,4),
  applies_to      VARCHAR(50) NOT NULL,
  effective_from  DATE NOT NULL,
  effective_to    DATE,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE region.legal_updates (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  region_code     CHAR(2) NOT NULL REFERENCES region.profiles(code),
  title           VARCHAR(255) NOT NULL,
  summary         TEXT NOT NULL,
  impact          VARCHAR(20) NOT NULL DEFAULT 'medium',
  systems_affected TEXT[] NOT NULL,
  effective_date  DATE NOT NULL,
  implemented     BOOLEAN NOT NULL DEFAULT FALSE,
  implemented_at  TIMESTAMPTZ,
  source_url      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- CONTRACTORS SCHEMA
-- ============================================================
CREATE TABLE contractors.contractors (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  agency_id       UUID REFERENCES auth.agencies(id),
  company_name    VARCHAR(255),
  trades          TEXT[] NOT NULL DEFAULT '{}',
  region_codes    CHAR(2)[] NOT NULL DEFAULT '{GB}',
  postcodes       TEXT[] DEFAULT '{}',
  hourly_rate     NUMERIC(10,2),
  currency        CHAR(3) NOT NULL DEFAULT 'GBP',
  rating          NUMERIC(3,2) DEFAULT 0,
  rating_count    INT NOT NULL DEFAULT 0,
  jobs_completed  INT NOT NULL DEFAULT 0,
  avg_response_hrs NUMERIC(5,1),
  insurance_ref   VARCHAR(100),
  gas_safe_ref    VARCHAR(50),
  niceic_ref      VARCHAR(50),
  is_verified     BOOLEAN NOT NULL DEFAULT FALSE,
  is_available    BOOLEAN NOT NULL DEFAULT TRUE,
  wallet_id       UUID REFERENCES payments.wallets(id),
  api_key_hash    TEXT,
  webhook_url     TEXT,
  calendar_feed   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE contractors.jobs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID REFERENCES auth.agencies(id),
  maintenance_id  UUID REFERENCES tenancy.maintenance_requests(id),
  property_id     UUID NOT NULL REFERENCES crm.properties(id),
  contractor_id   UUID REFERENCES contractors.contractors(id),
  status          contractors.job_status NOT NULL DEFAULT 'created',
  category        VARCHAR(50) NOT NULL,
  title           VARCHAR(255) NOT NULL,
  description     TEXT,
  priority        VARCHAR(20) NOT NULL DEFAULT 'normal',
  ai_matched      BOOLEAN NOT NULL DEFAULT FALSE,
  estimated_hours NUMERIC(5,1),
  estimated_cost  NUMERIC(10,2),
  actual_hours    NUMERIC(5,1),
  actual_cost     NUMERIC(10,2),
  currency        CHAR(3) NOT NULL DEFAULT 'GBP',
  scheduled_at    TIMESTAMPTZ,
  started_at      TIMESTAMPTZ,
  completed_at    TIMESTAMPTZ,
  verified_at     TIMESTAMPTZ,
  payment_id      UUID REFERENCES payments.transactions(id),
  photos_before   TEXT[],
  photos_after    TEXT[],
  notes           TEXT,
  invoice_url     TEXT,
  rating          SMALLINT,
  review          TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- MARKETPLACE SCHEMA
-- ============================================================
CREATE TABLE marketplace.integrations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  slug            VARCHAR(50) UNIQUE NOT NULL,
  name            VARCHAR(100) NOT NULL,
  category        VARCHAR(50) NOT NULL,
  description     TEXT,
  logo_url        TEXT,
  docs_url        TEXT,
  auth_type       VARCHAR(20) NOT NULL DEFAULT 'oauth2',
  scopes_available TEXT[] NOT NULL DEFAULT '{}',
  webhook_events  TEXT[] NOT NULL DEFAULT '{}',
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  is_certified    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE marketplace.agency_integrations (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id) ON DELETE CASCADE,
  integration_id  UUID NOT NULL REFERENCES marketplace.integrations(id),
  status          VARCHAR(20) NOT NULL DEFAULT 'active',
  scopes          TEXT[] NOT NULL DEFAULT '{}',
  access_token    TEXT,
  refresh_token   TEXT,
  token_expires_at TIMESTAMPTZ,
  config          JSONB NOT NULL DEFAULT '{}',
  webhook_secret  TEXT,
  last_sync_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(agency_id, integration_id)
);

-- ============================================================
-- AUDIT SCHEMA
-- ============================================================
CREATE TABLE audit.events (
  id              BIGSERIAL PRIMARY KEY,
  agency_id       UUID REFERENCES auth.agencies(id),
  actor_id        UUID REFERENCES auth.users(id),
  actor_type      VARCHAR(30) NOT NULL,
  actor_ip        INET,
  actor_ua        TEXT,
  action          VARCHAR(100) NOT NULL,
  resource_type   VARCHAR(50) NOT NULL,
  resource_id     UUID,
  region_code     CHAR(2),
  diff            JSONB,
  meta            JSONB,
  severity        VARCHAR(20) NOT NULL DEFAULT 'info',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
) PARTITION BY RANGE (created_at);

CREATE TABLE audit.events_2025 PARTITION OF audit.events
  FOR VALUES FROM ('2025-01-01') TO ('2026-01-01');
CREATE TABLE audit.events_2026 PARTITION OF audit.events
  FOR VALUES FROM ('2026-01-01') TO ('2027-01-01');

-- ============================================================
-- INDEXES
-- ============================================================
-- Auth
CREATE INDEX idx_users_email ON auth.users(email);
CREATE INDEX idx_users_agency ON auth.users(agency_id);
CREATE INDEX idx_users_role ON auth.users(role);
CREATE INDEX idx_refresh_tokens_user ON auth.refresh_tokens(user_id);
CREATE INDEX idx_refresh_tokens_hash ON auth.refresh_tokens(token_hash);
CREATE INDEX idx_api_keys_hash ON auth.api_keys(key_hash);

-- CRM
CREATE INDEX idx_properties_agency ON crm.properties(agency_id);
CREATE INDEX idx_properties_status ON crm.properties(status);
CREATE INDEX idx_properties_listing_type ON crm.properties(listing_type);
CREATE INDEX idx_properties_postcode ON crm.properties(postcode);
CREATE INDEX idx_properties_geo ON crm.properties USING GIST(geo_point);
CREATE INDEX idx_properties_price ON crm.properties(price);
CREATE INDEX idx_properties_updated ON crm.properties(updated_at DESC);
CREATE INDEX idx_leads_agency_stage ON crm.leads(agency_id, stage);
CREATE INDEX idx_leads_agent ON crm.leads(agent_id);
CREATE INDEX idx_leads_ai_score ON crm.leads(ai_score DESC);
CREATE INDEX idx_communications_thread ON crm.communications(thread_id);
CREATE INDEX idx_communications_client ON crm.communications(client_id);

-- Portal
CREATE INDEX idx_saved_searches_user ON portal.saved_searches(user_id);
CREATE INDEX idx_property_views_property ON portal.property_views(property_id);

-- Tenancy
CREATE INDEX idx_tenancies_agency ON tenancy.tenancies(agency_id);
CREATE INDEX idx_tenancies_status ON tenancy.tenancies(status);
CREATE INDEX idx_tenancies_property ON tenancy.tenancies(property_id);
CREATE INDEX idx_rent_schedule_due ON tenancy.rent_schedule(due_date, status);
CREATE INDEX idx_maintenance_tenancy ON tenancy.maintenance_requests(tenancy_id);
CREATE INDEX idx_maintenance_status ON tenancy.maintenance_requests(status);

-- Payments
CREATE INDEX idx_wallets_owner ON payments.wallets(owner_id, owner_type);
CREATE INDEX idx_transactions_wallet ON payments.transactions(wallet_id);
CREATE INDEX idx_transactions_status ON payments.transactions(status, created_at DESC);
CREATE INDEX idx_transactions_tenancy ON payments.transactions(tenancy_id);
CREATE INDEX idx_ledger_wallet ON payments.ledger_entries(wallet_id, posted_at DESC);
CREATE INDEX idx_virtual_cards_owner ON payments.virtual_cards(owner_id);
CREATE INDEX idx_virtual_cards_status ON payments.virtual_cards(status);
CREATE INDEX idx_card_tx_card ON payments.card_transactions(card_id, created_at DESC);

-- Contracts
CREATE INDEX idx_contracts_tenancy ON contracts.contracts(tenancy_id);
CREATE INDEX idx_contracts_status ON contracts.contracts(status);
CREATE INDEX idx_signatures_contract ON contracts.signatures(contract_id);
CREATE INDEX idx_signatures_user ON contracts.signatures(party_user_id);

-- Kiki
CREATE INDEX idx_predictions_entity ON kiki.predictions(entity_type, entity_id);
CREATE INDEX idx_predictions_type ON kiki.predictions(prediction_type);
CREATE INDEX idx_fraud_alerts_entity ON kiki.fraud_alerts(entity_type, entity_id);
CREATE INDEX idx_fraud_alerts_status ON kiki.fraud_alerts(status, severity);

-- Contractors
CREATE INDEX idx_contractors_trades ON contractors.contractors USING GIN(trades);
CREATE INDEX idx_contractors_region ON contractors.contractors USING GIN(region_codes);
CREATE INDEX idx_jobs_contractor ON contractors.jobs(contractor_id);
CREATE INDEX idx_jobs_status ON contractors.jobs(status);

-- Audit
CREATE INDEX idx_audit_agency ON audit.events(agency_id, created_at DESC);
CREATE INDEX idx_audit_actor ON audit.events(actor_id, created_at DESC);
CREATE INDEX idx_audit_resource ON audit.events(resource_type, resource_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
ALTER TABLE crm.properties ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenancy.tenancies ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE contracts.contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY agency_isolation ON crm.properties
  USING (agency_id = current_setting('app.agency_id')::UUID);
CREATE POLICY agency_isolation ON crm.leads
  USING (agency_id = current_setting('app.agency_id')::UUID);
CREATE POLICY agency_isolation ON crm.clients
  USING (agency_id = current_setting('app.agency_id')::UUID);
CREATE POLICY agency_isolation ON tenancy.tenancies
  USING (agency_id = current_setting('app.agency_id')::UUID);
CREATE POLICY agency_isolation ON contracts.contracts
  USING (agency_id = current_setting('app.agency_id')::UUID);

-- ============================================================
-- TRIGGERS: updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'auth.agencies','auth.users','crm.agents','crm.clients',
    'crm.properties','crm.leads','crm.viewings','crm.offers',
    'crm.sale_progressions','tenancy.tenancies','tenancy.maintenance_requests',
    'payments.wallets','payments.transactions','payments.virtual_cards',
    'contracts.contracts','contractors.contractors','contractors.jobs',
    'region.profiles','marketplace.agency_integrations','portal.saved_searches'
  ] LOOP
    EXECUTE format('CREATE TRIGGER trg_updated_at
      BEFORE UPDATE ON %s
      FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t);
  END LOOP;
END;
$$;

-- ============================================================
-- SEED: Region Profiles
-- ============================================================
INSERT INTO region.profiles (
  code, name, currency, rent_cycles, default_rent_cycle,
  deposit_cap_weeks, notice_period_days, eviction_notice_days,
  vat_rate, kyc_level_required, aml_threshold,
  supported_psps, default_psp, virtual_card_limit, daily_transfer_limit,
  data_residency, language_codes, timezone
) VALUES
('GB','United Kingdom','GBP','{"weekly","fortnightly","monthly"}','monthly',
  5, 56, 56, 0.20, 2, 10000,
  '{"open_banking","faster_payments","direct_debit","bacs","stripe","paypal"}',
  'open_banking', 10000, 50000, 'UK', '{"en"}', 'Europe/London'),
('NG','Nigeria','NGN','{"monthly","quarterly","annually"}','annually',
  NULL, 90, 180, 0.075, 1, 5000000,
  '{"paystack","flutterwave","ussd","mpesa"}',
  'paystack', 500000, 10000000, 'NG', '{"en"}', 'Africa/Lagos'),
('US','United States','USD','{"weekly","monthly"}','monthly',
  NULL, 30, 30, 0.00, 2, 10000,
  '{"ach","stripe","paypal"}',
  'stripe', 10000, 25000, 'US', '{"en","es"}', 'America/New_York'),
('AU','Australia','AUD','{"weekly","fortnightly","monthly"}','weekly',
  4, 14, 90, 0.10, 2, 10000,
  '{"npp","bpay","stripe"}',
  'npp', 10000, 50000, 'AU', '{"en"}', 'Australia/Sydney'),
('DE','Germany','EUR','{"monthly"}','monthly',
  3, 90, 90, 0.19, 2, 10000,
  '{"sepa","sepa_instant","stripe"}',
  'sepa_instant', 10000, 50000, 'EU', '{"de","en"}', 'Europe/Berlin'),
('AE','UAE','AED','{"monthly","quarterly","annually"}','annually',
  NULL, 90, 180, 0.05, 2, 50000,
  '{"stripe","paypal"}',
  'stripe', 50000, 100000, 'AE', '{"en","ar"}', 'Asia/Dubai');

COMMENT ON TABLE auth.agencies IS 'Multi-tenant root — every record is scoped by agency_id';
COMMENT ON TABLE payments.ledger_entries IS 'Double-entry accounting ledger — immutable';
COMMENT ON TABLE audit.events IS 'Partitioned audit log — never updated, only inserted';
