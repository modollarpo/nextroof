-- ============================================================
-- Migration 004: Compliance Engine
-- Property documents, compliance checks, enhanced region data
-- ============================================================

-- ── Property Documents ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS property_documents (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id      UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  document_key     VARCHAR(100) NOT NULL,
  label            VARCHAR(255),
  status           VARCHAR(30) NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','uploaded','verified','expired','rejected')),
  file_url         TEXT,
  file_name        VARCHAR(255),
  file_size_bytes  INTEGER,
  issued_date      DATE,
  expiry_date      DATE,
  verified_at      TIMESTAMPTZ,
  verified_by      UUID REFERENCES users(id),
  rejection_reason TEXT,
  metadata         JSONB DEFAULT '{}',
  uploaded_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at       TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(property_id, document_key)
);

CREATE INDEX idx_property_documents_property  ON property_documents(property_id);
CREATE INDEX idx_property_documents_status    ON property_documents(status);
CREATE INDEX idx_property_documents_expiry    ON property_documents(expiry_date)
  WHERE expiry_date IS NOT NULL AND status = 'verified';

-- ── Compliance Check Log ───────────────────────────────────────
-- Immutable audit trail of every compliance check performed
CREATE TABLE IF NOT EXISTS compliance_checks (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id     UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  region_code     VARCHAR(5) NOT NULL,
  listing_type    VARCHAR(10) NOT NULL CHECK (listing_type IN ('rental','sale')),
  can_list        BOOLEAN NOT NULL,
  overall_score   SMALLINT NOT NULL CHECK (overall_score BETWEEN 0 AND 100),
  blockers        JSONB DEFAULT '[]',
  warnings        JSONB DEFAULT '[]',
  document_states JSONB DEFAULT '[]',
  triggered_by    UUID REFERENCES users(id),
  triggered_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_compliance_checks_property ON compliance_checks(property_id, triggered_at DESC);

-- ── Tax Calculation Log ────────────────────────────────────────
-- Record every tax calculation for audit / dispute resolution
CREATE TABLE IF NOT EXISTS tax_calculations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id      UUID REFERENCES properties(id),
  region_code      VARCHAR(5) NOT NULL,
  property_value   NUMERIC(15,2) NOT NULL,
  currency         CHAR(3) NOT NULL,
  listing_type     VARCHAR(10),
  is_non_resident  BOOLEAN DEFAULT FALSE,
  calculations     JSONB NOT NULL, -- array of TaxCalculation objects
  calculated_by    UUID REFERENCES users(id),
  calculated_at    TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_tax_calcs_property ON tax_calculations(property_id);

-- ── Enhanced Region Profiles ──────────────────────────────────
-- Ensure all 6 regions exist with full compliance metadata
-- (These upsert into existing region_profiles table)

-- GB
INSERT INTO region_profiles (
  code, name, currency, locale, timezone,
  rent_frequency, deposit_cap_weeks, deposit_cap_months,
  notice_min_days_landlord, notice_min_days_tenant,
  allowed_psps, default_psp, kyc_tier_requirements,
  eviction_notice_days, rent_controlled, right_to_rent_check,
  deposit_schemes, contract_templates, compliance_authority,
  advance_rent_cap_months, agents_licensing_required
) VALUES (
  'GB', 'United Kingdom', 'GBP', 'en-GB', 'Europe/London',
  'monthly', 5, NULL,
  60, 28,
  '["stripe","modulr","transferwise"]', 'stripe',
  '{"5000":1,"50000":2}',
  14, FALSE, TRUE,
  '["DPS","MyDeposits","TDS"]',
  '{"asa":"gb_asa_template","statutory_periodic":"gb_periodic_template","commercial":"gb_commercial_template"}',
  'Property Redress Scheme / TPO / RICS',
  NULL, TRUE -- ARLA / NAEA membership required
) ON CONFLICT (code) DO UPDATE SET
  compliance_authority = EXCLUDED.compliance_authority,
  advance_rent_cap_months = EXCLUDED.advance_rent_cap_months,
  agents_licensing_required = EXCLUDED.agents_licensing_required;

-- NG
INSERT INTO region_profiles (
  code, name, currency, locale, timezone,
  rent_frequency, deposit_cap_weeks, deposit_cap_months,
  notice_min_days_landlord, notice_min_days_tenant,
  allowed_psps, default_psp, kyc_tier_requirements,
  eviction_notice_days, rent_controlled, right_to_rent_check,
  deposit_schemes, contract_templates, compliance_authority,
  advance_rent_cap_months, agents_licensing_required
) VALUES (
  'NG', 'Nigeria', 'NGN', 'en-NG', 'Africa/Lagos',
  'monthly', NULL, NULL,
  180, 90,
  '["paystack","flutterwave","monnify"]', 'paystack',
  '{"1000000":1,"5000000":2,"20000000":3}',
  180, FALSE, FALSE,
  '[]',
  '{"tenancy_agreement":"ng_tenancy_template","deed_assignment":"ng_deed_template"}',
  'Lagos State Real Estate Regulatory Authority (LASRERA)',
  12, TRUE -- LASRERA licence required in Lagos
) ON CONFLICT (code) DO UPDATE SET
  compliance_authority = EXCLUDED.compliance_authority,
  advance_rent_cap_months = EXCLUDED.advance_rent_cap_months,
  agents_licensing_required = EXCLUDED.agents_licensing_required;

-- GH
INSERT INTO region_profiles (
  code, name, currency, locale, timezone,
  rent_frequency, deposit_cap_weeks, deposit_cap_months,
  notice_min_days_landlord, notice_min_days_tenant,
  allowed_psps, default_psp, kyc_tier_requirements,
  eviction_notice_days, rent_controlled, right_to_rent_check,
  deposit_schemes, contract_templates, compliance_authority,
  advance_rent_cap_months, agents_licensing_required
) VALUES (
  'GH', 'Ghana', 'GHS', 'en-GH', 'Africa/Accra',
  'monthly', NULL, 6,
  90, 30,
  '["paystack","flutterwave","hubtel"]', 'hubtel',
  '{"10000":1,"100000":2}',
  90, TRUE, FALSE,
  '[]',
  '{"tenancy_agreement":"gh_tenancy_template","indenture":"gh_indenture_template"}',
  'Ghana Institution of Surveyors / Rent Control Department',
  6, FALSE -- No formal licensing yet, self-regulated
) ON CONFLICT (code) DO UPDATE SET
  compliance_authority = EXCLUDED.compliance_authority,
  advance_rent_cap_months = EXCLUDED.advance_rent_cap_months,
  agents_licensing_required = EXCLUDED.agents_licensing_required;

-- KE
INSERT INTO region_profiles (
  code, name, currency, locale, timezone,
  rent_frequency, deposit_cap_weeks, deposit_cap_months,
  notice_min_days_landlord, notice_min_days_tenant,
  allowed_psps, default_psp, kyc_tier_requirements,
  eviction_notice_days, rent_controlled, right_to_rent_check,
  deposit_schemes, contract_templates, compliance_authority,
  advance_rent_cap_months, agents_licensing_required
) VALUES (
  'KE', 'Kenya', 'KES', 'en-KE', 'Africa/Nairobi',
  'monthly', NULL, 2,
  60, 30,
  '["mpesa","paystack","flutterwave"]', 'mpesa',
  '{"10000":1,"150000":2}',
  30, FALSE, FALSE,
  '[]',
  '{"tenancy_agreement":"ke_tenancy_template","sale_agreement":"ke_sale_template"}',
  'Estate Agents Registration Board (EARB)',
  2, TRUE -- EARB registration required
) ON CONFLICT (code) DO UPDATE SET
  compliance_authority = EXCLUDED.compliance_authority,
  advance_rent_cap_months = EXCLUDED.advance_rent_cap_months,
  agents_licensing_required = EXCLUDED.agents_licensing_required;

-- ZA
INSERT INTO region_profiles (
  code, name, currency, locale, timezone,
  rent_frequency, deposit_cap_weeks, deposit_cap_months,
  notice_min_days_landlord, notice_min_days_tenant,
  allowed_psps, default_psp, kyc_tier_requirements,
  eviction_notice_days, rent_controlled, right_to_rent_check,
  deposit_schemes, contract_templates, compliance_authority,
  advance_rent_cap_months, agents_licensing_required
) VALUES (
  'ZA', 'South Africa', 'ZAR', 'en-ZA', 'Africa/Johannesburg',
  'monthly', NULL, 2,
  30, 20,
  '["peach_payments","ozow","yoco"]', 'peach_payments',
  '{"25000":1,"100000":2}',
  60, FALSE, FALSE,
  '[]',
  '{"lease_agreement":"za_lease_template","otp":"za_otp_template"}',
  'Property Practitioners Regulatory Authority (PPRA)',
  NULL, TRUE -- FFC mandatory
) ON CONFLICT (code) DO UPDATE SET
  compliance_authority = EXCLUDED.compliance_authority,
  advance_rent_cap_months = EXCLUDED.advance_rent_cap_months,
  agents_licensing_required = EXCLUDED.agents_licensing_required;

-- US
INSERT INTO region_profiles (
  code, name, currency, locale, timezone,
  rent_frequency, deposit_cap_weeks, deposit_cap_months,
  notice_min_days_landlord, notice_min_days_tenant,
  allowed_psps, default_psp, kyc_tier_requirements,
  eviction_notice_days, rent_controlled, right_to_rent_check,
  deposit_schemes, contract_templates, compliance_authority,
  advance_rent_cap_months, agents_licensing_required
) VALUES (
  'US', 'United States', 'USD', 'en-US', 'America/New_York',
  'monthly', NULL, 2,
  30, 30,
  '["stripe","plaid"]', 'stripe',
  '{"10000":1,"100000":2}',
  30, FALSE, FALSE,
  '[]',
  '{"lease_agreement":"us_lease_template","purchase_agreement":"us_purchase_template"}',
  'State Real Estate Commission (varies by state)',
  NULL, TRUE -- state license required
) ON CONFLICT (code) DO UPDATE SET
  compliance_authority = EXCLUDED.compliance_authority,
  advance_rent_cap_months = EXCLUDED.advance_rent_cap_months,
  agents_licensing_required = EXCLUDED.agents_licensing_required;

-- ── Alter region_profiles to add new columns if they don't exist ─
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='region_profiles' AND column_name='compliance_authority') THEN
    ALTER TABLE region_profiles ADD COLUMN compliance_authority TEXT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='region_profiles' AND column_name='advance_rent_cap_months') THEN
    ALTER TABLE region_profiles ADD COLUMN advance_rent_cap_months SMALLINT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='region_profiles' AND column_name='agents_licensing_required') THEN
    ALTER TABLE region_profiles ADD COLUMN agents_licensing_required BOOLEAN DEFAULT FALSE;
  END IF;
