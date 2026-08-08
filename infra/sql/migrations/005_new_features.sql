-- ============================================================
-- Migration 005: New Features
--   1. blockchain      — title registry anchoring (Polygon)
--   2. arrears         — predictive arrears engine
--   3. search          — conversational / NLP property search
--   4. vision          — AI room analysis & virtual viewings
--   5. diaspora        — cross-border FX & transfer compliance
--   6. iot             — IoT sensor registry & predictive maintenance
-- Depends on: 001–004
-- ============================================================

BEGIN;

CREATE SCHEMA IF NOT EXISTS blockchain;
CREATE SCHEMA IF NOT EXISTS arrears;
CREATE SCHEMA IF NOT EXISTS search;
CREATE SCHEMA IF NOT EXISTS vision;
CREATE SCHEMA IF NOT EXISTS diaspora;
CREATE SCHEMA IF NOT EXISTS iot;

-- ═══════════════════════════════════════════════════
-- FEATURE 1: BLOCKCHAIN TITLE REGISTRY
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS blockchain.title_anchors (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id         UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  agency_id           UUID NOT NULL REFERENCES auth.agencies(id),
  chain               TEXT NOT NULL DEFAULT 'polygon'
                        CHECK (chain IN ('polygon','ethereum','base')),
  network             TEXT NOT NULL DEFAULT 'mainnet'
                        CHECK (network IN ('mainnet','amoy','sepolia')),
  document_type       TEXT NOT NULL
                        CHECK (document_type IN ('title_deed','coc','survey_plan','building_approval',
                                                  'governors_consent','indenture','epc','full_bundle')),
  document_hash       TEXT NOT NULL,              -- SHA-256 of document content
  metadata_hash       TEXT NOT NULL,              -- SHA-256 of JSON metadata
  ipfs_cid            TEXT,                       -- IPFS content identifier
  tx_hash             TEXT UNIQUE,                -- Polygon transaction hash
  contract_address    TEXT NOT NULL,              -- NextRoof registry contract
  token_id            TEXT,                       -- NFT token ID (ERC-721)
  block_number        BIGINT,
  gas_used            BIGINT,
  anchored_at         TIMESTAMPTZ,
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','submitted','confirmed','failed')),
  submitted_by        UUID REFERENCES auth.users(id),
  verified_count      INTEGER NOT NULL DEFAULT 0, -- number of independent verifications
  last_verified_at    TIMESTAMPTZ,
  revoked_at          TIMESTAMPTZ,
  revoked_reason      TEXT,
  metadata            JSONB NOT NULL DEFAULT '{}',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_title_anchors_property   ON blockchain.title_anchors(property_id);
CREATE INDEX IF NOT EXISTS idx_title_anchors_tx         ON blockchain.title_anchors(tx_hash) WHERE tx_hash IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_title_anchors_token      ON blockchain.title_anchors(token_id) WHERE token_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_title_anchors_doc_hash   ON blockchain.title_anchors(document_hash);
CREATE INDEX IF NOT EXISTS idx_title_anchors_status     ON blockchain.title_anchors(status) WHERE status IN ('pending','submitted');

CREATE TABLE IF NOT EXISTS blockchain.verification_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  anchor_id       UUID NOT NULL REFERENCES blockchain.title_anchors(id),
  requested_by    UUID REFERENCES auth.users(id),
  requester_ip    INET,
  result          TEXT CHECK (result IN ('match','mismatch','pending')),
  on_chain_hash   TEXT,
  local_hash      TEXT,
  chain_confirmed BOOLEAN,
  latency_ms      INTEGER,
  verified_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verifications_anchor ON blockchain.verification_requests(anchor_id, verified_at DESC);

-- ═══════════════════════════════════════════════════
-- FEATURE 2: PREDICTIVE ARREARS ENGINE
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS arrears.risk_assessments (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenancy_id              UUID NOT NULL REFERENCES tenancy.tenancies(id) ON DELETE CASCADE,
  tenant_user_id          UUID NOT NULL REFERENCES auth.users(id),
  assessment_date         DATE NOT NULL,
  risk_level              TEXT NOT NULL CHECK (risk_level IN ('low','medium','high','critical')),
  probability_30d         NUMERIC(5,4) NOT NULL CHECK (probability_30d BETWEEN 0 AND 1),
  probability_60d         NUMERIC(5,4) NOT NULL CHECK (probability_60d BETWEEN 0 AND 1),
  probability_90d         NUMERIC(5,4) NOT NULL CHECK (probability_90d BETWEEN 0 AND 1),
  composite_score         NUMERIC(5,4) NOT NULL CHECK (composite_score BETWEEN 0 AND 1),
  -- Individual signal scores (0-1)
  payment_velocity_score  NUMERIC(5,4),  -- trend in payment timing
  days_late_trend_score   NUMERIC(5,4),  -- worsening lateness
  missed_payments_score   NUMERIC(5,4),  -- count of missed in last 6mo
  income_stability_score  NUMERIC(5,4),  -- open banking signal
  employment_score        NUMERIC(5,4),  -- employment status change
  rent_to_income_score    NUMERIC(5,4),  -- affordability ratio
  communication_score     NUMERIC(5,4),  -- responsiveness decline
  seasonal_score          NUMERIC(5,4),  -- seasonal risk (Christmas, etc.)
  signals                 JSONB NOT NULL DEFAULT '[]',
  recommended_action      TEXT NOT NULL,
  action_deadline         DATE,
  model_version           TEXT NOT NULL DEFAULT '1.0.0',
  open_banking_data_used  BOOLEAN NOT NULL DEFAULT FALSE,
  notified_agent          BOOLEAN NOT NULL DEFAULT FALSE,
  notified_at             TIMESTAMPTZ,
  resolved                BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_at             TIMESTAMPTZ,
  outcome                 TEXT,   -- 'paid_on_time','late_paid','defaulted','evicted'
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_arrears_tenancy      ON arrears.risk_assessments(tenancy_id, assessment_date DESC);
CREATE INDEX IF NOT EXISTS idx_arrears_risk_level   ON arrears.risk_assessments(risk_level, assessment_date)
  WHERE risk_level IN ('high','critical') AND resolved = FALSE;
CREATE INDEX IF NOT EXISTS idx_arrears_tenant       ON arrears.risk_assessments(tenant_user_id);

CREATE TABLE IF NOT EXISTS arrears.open_banking_consents (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenancy_id      UUID NOT NULL REFERENCES tenancy.tenancies(id),
  provider        TEXT NOT NULL CHECK (provider IN ('truelayer','plaid','mono','okra')),
  provider_ref    TEXT NOT NULL,
  access_token    TEXT NOT NULL,  -- AES-256-GCM encrypted
  refresh_token   TEXT,
  scope           TEXT[] NOT NULL DEFAULT '{}',
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','expired','revoked','pending')),
  granted_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL,
  last_fetched_at TIMESTAMPTZ,
  UNIQUE(user_id, tenancy_id)
);

CREATE INDEX IF NOT EXISTS idx_ob_consents_user ON arrears.open_banking_consents(user_id, status);

CREATE TABLE IF NOT EXISTS arrears.payment_velocity_snapshots (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenancy_id      UUID NOT NULL REFERENCES tenancy.tenancies(id),
  snapshot_date   DATE NOT NULL,
  avg_days_late   NUMERIC(5,2),     -- rolling 3-month avg days late
  payments_on_time  SMALLINT,
  payments_late   SMALLINT,
  payments_missed SMALLINT,
  trend_direction TEXT CHECK (trend_direction IN ('improving','stable','worsening')),
  UNIQUE(tenancy_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_velocity_tenancy ON arrears.payment_velocity_snapshots(tenancy_id, snapshot_date DESC);

-- ═══════════════════════════════════════════════════
-- FEATURE 3: CONVERSATIONAL PROPERTY SEARCH
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS search.conversations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  session_id    TEXT NOT NULL,
  region_code   CHAR(2),
  messages      JSONB NOT NULL DEFAULT '[]',
  last_filters  JSONB,         -- parsed structured filters from last turn
  result_count  INTEGER,
  resolved_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_convs_user    ON search.conversations(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_search_convs_session ON search.conversations(session_id);

CREATE TABLE IF NOT EXISTS search.search_events (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES search.conversations(id),
  user_id       UUID REFERENCES auth.users(id),
  session_id    TEXT NOT NULL,
  query_text    TEXT NOT NULL,
  parsed_intent TEXT,
  filters       JSONB,
  result_count  INTEGER,
  clicked_ids   UUID[],
  latency_ms    INTEGER,
  model_used    TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_search_events_user ON search.search_events(user_id, created_at DESC)
  WHERE user_id IS NOT NULL;

-- ═══════════════════════════════════════════════════
-- FEATURE 4: AI ROOM ANALYSIS & VIRTUAL VIEWINGS
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS vision.property_analyses (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id           UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  agency_id             UUID NOT NULL REFERENCES auth.agencies(id),
  triggered_by          UUID REFERENCES auth.users(id),
  status                TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending','processing','completed','failed')),
  -- Dimensions
  total_sqm_measured    NUMERIC(8,2),
  room_count            SMALLINT,
  rooms                 JSONB NOT NULL DEFAULT '[]',  -- array of room analyses
  -- Condition
  overall_condition     TEXT CHECK (overall_condition IN ('excellent','good','fair','poor','uninhabitable')),
  condition_score       SMALLINT CHECK (condition_score BETWEEN 0 AND 100),
  issues_detected       JSONB NOT NULL DEFAULT '[]',  -- [{type, severity, location, description}]
  -- Cost estimates
  estimated_refurb_cost   NUMERIC(12,2),
  estimated_refurb_low    NUMERIC(12,2),
  estimated_refurb_high   NUMERIC(12,2),
  currency                CHAR(3),
  refurb_breakdown        JSONB NOT NULL DEFAULT '[]',
  -- Virtual tour
  virtual_tour_url        TEXT,
  floor_plan_url          TEXT,
  -- Metadata
  images_analysed         SMALLINT,
  model_version           TEXT NOT NULL DEFAULT '1.0.0',
  confidence              NUMERIC(4,3),
  processing_ms           INTEGER,
  completed_at            TIMESTAMPTZ,
  error_message           TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vision_analyses_property ON vision.property_analyses(property_id, created_at DESC);

CREATE TABLE IF NOT EXISTS vision.room_analyses (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  analysis_id       UUID NOT NULL REFERENCES vision.property_analyses(id) ON DELETE CASCADE,
  room_type         TEXT NOT NULL,  -- bedroom, living_room, kitchen, bathroom, etc.
  room_index        SMALLINT NOT NULL,
  length_m          NUMERIC(5,2),
  width_m           NUMERIC(5,2),
  height_m          NUMERIC(5,2),
  sqm               NUMERIC(7,2),
  condition         TEXT,
  issues            JSONB NOT NULL DEFAULT '[]',
  features          TEXT[] NOT NULL DEFAULT '{}',
  image_url         TEXT,
  confidence        NUMERIC(4,3)
);

CREATE INDEX IF NOT EXISTS idx_room_analyses_analysis ON vision.room_analyses(analysis_id);

-- ═══════════════════════════════════════════════════
-- FEATURE 5: DIASPORA CROSS-BORDER TRANSFERS
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS diaspora.transfer_intents (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id),
  property_id           UUID REFERENCES crm.properties(id),
  tenancy_id            UUID REFERENCES tenancy.tenancies(id),
  transfer_type         TEXT NOT NULL
                          CHECK (transfer_type IN ('property_purchase','rental_payment',
                                                    'deposit','investment','remittance')),
  -- Source
  source_currency       CHAR(3) NOT NULL,
  source_amount         NUMERIC(18,4) NOT NULL,
  source_country        CHAR(2) NOT NULL,
  -- Destination
  dest_currency         CHAR(3) NOT NULL,
  dest_amount           NUMERIC(18,4),
  dest_country          CHAR(2) NOT NULL,
  dest_bank_name        TEXT,
  dest_account_enc      TEXT,  -- AES encrypted bank details
  dest_routing_enc      TEXT,
  -- FX
  fx_rate               NUMERIC(16,8),
  fx_provider           TEXT CHECK (fx_provider IN ('wise','flutterwave','rapyd','currencycloud')),
  fx_quote_id           TEXT,
  fx_quote_expires_at   TIMESTAMPTZ,
  fx_fee                NUMERIC(12,4),
  total_cost            NUMERIC(18,4),
  -- Compliance
  purpose_code          TEXT,  -- CBN / FIRA purpose codes
  cbn_approval_ref      TEXT,  -- CBN Form A / M reference (Nigeria)
  boa_approval_ref      TEXT,  -- Bank of Ghana ref
  fira_declaration_ref  TEXT,  -- FIRA declaration (South Africa)
  sanctions_checked     BOOLEAN NOT NULL DEFAULT FALSE,
  sanctions_result      TEXT,
  aml_checked           BOOLEAN NOT NULL DEFAULT FALSE,
  aml_result            TEXT,
  -- Status
  status                TEXT NOT NULL DEFAULT 'draft'
                          CHECK (status IN ('draft','quoted','kyc_pending','compliance_review',
                                            'approved','submitted','completed','failed','cancelled')),
  provider_ref          TEXT,
  failure_reason        TEXT,
  submitted_at          TIMESTAMPTZ,
  completed_at          TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transfers_user     ON diaspora.transfer_intents(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transfers_property ON diaspora.transfer_intents(property_id) WHERE property_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_transfers_status   ON diaspora.transfer_intents(status)
  WHERE status IN ('kyc_pending','compliance_review','submitted');

CREATE TABLE IF NOT EXISTS diaspora.fx_rate_cache (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  from_currency   CHAR(3) NOT NULL,
  to_currency     CHAR(3) NOT NULL,
  rate            NUMERIC(16,8) NOT NULL,
  bid             NUMERIC(16,8),
  ask             NUMERIC(16,8),
  provider        TEXT NOT NULL,
  fetched_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL,
  UNIQUE(from_currency, to_currency, provider)
);

CREATE INDEX IF NOT EXISTS idx_fx_cache_pair ON diaspora.fx_rate_cache(from_currency, to_currency, expires_at DESC);

-- ═══════════════════════════════════════════════════
-- FEATURE 6: IoT PREDICTIVE MAINTENANCE
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS iot.devices (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id     UUID NOT NULL REFERENCES crm.properties(id) ON DELETE CASCADE,
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  device_id       TEXT NOT NULL UNIQUE,    -- hardware device identifier
  device_type     TEXT NOT NULL
                    CHECK (device_type IN ('smart_meter_gas','smart_meter_electric',
                                           'boiler_monitor','water_sensor','smoke_detector',
                                           'co_detector','humidity_sensor','temperature_sensor',
                                           'security_camera','access_control','solar_inverter')),
  manufacturer    TEXT,
  model           TEXT,
  firmware_version TEXT,
  protocol        TEXT NOT NULL DEFAULT 'mqtt'
                    CHECK (protocol IN ('mqtt','zigbee','zwave','http','modbus')),
  location        TEXT,    -- e.g. "Boiler Room", "Kitchen"
  status          TEXT NOT NULL DEFAULT 'online'
                    CHECK (status IN ('online','offline','fault','maintenance','decommissioned')),
  last_seen_at    TIMESTAMPTZ,
  last_reading_at TIMESTAMPTZ,
  battery_pct     SMALLINT CHECK (battery_pct BETWEEN 0 AND 100),
  signal_strength SMALLINT,  -- dBm
  config          JSONB NOT NULL DEFAULT '{}',
  installed_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  commissioned_by UUID REFERENCES auth.users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_iot_devices_property ON iot.devices(property_id);
CREATE INDEX IF NOT EXISTS idx_iot_devices_status   ON iot.devices(status) WHERE status IN ('online','fault');

CREATE TABLE IF NOT EXISTS iot.telemetry (
  id          UUID        DEFAULT gen_random_uuid(),
  device_id   TEXT        NOT NULL REFERENCES iot.devices(device_id),
  property_id UUID        NOT NULL REFERENCES crm.properties(id),
  ts          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  metric      TEXT        NOT NULL,
  value       NUMERIC(14,4) NOT NULL,
  unit        TEXT        NOT NULL,
  quality     SMALLINT    DEFAULT 100 CHECK (quality BETWEEN 0 AND 100),
  metadata    JSONB       DEFAULT '{}'
) PARTITION BY RANGE (ts);

-- Partition by month for efficient time-series queries
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m01 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m02 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m03 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m04 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-04-01') TO ('2025-05-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m05 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-05-01') TO ('2025-06-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m06 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m07 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-07-01') TO ('2025-08-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m08 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-08-01') TO ('2025-09-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m09 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-09-01') TO ('2025-10-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m10 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-10-01') TO ('2025-11-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m11 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-11-01') TO ('2025-12-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2025m12 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2025-12-01') TO ('2026-01-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2026m01 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2026m02 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');
CREATE TABLE IF NOT EXISTS iot.telemetry_y2026m03 PARTITION OF iot.telemetry
  FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');

CREATE INDEX IF NOT EXISTS idx_telemetry_device_ts ON iot.telemetry(device_id, ts DESC);

CREATE TABLE IF NOT EXISTS iot.maintenance_predictions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id           TEXT NOT NULL REFERENCES iot.devices(device_id),
  property_id         UUID NOT NULL REFERENCES crm.properties(id),
  prediction_type     TEXT NOT NULL
                        CHECK (prediction_type IN ('failure_imminent','service_due',
                                                   'efficiency_degraded','replacement_due','anomaly')),
  failure_probability NUMERIC(5,4) NOT NULL CHECK (failure_probability BETWEEN 0 AND 1),
  predicted_failure_at TIMESTAMPTZ,
  confidence          NUMERIC(5,4),
  signals             JSONB NOT NULL DEFAULT '[]',
  recommended_action  TEXT NOT NULL,
  urgency             TEXT NOT NULL DEFAULT 'normal'
                        CHECK (urgency IN ('emergency','urgent','normal','low')),
  job_id              UUID REFERENCES contractors.jobs(id),
  acknowledged        BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_by     UUID REFERENCES auth.users(id),
  acknowledged_at     TIMESTAMPTZ,
  outcome             TEXT,  -- 'prevented','occurred','false_positive'
  model_version       TEXT NOT NULL DEFAULT '1.0.0',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_iot_predictions_property ON iot.maintenance_predictions(property_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_iot_predictions_urgent   ON iot.maintenance_predictions(urgency, created_at)
  WHERE urgency IN ('emergency','urgent') AND acknowledged = FALSE;

INSERT INTO _migrations (name) VALUES ('005_new_features') ON CONFLICT DO NOTHING;
COMMIT;
