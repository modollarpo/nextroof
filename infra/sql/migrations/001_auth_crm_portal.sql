-- ============================================================
-- Migration 001: Auth, CRM, Portal Schemas
-- NextRoof Enterprise Platform
-- Run: psql $DATABASE_URL -f 001_auth_crm_portal.sql
-- ============================================================

BEGIN;

-- Extensions (idempotent)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gin";

-- Migration tracker
CREATE TABLE IF NOT EXISTS _migrations (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  applied_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Schemas ───────────────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS crm;
CREATE SCHEMA IF NOT EXISTS portal;
CREATE SCHEMA IF NOT EXISTS payments;
CREATE SCHEMA IF NOT EXISTS contracts;
CREATE SCHEMA IF NOT EXISTS tenancy;
CREATE SCHEMA IF NOT EXISTS contractors;
CREATE SCHEMA IF NOT EXISTS region;
CREATE SCHEMA IF NOT EXISTS marketplace;
CREATE SCHEMA IF NOT EXISTS kiki;
CREATE SCHEMA IF NOT EXISTS compliance;

-- ═══════════════════════════════════════════════════
-- AUTH
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS auth.agencies (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL,
  slug           TEXT NOT NULL UNIQUE,
  logo_url       TEXT,
  status         TEXT NOT NULL DEFAULT 'active'
                   CHECK (status IN ('active','suspended','churned')),
  plan           TEXT NOT NULL DEFAULT 'starter'
                   CHECK (plan IN ('starter','growth','enterprise')),
  website        TEXT,
  phone          TEXT,
  settings       JSONB NOT NULL DEFAULT '{}',
  suspended_at   TIMESTAMPTZ,
  suspended_by   UUID,
  suspend_reason TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth.users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id) ON DELETE CASCADE,
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  role            TEXT NOT NULL
                    CHECK (role IN ('super_admin','admin','agent','landlord','tenant','buyer','contractor','compliance_officer')),
  first_name      TEXT,
  last_name       TEXT,
  phone           TEXT,
  avatar_url      TEXT,
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','suspended','pending_verification','deactivated')),
  mfa_enabled     BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret      TEXT,  -- AES-256-GCM encrypted
  wallet_id       UUID,
  region_code     CHAR(2),
  last_login_at   TIMESTAMPTZ,
  last_login_ip   INET,
  fcm_tokens      TEXT[] NOT NULL DEFAULT '{}',
  preferences     JSONB NOT NULL DEFAULT '{}',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_agency      ON auth.users(agency_id);
CREATE INDEX IF NOT EXISTS idx_users_email       ON auth.users(email);
CREATE INDEX IF NOT EXISTS idx_users_role_agency ON auth.users(agency_id, role);

CREATE TABLE IF NOT EXISTS auth.refresh_tokens (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,
  is_used      BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at   TIMESTAMPTZ NOT NULL,
  replaced_by  UUID,
  user_agent   TEXT,
  ip_address   INET,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON auth.refresh_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_hash ON auth.refresh_tokens(token_hash);

-- ═══════════════════════════════════════════════════
-- CRM
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS crm.properties (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id           UUID NOT NULL REFERENCES auth.agencies(id),
  agent_id            UUID NOT NULL REFERENCES auth.users(id),
  landlord_id         UUID REFERENCES auth.users(id),
  external_ref        TEXT NOT NULL,
  listing_type        TEXT NOT NULL CHECK (listing_type IN ('sale','rental','commercial')),
  property_type       TEXT NOT NULL,
  bedrooms            SMALLINT NOT NULL DEFAULT 0,
  bathrooms           NUMERIC(3,1) NOT NULL DEFAULT 1,
  price               BIGINT NOT NULL,
  currency            CHAR(3) NOT NULL,
  address_line1       TEXT NOT NULL,
  address_line2       TEXT,
  city                TEXT NOT NULL,
  postcode            TEXT NOT NULL,
  country_code        CHAR(2) NOT NULL,
  region_code         CHAR(2) NOT NULL,
  geo_point           GEOMETRY(Point, 4326),
  sqm                 NUMERIC(8,2),
  year_built          SMALLINT,
  epc_rating          CHAR(1) CHECK (epc_rating IN ('A','B','C','D','E','F','G')),
  features            TEXT[] NOT NULL DEFAULT '{}',
  description         TEXT,
  thumbnail_url       TEXT,
  status              TEXT NOT NULL DEFAULT 'draft'
                        CHECK (status IN ('draft','published','under_offer','sold','let','unpublished','archived')),
  has_gas             BOOLEAN NOT NULL DEFAULT FALSE,
  is_hmo              BOOLEAN NOT NULL DEFAULT FALSE,
  is_coastal          BOOLEAN NOT NULL DEFAULT FALSE,
  has_hoa             BOOLEAN NOT NULL DEFAULT FALSE,
  land_tenure         TEXT CHECK (land_tenure IN ('freehold','leasehold','customary','stool','commonhold')),
  tenure_type         TEXT,
  requires_rental_license BOOLEAN NOT NULL DEFAULT FALSE,
  compliance_score    SMALLINT NOT NULL DEFAULT 0 CHECK (compliance_score BETWEEN 0 AND 100),
  compliance_checked_at TIMESTAMPTZ,
  view_count          INTEGER NOT NULL DEFAULT 0,
  save_count          INTEGER NOT NULL DEFAULT 0,
  published_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_properties_agency_status ON crm.properties(agency_id, status);
CREATE INDEX IF NOT EXISTS idx_properties_postcode      ON crm.properties(postcode);
CREATE INDEX IF NOT EXISTS idx_properties_region        ON crm.properties(region_code);
CREATE INDEX IF NOT EXISTS idx_properties_listing_type  ON crm.properties(listing_type, status);
CREATE INDEX IF NOT EXISTS idx_properties_geo           ON crm.properties USING GIST(geo_point);
CREATE INDEX IF NOT EXISTS idx_properties_price         ON crm.properties(price, currency);
CREATE INDEX IF NOT EXISTS idx_properties_compliance    ON crm.properties(compliance_score);

CREATE TABLE IF NOT EXISTS crm.clients (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id        UUID NOT NULL REFERENCES auth.agencies(id),
  user_id          UUID REFERENCES auth.users(id),
  first_name       TEXT NOT NULL,
  last_name        TEXT NOT NULL,
  email            TEXT,
  phone            TEXT,
  client_type      TEXT NOT NULL CHECK (client_type IN ('buyer','seller','tenant','landlord')),
  status           TEXT NOT NULL DEFAULT 'active',
  notes            TEXT,
  tags             TEXT[] NOT NULL DEFAULT '{}',
  source           TEXT,
  assigned_agent   UUID REFERENCES auth.users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_clients_agency ON crm.clients(agency_id);
CREATE INDEX IF NOT EXISTS idx_clients_email  ON crm.clients(email) WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS crm.leads (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id        UUID NOT NULL REFERENCES auth.agencies(id),
  client_id        UUID REFERENCES crm.clients(id),
  property_id      UUID REFERENCES crm.properties(id),
  assigned_agent   UUID REFERENCES auth.users(id),
  source           TEXT NOT NULL,
  stage            TEXT NOT NULL DEFAULT 'new'
                     CHECK (stage IN ('new','contacted','qualified','proposal','negotiation','won','lost')),
  budget           BIGINT,
  budget_currency  CHAR(3),
  score            SMALLINT NOT NULL DEFAULT 0 CHECK (score BETWEEN 0 AND 100),
  lost_reason      TEXT,
  won_at           TIMESTAMPTZ,
  lost_at          TIMESTAMPTZ,
  notes            TEXT,
  tags             TEXT[] NOT NULL DEFAULT '{}',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_agency_stage ON crm.leads(agency_id, stage);
CREATE INDEX IF NOT EXISTS idx_leads_property     ON crm.leads(property_id) WHERE property_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_leads_agent        ON crm.leads(assigned_agent) WHERE assigned_agent IS NOT NULL;

CREATE TABLE IF NOT EXISTS crm.viewings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  property_id     UUID NOT NULL REFERENCES crm.properties(id),
  lead_id         UUID REFERENCES crm.leads(id),
  client_id       UUID REFERENCES crm.clients(id),
  agent_id        UUID REFERENCES auth.users(id),
  scheduled_at    TIMESTAMPTZ NOT NULL,
  duration_mins   SMALLINT NOT NULL DEFAULT 30,
  viewing_type    TEXT NOT NULL DEFAULT 'in_person'
                    CHECK (viewing_type IN ('in_person','virtual','open_house')),
  status          TEXT NOT NULL DEFAULT 'scheduled'
                    CHECK (status IN ('scheduled','confirmed','completed','cancelled','no_show')),
  feedback        TEXT,
  rating          SMALLINT CHECK (rating BETWEEN 1 AND 5),
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_viewings_property ON crm.viewings(property_id);
CREATE INDEX IF NOT EXISTS idx_viewings_agency   ON crm.viewings(agency_id, scheduled_at);

CREATE TABLE IF NOT EXISTS crm.offers (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id        UUID NOT NULL REFERENCES auth.agencies(id),
  property_id      UUID NOT NULL REFERENCES crm.properties(id),
  lead_id          UUID REFERENCES crm.leads(id),
  client_id        UUID REFERENCES crm.clients(id),
  amount           BIGINT NOT NULL,
  currency         CHAR(3) NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','accepted','rejected','withdrawn','countered','expired')),
  conditions       TEXT,
  expires_at       TIMESTAMPTZ,
  responded_at     TIMESTAMPTZ,
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_offers_property ON crm.offers(property_id, status);
CREATE INDEX IF NOT EXISTS idx_offers_agency   ON crm.offers(agency_id);

CREATE TABLE IF NOT EXISTS crm.communications (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  from_user_id    UUID REFERENCES auth.users(id),
  to_user_id      UUID REFERENCES auth.users(id),
  lead_id         UUID REFERENCES crm.leads(id),
  property_id     UUID REFERENCES crm.properties(id),
  channel         TEXT NOT NULL CHECK (channel IN ('email','sms','call','whatsapp','note','system')),
  direction       TEXT NOT NULL DEFAULT 'outbound' CHECK (direction IN ('inbound','outbound')),
  subject         TEXT,
  body            TEXT NOT NULL,
  is_read         BOOLEAN NOT NULL DEFAULT FALSE,
  sent_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_comms_lead    ON crm.communications(lead_id) WHERE lead_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_comms_agency  ON crm.communications(agency_id, sent_at DESC);

CREATE TABLE IF NOT EXISTS crm.media (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id   UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  agency_id     UUID NOT NULL REFERENCES auth.agencies(id),
  media_type    TEXT NOT NULL CHECK (media_type IN ('image','video','floorplan','document','virtual_tour')),
  url           TEXT NOT NULL,
  thumbnail_url TEXT,
  caption       TEXT,
  sort_order    SMALLINT NOT NULL DEFAULT 0,
  size_bytes    INTEGER,
  mime_type     TEXT,
  width_px      INTEGER,
  height_px     INTEGER,
  is_primary    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_media_property ON crm.media(property_id, sort_order);

CREATE TABLE IF NOT EXISTS crm.sale_progressions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id           UUID NOT NULL UNIQUE REFERENCES crm.properties(id),
  agency_id             UUID NOT NULL REFERENCES auth.agencies(id),
  offer_id              UUID REFERENCES crm.offers(id),
  buyer_id              UUID REFERENCES crm.clients(id),
  seller_id             UUID REFERENCES crm.clients(id),
  current_stage         TEXT NOT NULL DEFAULT 'offer_accepted',
  solicitor_buyer_name  TEXT,
  solicitor_seller_name TEXT,
  mortgage_required     BOOLEAN DEFAULT FALSE,
  mortgage_status       TEXT,
  survey_status         TEXT,
  searches_status       TEXT,
  exchange_date         DATE,
  completion_date       DATE,
  notes                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ═══════════════════════════════════════════════════
-- PORTAL (Public search / saved properties)
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS portal.saved_properties (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, property_id)
);

CREATE TABLE IF NOT EXISTS portal.saved_searches (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  filters       JSONB NOT NULL DEFAULT '{}',
  alert_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  alert_freq    TEXT NOT NULL DEFAULT 'instant' CHECK (alert_freq IN ('instant','daily','weekly')),
  last_alerted  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_saved_searches_user ON portal.saved_searches(user_id);

CREATE TABLE IF NOT EXISTS portal.property_views (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id  TEXT,
  ip_address  INET,
  source      TEXT,
  viewed_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_views_property ON portal.property_views(property_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_property_views_user     ON portal.property_views(user_id) WHERE user_id IS NOT NULL;

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
DO $$ DECLARE t TEXT; BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
    WHERE column_name = 'updated_at'
    AND table_schema IN ('auth','crm','portal')
    AND table_name NOT IN (SELECT trigger_name FROM information_schema.triggers WHERE event_object_schema IN ('auth','crm','portal'))
  LOOP
    EXECUTE format('CREATE TRIGGER trg_updated_at BEFORE UPDATE ON %I SET ROW updated_at = NOW()', t);
  END LOOP;
END $$;

INSERT INTO _migrations (name) VALUES ('001_auth_crm_portal') ON CONFLICT DO NOTHING;
COMMIT;