END $$;

-- ── Tax rules (upsert) ─────────────────────────────────────────
-- GB SDLT
INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('GB', 'Stamp Duty Land Tax', 'GB_SDLT', 'stamp_duty', 'buyer',
  '[{"upTo":250000,"rate":0.00},{"upTo":925000,"rate":0.05},{"upTo":1500000,"rate":0.10},{"upTo":null,"rate":0.12}]',
  NULL, 'HMRC', 14,
  '["First-time buyer relief to £425,000","Transfer between spouses","Charities"]',
  'Additional 5% surcharge for second homes from Oct 2024. Non-UK residents +2%.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET brackets=EXCLUDED.brackets, notes=EXCLUDED.notes;

INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('GB', 'Capital Gains Tax on Property', 'GB_CGT', 'cgt', 'seller',
  NULL, 0.24, 'HMRC', 60,
  '["Principal Private Residence Relief","Annual CGT exemption £3,000","Letting relief"]',
  'Lower rate 18% basic-rate taxpayers. Report within 60 days of completion.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate, notes=EXCLUDED.notes;

-- NG taxes
INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('NG', 'Stamp Duty', 'NG_STAMP_DUTY', 'stamp_duty', 'buyer',
  NULL, 0.015, 'FIRS', 30, '[]', 'Additional state charges may apply.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate;

INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('NG', 'Governor''s Consent Fee', 'NG_GOVERNORS_CONSENT', 'consent_fee', 'buyer',
  NULL, 0.03, 'State Government', 90, '[]', 'Varies by state. Lagos assessed on FMV. Process takes 3-6 months.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate;

INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('NG', 'Capital Gains Tax', 'NG_CGT', 'cgt', 'seller',
  NULL, 0.10, 'FIRS', 30, '[]', '10% on profit from disposal.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate;

-- GH taxes
INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('GH', 'Stamp Duty', 'GH_STAMP_DUTY', 'stamp_duty', 'buyer',
  NULL, 0.005, 'GRA', 30, '[]', '0.5% on deed value. Pay before Lands Commission registration.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate;

INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('GH', 'Capital Gains Tax', 'GH_CGT', 'cgt', 'seller',
  NULL, 0.15, 'GRA', 30, '[]', 'Optional: 5% of gross proceeds instead of 15% of net gain.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate;

-- KE taxes
INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('KE', 'Stamp Duty', 'KE_STAMP_DUTY', 'stamp_duty', 'buyer',
  '[{"upTo":null,"rate":0.04}]', NULL, 'KRA', 30,
  '["Transfer to spouse","Inheritance transfers","First-time buyer schemes"]',
  '4% urban land, 2% agricultural. Assessed on government valuation. Pay via KRA iTax.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET brackets=EXCLUDED.brackets, notes=EXCLUDED.notes;

INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('KE', 'Capital Gains Tax', 'KE_CGT', 'cgt', 'seller',
  NULL, 0.15, 'KRA', 30,
  '["Inherited property first sale","Principal private residence"]',
  'Increased from 5% to 15% effective January 2023 (Finance Act 2022). File via iTax.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate, notes=EXCLUDED.notes;

-- ZA taxes
INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('ZA', 'Transfer Duty', 'ZA_TRANSFER_DUTY', 'transfer_duty', 'buyer',
  '[{"upTo":1100000,"rate":0.00},{"upTo":1512500,"rate":0.03},{"upTo":2117500,"rate":0.06},{"upTo":2822500,"rate":0.08},{"upTo":11000000,"rate":0.11},{"upTo":null,"rate":0.13}]',
  NULL, 'SARS', 180,
  '["VAT-registered seller (VAT applies instead)","Transfer between spouses in community of property"]',
  'Rates 2024/25. Does not apply where VAT applies.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET brackets=EXCLUDED.brackets, notes=EXCLUDED.notes;

INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('ZA', 'Capital Gains Tax', 'ZA_CGT', 'cgt', 'seller',
  NULL, 0.18, 'SARS', 365,
  '["Primary residence exclusion R2,000,000","Annual exclusion R40,000"]',
  'Effective max rate 18% (individuals). 40% inclusion × 45% marginal. Non-resident buyer withholds 5%/7.5%/10%.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate, notes=EXCLUDED.notes;

-- US taxes
INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('US', 'Federal Capital Gains Tax', 'US_FED_CGT', 'cgt', 'seller',
  '[{"upTo":47025,"rate":0.00},{"upTo":518900,"rate":0.15},{"upTo":null,"rate":0.20}]',
  NULL, 'IRS', 365,
  '["Primary residence: $250K single / $500K married","Short-term gains taxed as income"]',
  'Additional 3.8% NIIT above $200K (single). Long-term gains only (held >1yr).'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET brackets=EXCLUDED.brackets, notes=EXCLUDED.notes;

INSERT INTO tax_rules (region_code, name, rule_code, type, payer, brackets, flat_rate, authority, payment_deadline_days, exemptions, notes)
VALUES ('US', 'FIRPTA Withholding', 'US_FIRPTA', 'withholding', 'buyer',
  NULL, 0.15, 'IRS', 20,
  '["Property ≤$300,000 sold to buyer using as primary residence"]',
  'Buyer must withhold 15% of gross purchase price from foreign sellers. Remit within 20 days of closing.'
) ON CONFLICT (region_code, rule_code) DO UPDATE SET flat_rate=EXCLUDED.flat_rate, notes=EXCLUDED.notes;

-- ── Ensure tax_rules table has rule_code column ────────────────
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tax_rules' AND column_name='rule_code') THEN
    ALTER TABLE tax_rules ADD COLUMN rule_code VARCHAR(50);
    ALTER TABLE tax_rules ADD CONSTRAINT tax_rules_region_rule_code_uq UNIQUE(region_code, rule_code);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tax_rules' AND column_name='payer') THEN
    ALTER TABLE tax_rules ADD COLUMN payer VARCHAR(10) DEFAULT 'buyer' CHECK (payer IN ('buyer','seller','both'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tax_rules' AND column_name='payment_deadline_days') THEN
    ALTER TABLE tax_rules ADD COLUMN payment_deadline_days INTEGER;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='tax_rules' AND column_name='exemptions') THEN
    ALTER TABLE tax_rules ADD COLUMN exemptions JSONB DEFAULT '[]';
  END IF;
END $$;

-- ── Properties: add compliance-related fields ──────────────────
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='properties' AND column_name='has_gas') THEN
    ALTER TABLE properties ADD COLUMN has_gas BOOLEAN DEFAULT FALSE;
    ALTER TABLE properties ADD COLUMN is_hmo BOOLEAN DEFAULT FALSE;
    ALTER TABLE properties ADD COLUMN is_coastal BOOLEAN DEFAULT FALSE;
    ALTER TABLE properties ADD COLUMN has_hoa BOOLEAN DEFAULT FALSE;
    ALTER TABLE properties ADD COLUMN year_built SMALLINT;
    ALTER TABLE properties ADD COLUMN land_tenure VARCHAR(30) CHECK (land_tenure IN ('freehold','leasehold','customary','stool','commonhold'));
    ALTER TABLE properties ADD COLUMN tenure_type VARCHAR(30);
    ALTER TABLE properties ADD COLUMN requires_rental_license BOOLEAN DEFAULT FALSE;
    ALTER TABLE properties ADD COLUMN compliance_score SMALLINT DEFAULT 0;
    ALTER TABLE properties ADD COLUMN compliance_checked_at TIMESTAMPTZ;
  END IF;
END $$;

-- Populate compliance_score trigger
CREATE OR REPLACE FUNCTION update_compliance_score()
RETURNS TRIGGER AS $$
BEGIN
  -- Will be overwritten by application layer on each compliance check
  NEW.compliance_checked_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

COMMENT ON TABLE property_documents IS 'Country-specific compliance documents per property (EPC, C of O, FICA, etc.)';
COMMENT ON TABLE compliance_checks IS 'Immutable audit log of every compliance gate evaluation';
COMMENT ON TABLE tax_calculations IS 'Log of all tax calculations performed for reporting and audit';
