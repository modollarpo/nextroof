-- ============================================================
-- Migration 002: Payments, Contracts, Tenancy, Contractors
-- NextRoof Enterprise Platform
-- Depends on: 001_auth_crm_portal.sql
-- ============================================================

BEGIN;

-- ═══════════════════════════════════════════════════
-- PAYMENTS
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS payments.wallets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  currency        CHAR(3) NOT NULL,
  balance         NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (balance >= 0),
  pending_balance NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (pending_balance >= 0),
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','frozen','suspended','closed')),
  kyc_tier        SMALLINT NOT NULL DEFAULT 0 CHECK (kyc_tier BETWEEN 0 AND 3),
  daily_limit     NUMERIC(18,4),
  monthly_limit   NUMERIC(18,4),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallets_user ON payments.wallets(user_id);

CREATE TABLE IF NOT EXISTS payments.transactions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id          UUID NOT NULL REFERENCES payments.wallets(id),
  counterpart_wallet UUID REFERENCES payments.wallets(id),
  type               TEXT NOT NULL
                       CHECK (type IN ('topup','withdrawal','transfer','rent_payment','deposit',
                                       'refund','fee','escrow_hold','escrow_release','reversal')),
  amount             NUMERIC(18,4) NOT NULL,
  currency           CHAR(3) NOT NULL,
  fx_rate            NUMERIC(12,6),
  status             TEXT NOT NULL DEFAULT 'pending'
                       CHECK (status IN ('pending','completed','failed','reversed','disputed')),
  reference          TEXT UNIQUE,
  psp                TEXT,
  psp_reference      TEXT,
  description        TEXT,
  metadata           JSONB NOT NULL DEFAULT '{}',
  idempotency_key    TEXT UNIQUE,
  fraud_score        NUMERIC(4,3),
  fraud_flagged      BOOLEAN NOT NULL DEFAULT FALSE,
  property_id        UUID REFERENCES crm.properties(id),
  tenancy_id         UUID,
  completed_at       TIMESTAMPTZ,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_wallet   ON payments.transactions(wallet_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_status   ON payments.transactions(status) WHERE status IN ('pending','disputed');
CREATE INDEX IF NOT EXISTS idx_transactions_fraud    ON payments.transactions(fraud_flagged) WHERE fraud_flagged = TRUE;
CREATE INDEX IF NOT EXISTS idx_transactions_property ON payments.transactions(property_id) WHERE property_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS payments.ledger_entries (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id       UUID NOT NULL REFERENCES payments.wallets(id),
  transaction_id  UUID NOT NULL REFERENCES payments.transactions(id),
  entry_type      TEXT NOT NULL CHECK (entry_type IN ('debit','credit')),
  amount          NUMERIC(18,4) NOT NULL,
  currency        CHAR(3) NOT NULL,
  running_balance NUMERIC(18,4) NOT NULL,
  description     TEXT NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ledger_wallet ON payments.ledger_entries(wallet_id, created_at DESC);

CREATE TABLE IF NOT EXISTS payments.escrow_accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id       UUID NOT NULL REFERENCES auth.agencies(id),
  property_id     UUID REFERENCES crm.properties(id),
  tenancy_id      UUID,
  purpose         TEXT NOT NULL CHECK (purpose IN ('deposit','sale_proceeds','rent_escrow')),
  amount          NUMERIC(18,4) NOT NULL,
  currency        CHAR(3) NOT NULL,
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','released','disputed','returned')),
  held_from       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  held_until      TIMESTAMPTZ,
  released_at     TIMESTAMPTZ,
  released_to     UUID REFERENCES payments.wallets(id),
  scheme          TEXT,
  scheme_ref      TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments.virtual_cards (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id       UUID NOT NULL REFERENCES payments.wallets(id),
  user_id         UUID NOT NULL REFERENCES auth.users(id),
  card_number_enc TEXT NOT NULL,  -- AES-256-GCM encrypted PAN
  last_four       CHAR(4) NOT NULL,
  expiry_enc      TEXT NOT NULL,  -- encrypted MM/YY
  cvv_enc         TEXT NOT NULL,  -- encrypted
  cardholder_name TEXT NOT NULL,
  network         TEXT NOT NULL DEFAULT 'visa' CHECK (network IN ('visa','mastercard')),
  status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active','frozen','cancelled','expired')),
  spending_limit  NUMERIC(18,4),
  currency        CHAR(3) NOT NULL,
  purpose         TEXT,
  issued_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at      TIMESTAMPTZ NOT NULL,
  cancelled_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vcards_wallet ON payments.virtual_cards(wallet_id);

-- ═══════════════════════════════════════════════════
-- CONTRACTS
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS contracts.templates (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code                TEXT NOT NULL UNIQUE,
  name                TEXT NOT NULL,
  region_code         CHAR(2) NOT NULL,
  contract_type       TEXT NOT NULL,
  content             TEXT NOT NULL,   -- Handlebars template
  required_variables  TEXT[] NOT NULL DEFAULT '{}',
  required_roles      TEXT[] NOT NULL DEFAULT '{}',
  is_active           BOOLEAN NOT NULL DEFAULT TRUE,
  version             TEXT NOT NULL DEFAULT '1.0.0',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_templates_region ON contracts.templates(region_code, is_active);

CREATE TABLE IF NOT EXISTS contracts.contracts (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id               UUID NOT NULL REFERENCES auth.agencies(id),
  template_id             UUID REFERENCES contracts.templates(id),
  contract_type           TEXT NOT NULL,
  region_code             CHAR(2) NOT NULL,
  status                  TEXT NOT NULL DEFAULT 'draft'
                            CHECK (status IN ('draft','pending_signatures','partially_signed','executed','void','expired')),
  variables               JSONB NOT NULL DEFAULT '{}',
  parties                 JSONB NOT NULL DEFAULT '[]',
  content_hash            TEXT NOT NULL,            -- SHA-256 of final rendered PDF
  pdf_url                 TEXT,
  pdf_size_bytes          INTEGER,
  blockchain_tx_hash      TEXT,
  blockchain_anchored_at  TIMESTAMPTZ,
  executed_at             TIMESTAMPTZ,
  void_reason             TEXT,
  expires_at              TIMESTAMPTZ,
  property_id             UUID REFERENCES crm.properties(id),
  tenancy_id              UUID,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contracts_agency  ON contracts.contracts(agency_id, status);
CREATE INDEX IF NOT EXISTS idx_contracts_property ON contracts.contracts(property_id) WHERE property_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS contracts.signatures (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id     UUID NOT NULL REFERENCES contracts.contracts(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES auth.users(id),
  role            TEXT NOT NULL,
  signature_hash  TEXT,       -- SHA-256 of signature data
  ip_address      INET,
  user_agent      TEXT,
  has_signed      BOOLEAN NOT NULL DEFAULT FALSE,
  signed_at       TIMESTAMPTZ,
  reminder_sent   BOOLEAN NOT NULL DEFAULT FALSE,
  reminder_at     TIMESTAMPTZ,
  UNIQUE(contract_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_signatures_contract ON contracts.signatures(contract_id);
CREATE INDEX IF NOT EXISTS idx_signatures_user     ON contracts.signatures(user_id);

-- ═══════════════════════════════════════════════════
-- TENANCY
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS tenancy.tenancies (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id         UUID NOT NULL REFERENCES auth.agencies(id),
  agent_id          UUID NOT NULL REFERENCES auth.users(id),
  property_id       UUID NOT NULL REFERENCES crm.properties(id),
  landlord_id       UUID NOT NULL REFERENCES auth.users(id),
  contract_id       UUID REFERENCES contracts.contracts(id),
  start_date        DATE NOT NULL,
  end_date          DATE,
  monthly_rent      NUMERIC(18,4) NOT NULL,
  currency          CHAR(3) NOT NULL,
  deposit_amount    NUMERIC(18,4) NOT NULL,
  deposit_scheme    TEXT,
  deposit_ref       TEXT,
  deposit_paid      BOOLEAN NOT NULL DEFAULT FALSE,
  deposit_protected BOOLEAN NOT NULL DEFAULT FALSE,
  rent_frequency    TEXT NOT NULL DEFAULT 'monthly'
                      CHECK (rent_frequency IN ('weekly','fortnightly','monthly','quarterly')),
  rent_due_day      SMALLINT NOT NULL DEFAULT 1 CHECK (rent_due_day BETWEEN 1 AND 28),
  status            TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending','active','ending','ended','terminated')),
  region_code       CHAR(2) NOT NULL,
  activated_at      TIMESTAMPTZ,
  ended_at          TIMESTAMPTZ,
  end_reason        TEXT,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tenancies_agency    ON tenancy.tenancies(agency_id, status);
CREATE INDEX IF NOT EXISTS idx_tenancies_property  ON tenancy.tenancies(property_id, status);
CREATE INDEX IF NOT EXISTS idx_tenancies_landlord  ON tenancy.tenancies(landlord_id);

CREATE TABLE IF NOT EXISTS tenancy.tenants (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenancy_id  UUID NOT NULL REFERENCES tenancy.tenancies(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL REFERENCES auth.users(id),
  is_primary  BOOLEAN NOT NULL DEFAULT FALSE,
  status      TEXT NOT NULL DEFAULT 'invited'
                CHECK (status IN ('invited','accepted','active','removed')),
  invited_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  UNIQUE(tenancy_id, user_id)
);

CREATE TABLE IF NOT EXISTS tenancy.rent_schedule (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenancy_id      UUID NOT NULL REFERENCES tenancy.tenancies(id) ON DELETE CASCADE,
  due_date        DATE NOT NULL,
  amount          NUMERIC(18,4) NOT NULL,
  currency        CHAR(3) NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','paid','partially_paid','overdue','waived','written_off')),
  period_label    TEXT NOT NULL,   -- e.g. "January 2025"
  paid_at         TIMESTAMPTZ,
  transaction_id  UUID REFERENCES payments.transactions(id),
  days_late       SMALLINT,
  late_fee        NUMERIC(18,4),
  arrears_notice  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rent_schedule_tenancy ON tenancy.rent_schedule(tenancy_id, due_date);
CREATE INDEX IF NOT EXISTS idx_rent_schedule_status  ON tenancy.rent_schedule(status, due_date)
  WHERE status IN ('pending','overdue');

CREATE TABLE IF NOT EXISTS tenancy.maintenance_requests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id             UUID NOT NULL REFERENCES auth.agencies(id),
  tenancy_id            UUID NOT NULL REFERENCES tenancy.tenancies(id),
  property_id           UUID NOT NULL REFERENCES crm.properties(id),
  title                 TEXT NOT NULL,
  description           TEXT NOT NULL,
  category              TEXT NOT NULL,
  urgency               TEXT NOT NULL DEFAULT 'normal'
                          CHECK (urgency IN ('emergency','urgent','normal','low')),
  reported_by_tenant_id UUID NOT NULL REFERENCES auth.users(id),
  status                TEXT NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open','assigned','in_progress','completed','closed','cancelled')),
  photos                TEXT[] NOT NULL DEFAULT '{}',
  contractor_id         UUID,
  job_id                UUID,
  notes                 TEXT,
  completed_at          TIMESTAMPTZ,
  reported_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_maintenance_agency    ON tenancy.maintenance_requests(agency_id, status);
CREATE INDEX IF NOT EXISTS idx_maintenance_property  ON tenancy.maintenance_requests(property_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_urgency   ON tenancy.maintenance_requests(urgency, status)
  WHERE urgency IN ('emergency','urgent') AND status NOT IN ('completed','closed');

-- ═══════════════════════════════════════════════════
-- CONTRACTORS
-- ═══════════════════════════════════════════════════

CREATE TABLE IF NOT EXISTS contractors.contractors (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL UNIQUE REFERENCES auth.users(id),
  wallet_id           UUID REFERENCES payments.wallets(id),
  business_name       TEXT NOT NULL,
  trades              TEXT[] NOT NULL DEFAULT '{}',
  region_codes        CHAR(2)[] NOT NULL DEFAULT '{}',
  phone               TEXT NOT NULL,
  email               TEXT NOT NULL,
  address_line1       TEXT,
  city                TEXT,
  postcode            TEXT,
  country_code        CHAR(2),
  geo_point           GEOMETRY(Point, 4326),
  status              TEXT NOT NULL DEFAULT 'pending_verification'
                        CHECK (status IN ('pending_verification','active','suspended','deactivated')),
  rating              NUMERIC(3,2) CHECK (rating BETWEEN 0 AND 5),
  rating_count        INTEGER NOT NULL DEFAULT 0,
  jobs_completed      INTEGER NOT NULL DEFAULT 0,
  hourly_rate         NUMERIC(10,2),
  currency            CHAR(3),
  insurance_ref       TEXT,
  insurance_expiry    DATE,
  bio                 TEXT,
  verified_at         TIMESTAMPTZ,
  verified_by         UUID REFERENCES auth.users(id),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contractors_geo    ON contractors.contractors USING GIST(geo_point);
CREATE INDEX IF NOT EXISTS idx_contractors_status ON contractors.contractors(status);
CREATE INDEX IF NOT EXISTS idx_contractors_trades ON contractors.contractors USING GIN(trades);

CREATE TABLE IF NOT EXISTS contractors.jobs (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id               UUID NOT NULL REFERENCES auth.agencies(id),
  property_id             UUID NOT NULL REFERENCES crm.properties(id),
  tenancy_id              UUID REFERENCES tenancy.tenancies(id),
  maintenance_request_id  UUID REFERENCES tenancy.maintenance_requests(id),
  contractor_id           UUID REFERENCES contractors.contractors(id),
  title                   TEXT NOT NULL,
  description             TEXT NOT NULL,
  category                TEXT NOT NULL,
  urgency                 TEXT NOT NULL DEFAULT 'normal'
                            CHECK (urgency IN ('emergency','urgent','normal','low')),
  status                  TEXT NOT NULL DEFAULT 'created'
                            CHECK (status IN ('created','posted','assigned','accepted','in_progress',
                                              'completed','verified','paid','disputed','cancelled')),
  estimated_cost          NUMERIC(18,4),
  budget_max              NUMERIC(18,4),
  actual_cost             NUMERIC(18,4),
  currency                CHAR(3) NOT NULL,
  preferred_date          DATE,
  assigned_at             TIMESTAMPTZ,
  accepted_at             TIMESTAMPTZ,
  started_at              TIMESTAMPTZ,
  completed_at            TIMESTAMPTZ,
  verified_at             TIMESTAMPTZ,
  verified_by             UUID REFERENCES auth.users(id),
  invoice_url             TEXT,
  rating                  NUMERIC(3,2),
  review                  TEXT,
  payment_reference       TEXT,
  notes                   TEXT,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_jobs_agency      ON contractors.jobs(agency_id, status);
CREATE INDEX IF NOT EXISTS idx_jobs_contractor  ON contractors.jobs(contractor_id, status)
  WHERE contractor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_jobs_property    ON contractors.jobs(property_id);

INSERT INTO _migrations (name) VALUES ('002_payments_contracts_tenancy_contractors') ON CONFLICT DO NOTHING;
COMMIT;
