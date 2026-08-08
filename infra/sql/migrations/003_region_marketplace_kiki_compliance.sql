-- ============================================================
-- Migration 003: Region, Marketplace, Kiki AI, Compliance
-- NextRoof Enterprise Platform
-- Depends on: 002_payments_contracts_tenancy_contractors.sql
-- ============================================================

BEGIN;

-- ═══════════════════════════════════════════════════
-- REGION
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS region.profiles (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                      CHAR(2) NOT NULL UNIQUE,
  name                      TEXT NOT NULL,
  currency                  CHAR(3) NOT NULL,
  locale                    TEXT NOT NULL,
  timezone                  TEXT NOT NULL,
  rent_frequency            TEXT NOT NULL DEFAULT 'monthly',
  deposit_cap_weeks         NUMERIC(4,1),
  deposit_cap_months        NUMERIC(4,1),
  notice_min_days_landlord  SMALLINT NOT NULL DEFAULT 30,
  notice_min_days_tenant    SMALLINT NOT NULL DEFAULT 30,
  allowed_psps              TEXT[] NOT NULL DEFAULT '{}',
  default_psp               TEXT NOT NULL,
  kyc_tier_requirements     JSONB NOT NULL DEFAULT '{}',
  contract_templates        JSONB NOT NULL DEFAULT '{}',
  eviction_notice_days      SMALLINT NOT NULL DEFAULT 30,
  rent_controlled           BOOLEAN NOT NULL DEFAULT FALSE,
  right_to_rent_check       BOOLEAN NOT NULL DEFAULT FALSE,
  deposit_schemes           TEXT[] NOT NULL DEFAULT '{}',
  compliance_authority      TEXT,
  advance_rent_cap_months   SMALLINT,
  agents_licensing_required BOOLEAN NOT NULL DEFAULT FALSE,
  created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS region.tax_rules (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  region_code           CHAR(2) NOT NULL REFERENCES region.profiles(code) ON DELETE CASCADE,
  name                  TEXT NOT NULL,
  rule_code             TEXT NOT NULL,
  type                  TEXT NOT NULL
                          CHECK (type IN ('stamp_duty','transfer_duty','cgt','withholding',
                                          'vat','consent_fee','registration','income_tax')),
  payer                 TEXT NOT NULL DEFAULT 'buyer' CHECK (payer IN ('buyer','seller','both')),
  applicable_to         TEXT[] NOT NULL DEFAULT '{}',
  brackets              JSONB,
  flat_rate             NUMERIC(6,5),
  authority             TEXT NOT NULL,
  payment_deadline_days SMALLINT,
  exemptions            JSONB NOT NULL DEFAULT '[]',
  notes                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(region_code, rule_code)
);

CREATE INDEX IF NOT EXISTS idx_tax_rules_region ON region.tax_rules(region_code);

-- ═══════════════════════════════════════════════════
-- MARKETPLACE
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS marketplace.integrations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,
  category      TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('oauth2','api_key','webhook','data_feed')),
  description   TEXT,
  logo_url      TEXT,
  is_published  BOOLEAN NOT NULL DEFAULT FALSE,
  config_schema JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace.agency_integrations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id        UUID NOT NULL REFERENCES auth.agencies(id) ON DELETE CASCADE,
  integration_id   UUID NOT NULL REFERENCES marketplace.integrations(id),
  config           TEXT,             -- AES-256-GCM encrypted JSON
  webhook_secret   TEXT,             -- HMAC secret
  access_token_enc TEXT,             -- encrypted OAuth token
  refresh_token_enc TEXT,
  token_expires_at  TIMESTAMPTZ,
  status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','active','error','disconnected')),
  last_sync_at     TIMESTAMPTZ,
  last_error       TEXT,
  connected_at     TIMESTAMPTZ,
  disconnected_at  TIMESTAMPTZ,
  UNIQUE(agency_id, integration_id)
);

CREATE INDEX IF NOT EXISTS idx_agency_integrations_agency ON marketplace.agency_integrations(agency_id, status);

-- ═══════════════════════════════════════════════════
-- KIKI AI
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS kiki.predictions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type     TEXT NOT NULL CHECK (entity_type IN ('property','lead','transaction','user','tenancy')),
  entity_id       UUID NOT NULL,
  prediction_type TEXT NOT NULL
                    CHECK (prediction_type IN ('property_valuation','lead_score','fraud_score',
                                               'rent_estimate','churn_risk','time_to_let')),
  model_name      TEXT NOT NULL,
  model_version   TEXT NOT NULL,
  score           NUMERIC(12,4),
  confidence      NUMERIC(6,4) CHECK (confidence BETWEEN 0 AND 1),
  result          JSONB,
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_predictions_entity ON kiki.predictions(entity_type, entity_id, prediction_type);
CREATE INDEX IF NOT EXISTS idx_predictions_expiry  ON kiki.predictions(expires_at) WHERE expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS kiki.fraud_alerts (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type  TEXT NOT NULL,
  entity_id    UUID NOT NULL,
  fraud_score  NUMERIC(6,4) NOT NULL CHECK (fraud_score BETWEEN 0 AND 1),
  signals      JSONB NOT NULL DEFAULT '{}',
  status       TEXT NOT NULL DEFAULT 'open'
                 CHECK (status IN ('open','under_review','confirmed','dismissed','auto_blocked')),
  reviewed_by  UUID REFERENCES auth.users(id),
  reviewed_at  TIMESTAMPTZ,
  resolution   TEXT,
  auto_action  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fraud_alerts_entity ON kiki.fraud_alerts(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_fraud_alerts_status ON kiki.fraud_alerts(status) WHERE status IN ('open','under_review');

-- ═══════════════════════════════════════════════════
-- COMPLIANCE
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS compliance.property_documents (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id      UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  document_key     VARCHAR(100) NOT NULL,
  label            TEXT,
  status           TEXT NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','uploaded','verified','expired','rejected')),
  file_url         TEXT,
  file_name        TEXT,
  file_size_bytes  INTEGER,
  issued_date      DATE,
  expiry_date      DATE,
  verified_at      TIMESTAMPTZ,
  verified_by      UUID REFERENCES auth.users(id),
  rejection_reason TEXT,
  metadata         JSONB NOT NULL DEFAULT '{}',
  uploaded_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(property_id, document_key)
);

CREATE INDEX IF NOT EXISTS idx_property_docs_property ON compliance.property_documents(property_id);
CREATE INDEX IF NOT EXISTS idx_property_docs_status   ON compliance.property_documents(status);
CREATE INDEX IF NOT EXISTS idx_property_docs_expiry   ON compliance.property_documents(expiry_date)
  WHERE expiry_date IS NOT NULL AND status = 'verified';

CREATE TABLE IF NOT EXISTS compliance.compliance_checks (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id      UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  region_code      CHAR(2) NOT NULL,
  listing_type     TEXT NOT NULL CHECK (listing_type IN ('rental','sale')),
  can_list         BOOLEAN NOT NULL,
  overall_score    SMALLINT NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  blockers         JSONB NOT NULL DEFAULT '[]',
  warnings         JSONB NOT NULL DEFAULT '[]',
  document_states  JSONB NOT NULL DEFAULT '[]',
  triggered_by     UUID REFERENCES auth.users(id),
  triggered_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_compliance_checks_property ON compliance.compliance_checks(property_id, triggered_at DESC);

CREATE TABLE IF NOT EXISTS compliance.tax_calculations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id      UUID REFERENCES crm.properties(id),
  region_code      CHAR(2) NOT NULL,
  property_value   NUMERIC(18,2) NOT NULL,
  currency         CHAR(3) NOT NULL,
  listing_type     TEXT,
  is_non_resident  BOOLEAN NOT NULL DEFAULT FALSE,
  calculations     JSONB NOT NULL,
  calculated_by    UUID REFERENCES auth.users(id),
  calculated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tax_calculations_property ON compliance.tax_calculations(property_id)
  WHERE property_id IS NOT NULL;

-- ═══════════════════════════════════════════════════
-- Seed: Marketplace integrations catalogue
-- ═══════════════════════════════════════════════════

INSERT INTO marketplace.integrations (name, slug, category, type, description, is_published) VALUES
  ('Rightmove',    'rightmove',    'portals',    'api_key',  'UK largest property portal — auto-publish listings', TRUE),
  ('Zoopla',       'zoopla',       'portals',    'api_key',  'UK property portal with 60M+ monthly visitors',      TRUE),
  ('PropertyPal',  'propertypal',  'portals',    'api_key',  'Northern Ireland property portal',                   TRUE),
  ('Property24',   'property24',   'portals',    'api_key',  'South Africa property portal',                       TRUE),
  ('Private Property','private-property','portals','api_key','South Africa multi-regional portal',                TRUE),
  ('Jiji',         'jiji',         'portals',    'api_key',  'Nigeria & West Africa classifieds platform',         TRUE),
  ('Jumia House',  'jumia-house',  'portals',    'api_key',  'Pan-African property marketplace',                   TRUE),
  ('BuyRentKenya', 'buyrentkenya', 'portals',    'api_key',  'Kenya property portal',                              TRUE),
  ('meQasa',       'meqasa',       'portals',    'api_key',  'Ghana property marketplace',                         TRUE),
  ('DocuSign',     'docusign',     'contracts',  'oauth2',   'e-Signature — legally binding digital contracts',    TRUE),
  ('Xero',         'xero',         'accounting', 'oauth2',   'Cloud accounting — sync rent receipts & invoices',   TRUE),
  ('Stripe',       'stripe',       'payments',   'api_key',  'Card payments & direct debit — UK/US/global',        TRUE),
  ('Paystack',     'paystack',     'payments',   'api_key',  'Card & bank payments — Nigeria & Ghana',             TRUE),
  ('Flutterwave',  'flutterwave',  'payments',   'api_key',  'Pan-African payments infrastructure',                TRUE),
  ('M-Pesa',       'mpesa',        'payments',   'api_key',  'Mobile money — Kenya, Tanzania, Ghana',              TRUE),
  ('Twilio',       'twilio',       'comms',      'api_key',  'SMS & WhatsApp notifications',                       TRUE),
  ('SendGrid',     'sendgrid',     'comms',      'api_key',  'Transactional email delivery',                       TRUE)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO _migrations (name) VALUES ('003_region_marketplace_kiki_compliance') ON CONFLICT DO NOTHING;
COMMIT;
