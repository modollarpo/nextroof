import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * nextroof — Schema reconciliation (auto-generated from entity metadata)
 *
 * Creates all entity-declared tables that were missing from the database
 * (registered by the api-gateway DataSource but never migrated). Derived from
 * RdbmsSchemaBuilder.log() so column types, defaults, indexes and foreign keys
 * match the TypeORM metadata exactly. Additive only.
 *
 * Tables created (120):
 *   - ai_training.feedback
 *   - ai_training.metacognition_evaluations
 *   - ai_training.model_performance_snapshots
 *   - ai_training.model_registry
 *   - ai_training.prediction_outcomes
 *   - ai_training.prompt_variants
 *   - ai_training.token_usage
 *   - ai_training.training_datasets
 *   - ai_training.training_examples
 *   - arrears.open_banking_consents
 *   - arrears.payment_velocity_snapshots
 *   - arrears.risk_assessments
 *   - auth.calendar_connections
 *   - auth.email_connections
 *   - blockchain.title_anchors
 *   - blockchain.verification_requests
 *   - compliance.ai_compliance_certificates
 *   - compliance.ai_compliance_checks
 *   - compliance.ai_renewal_schedules
 *   - compliance.building_safety_registrations
 *   - compliance.compliance_checks
 *   - compliance.deposit_protections
 *   - compliance.info_sheet_audits
 *   - compliance.info_sheet_records
 *   - compliance.info_sheet_templates
 *   - compliance.info_sheet_types
 *   - compliance.mtd_income_tax_estimates
 *   - compliance.mtd_submission_logs
 *   - compliance.mtd_vat_returns
 *   - compliance.parsed_leases
 *   - compliance.property_documents
 *   - compliance.right_to_rent_checks
 *   - compliance.tax_calculations
 *   - contract_signatures
 *   - contract_templates
 *   - contract_versions
 *   - contractors.jobs
 *   - contracts
 *   - contracts.templates
 *   - crm.calendar_events
 *   - crm.calendar_sync_logs
 *   - crm.commercial_leases
 *   - crm.commercial_properties
 *   - crm.communications
 *   - crm.email_campaigns
 *   - crm.email_messages
 *   - crm.email_templates
 *   - crm.email_threads
 *   - crm.marketing_campaigns
 *   - crm.marketing_channels
 *   - crm.media
 *   - crm.property_listings
 *   - crm.prospecting_lists
 *   - crm.prospecting_outreach
 *   - crm.prospecting_targets
 *   - crm.sale_progressions
 *   - crm.service_charges
 *   - crm.social_posts
 *   - diaspora.fx_rate_cache
 *   - diaspora.transfer_intents
 *   - iot.maintenance_predictions
 *   - kiki.api_keys
 *   - kiki.chat_sessions
 *   - kiki.content_generations
 *   - kiki.dynamic_prices
 *   - kiki.fraud_alerts
 *   - kiki.insurance_policies
 *   - kiki.insurance_providers
 *   - kiki.maintenance_requests
 *   - kiki.predictions
 *   - kiki.property_alert_events
 *   - kiki.property_alerts
 *   - kiki.referral_codes
 *   - kiki.referral_earnings
 *   - kiki.rent_collections
 *   - kiki.rent_mandates
 *   - kiki.short_let_bookings
 *   - kiki.short_let_properties
 *   - kiki.tenant_documents
 *   - kiki.tenant_portal_activity
 *   - kiki.tenant_reviews
 *   - kiki.workflow_execution_logs
 *   - kiki.workflow_instances
 *   - kiki.workflow_templates
 *   - marketplace.integrations
 *   - payments.card_transactions
 *   - payments.client_ledgers
 *   - payments.client_statements
 *   - payments.commission_payouts
 *   - payments.commission_records
 *   - payments.commission_splits
 *   - payments.commission_structures
 *   - payments.escrow_accounts
 *   - payments.fee_agreements
 *   - payments.fee_discounts
 *   - payments.fee_invoices
 *   - payments.fee_structures
 *   - payments.invoices
 *   - payments.ledger_entries
 *   - payments.virtual_cards
 *   - portal.property_views
 *   - portal.saved_properties
 *   - portal.saved_searches
 *   - rent_review_comparables
 *   - rent_review_history
 *   - rent_review_notices
 *   - rent_reviews
 *   - rra_compliance_audits
 *   - rra_eviction_notices
 *   - rra_property_checks
 *   - rra_tenant_rights
 *   - search.conversations
 *   - search.search_events
 *   - tenancy.conversion_batches
 *   - tenancy.conversion_records
 *   - tenancy.conversion_templates
 *   - tenancy.tenants
 *   - vision.property_analyses
 *   - vision.room_analyses
 *   - vision.virtual_staging
 *
 * Deferred (PostGIS not installed — requires extension):
 *   - contractors.contractors
 */
export class SchemaReconcile1700000000113 implements MigrationInterface {
  name = 'SchemaReconcile1700000000113';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
CREATE SCHEMA IF NOT EXISTS "ai_training";
    CREATE SCHEMA IF NOT EXISTS "arrears";
    CREATE SCHEMA IF NOT EXISTS "blockchain";
    CREATE SCHEMA IF NOT EXISTS "contractors";
    CREATE SCHEMA IF NOT EXISTS "diaspora";
    CREATE SCHEMA IF NOT EXISTS "portal";
    CREATE SCHEMA IF NOT EXISTS "search";
    CREATE SCHEMA IF NOT EXISTS "vision"
    `);
    await qr.query(`
CREATE TYPE "tenancy"."conversion_batches_conversiontype_enum" AS ENUM('ast_to_periodic', 'periodic_to_fixed', 'custom');
    CREATE TYPE "tenancy"."conversion_batches_status_enum" AS ENUM('draft', 'processing', 'completed', 'failed');
    CREATE TYPE "tenancy"."conversion_records_status_enum" AS ENUM('pending', 'processing', 'completed', 'failed', 'skipped');
    CREATE TYPE "public"."rra_property_checks_overallstatus_enum" AS ENUM('compliant', 'non_compliant', 'partially_compliant', 'pending_review');
    CREATE TYPE "public"."rra_eviction_notices_noticetype_enum" AS ENUM('section_8', 'section_8_ground', 'section_13_rent_increase', 'tenant_notice');
    CREATE TYPE "public"."rra_eviction_notices_status_enum" AS ENUM('draft', 'served', 'valid', 'invalid', 'challenged', 'expired', 'court_submitted', 'court_order');
    CREATE TYPE "crm"."marketing_campaigns_campaigntype_enum" AS ENUM('portal_syndication', 'social_media', 'email_blast', 'featured_listing', 'brochure');
    CREATE TYPE "crm"."marketing_campaigns_status_enum" AS ENUM('draft', 'scheduled', 'running', 'paused', 'completed');
    CREATE TYPE "crm"."marketing_channels_channeltype_enum" AS ENUM('rightmove', 'zoopla', 'onthemarket', 'facebook', 'instagram', 'google', 'linkedin', 'email', 'sms');
    CREATE TYPE "crm"."property_listings_status_enum" AS ENUM('active', 'paused', 'expired', 'removed');
    CREATE TYPE "crm"."social_posts_status_enum" AS ENUM('draft', 'scheduled', 'posted', 'failed');
    CREATE TYPE "crm"."email_campaigns_status_enum" AS ENUM('draft', 'scheduled', 'sending', 'sent', 'failed');
    CREATE TYPE "compliance"."info_sheet_types_category_enum" AS ENUM('tenancy_start', 'rent_increase', 'annual', 'end_of_tenancy', 'complaint', 'safety');
    CREATE TYPE "compliance"."info_sheet_types_frequency_enum" AS ENUM('once_at_start', 'annual', 'on_change', 'on_request');
    CREATE TYPE "compliance"."info_sheet_types_deliverymethod_enum" AS ENUM('email', 'post', 'hand_delivered', 'portal');
    CREATE TYPE "compliance"."info_sheet_records_status_enum" AS ENUM('pending', 'sent', 'acknowledged', 'overdue', 'failed')
    `);
    await qr.query(`
CREATE TABLE "payments"."ledger_entries" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "walletId" character varying NOT NULL, "transactionId" character varying NOT NULL, "entryType" character varying NOT NULL, "amount" numeric(18,6) NOT NULL, "balanceAfter" numeric(18,6) NOT NULL, "currency" character varying(3) NOT NULL, "description" character varying, "postedAt" TIMESTAMP NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_6efcb84411d3f08b08450ae75d5" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."escrow_accounts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenancyId" character varying NOT NULL, "type" character varying NOT NULL, "amount" numeric(18,6) NOT NULL, "currency" character varying(3) NOT NULL, "status" character varying NOT NULL DEFAULT 'held', "smartReleaseTrigger" character varying NOT NULL, "releaseToWalletId" character varying NOT NULL, "releasedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_4d065b88217295bb812ff7b2af2" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."virtual_cards" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "walletId" character varying NOT NULL, "ownerId" character varying NOT NULL, "type" character varying NOT NULL, "lastFour" character varying(4) NOT NULL, "expiryMonth" integer NOT NULL, "expiryYear" integer NOT NULL, "encryptedPan" character varying NOT NULL, "encryptedCvv" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'active', "dailyLimit" numeric(18,6) NOT NULL DEFAULT '0', "monthlyLimit" numeric(18,6) NOT NULL DEFAULT '0', "spentToday" numeric(18,6) NOT NULL DEFAULT '0', "spentMonth" numeric(18,6) NOT NULL DEFAULT '0', "mccWhitelist" jsonb, "isCampaignCard" boolean NOT NULL DEFAULT false, "campaignRef" character varying, "expiresAt" TIMESTAMP, "frozenAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_733e137730f42fc12d597705515" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."card_transactions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "cardId" character varying NOT NULL, "merchantName" character varying NOT NULL, "merchantId" character varying NOT NULL, "mcc" character varying NOT NULL, "amount" numeric(18,6) NOT NULL, "currency" character varying(3) NOT NULL, "status" character varying NOT NULL DEFAULT 'approved', "fraudScore" double precision, "declineReason" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b8134a1a069b742d44cfffe7418" PRIMARY KEY ("id"));
    CREATE TABLE "contracts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "organization_id" character varying NOT NULL, "property_id" character varying, "tenancy_id" character varying, "type" character varying NOT NULL, "reference_number" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'draft', "parties" jsonb NOT NULL DEFAULT '[]', "document_url" character varying, "ipfs_hash" character varying, "blockchain_tx" character varying, "start_date" TIMESTAMP, "end_date" TIMESTAMP, "region" character varying(10) NOT NULL DEFAULT 'GB', "currency" character varying(3) NOT NULL DEFAULT 'GBP', "metadata" jsonb, "executed_at" TIMESTAMP, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_ce227fa22f9ac18af5f5485a1b6" UNIQUE ("reference_number"), CONSTRAINT "PK_2c7b8f3a7b1acdd49497d83d0fb" PRIMARY KEY ("id"));
    CREATE TABLE "contract_signatures" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "contract_id" character varying NOT NULL, "user_id" character varying NOT NULL, "party_role" character varying NOT NULL, "signature_url" character varying, "ip_address" character varying, "device_fingerprint" character varying, "signed_at" TIMESTAMP, "hmac_hash" character varying, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_79f2c300992cf6a16a3f7f8b06f" PRIMARY KEY ("id"));
    CREATE TABLE "contract_templates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "organization_id" character varying, "name" character varying NOT NULL, "type" character varying NOT NULL, "region" character varying(10) NOT NULL, "content" text NOT NULL, "variables" jsonb NOT NULL DEFAULT '{}', "is_active" boolean NOT NULL DEFAULT true, "version" integer NOT NULL DEFAULT '1', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_59af2fd9eadd293fe10fdb2c702" PRIMARY KEY ("id"));
    CREATE TABLE "contract_versions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "contract_id" character varying NOT NULL, "version" integer NOT NULL, "changed_by" character varying NOT NULL, "change_reason" character varying, "document_url" character varying, "diff" jsonb, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d975932f14e4d73be73188e295f" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."feedback" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "predictionId" character varying NOT NULL, "source" character varying(50) NOT NULL, "contentType" character varying(50) NOT NULL, "rating" smallint NOT NULL, "comment" text, "sentiment" character varying(20) NOT NULL DEFAULT 'useful', "userId" character varying, "agencyId" character varying, "propertyId" character varying, "outcome" character varying(30), "outcomeNotes" text, "outcomeRecordedAt" TIMESTAMP, "aiInput" jsonb, "aiOutput" jsonb, "promptId" character varying, "promptVersion" integer, "modelName" character varying(100), "modelVersion" character varying, "confidence" numeric(6,4), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_8389f9e087a57689cd5be8b2b13" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."prediction_outcomes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "predictionId" character varying NOT NULL, "predictionType" character varying(50) NOT NULL, "modelName" character varying(100) NOT NULL, "modelVersion" character varying NOT NULL, "predictedScore" numeric(6,4), "predictedConfidence" numeric(6,4), "actualValue" numeric(18,2), "actualOutcome" character varying(30), "errorAbsolute" numeric(10,6), "errorRelative" numeric(8,4), "entityType" character varying, "entityId" character varying, "agencyId" character varying, "resolved" boolean NOT NULL DEFAULT false, "resolvedAt" TIMESTAMP, "resolutionNotes" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b58301c7c0e954eb4c93fc7807a" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."model_registry" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "modelName" character varying(100) NOT NULL, "version" character varying NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'draft', "config" jsonb NOT NULL DEFAULT '{}', "systemPrompt" text, "deployment" character varying, "avgRating" numeric(8,4), "totalFeedbackCount" integer NOT NULL DEFAULT '0', "positiveFeedbackCount" integer NOT NULL DEFAULT '0', "accuracyRate" numeric(8,4), "avgConfidence" numeric(8,4), "avgAbsoluteError" numeric(10,4), "trafficPercentage" numeric(5,2) NOT NULL DEFAULT '100', "abTestGroupId" character varying, "isControl" boolean NOT NULL DEFAULT false, "avgCostPerCall" numeric(10,4), "totalCalls" integer NOT NULL DEFAULT '0', "totalCost" numeric(12,4) NOT NULL DEFAULT '0', "createdBy" character varying, "promotedAt" TIMESTAMP, "deprecatedAt" TIMESTAMP, "deprecationReason" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ab5547e9cddf7f8abf6c462bd64" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."prompt_variants" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "promptName" character varying(100) NOT NULL, "variantName" character varying(50) NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'draft', "systemPrompt" text NOT NULL, "userPromptTemplate" text NOT NULL, "variables" jsonb, "trafficPercentage" numeric(5,2) NOT NULL DEFAULT '50', "avgRating" numeric(8,4), "sampleCount" integer NOT NULL DEFAULT '0', "avgTokensUsed" numeric(10,4), "avgLatencyMs" numeric(10,4), "confidenceInterval" numeric(6,4), "pValue" numeric(6,4), "isStatisticallySignificant" boolean NOT NULL DEFAULT false, "isControl" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_29b168f0d76d8a65977c9cdbe84" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."training_datasets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "description" character varying, "purpose" character varying(30) NOT NULL, "status" character varying(30) NOT NULL, "exampleCount" integer NOT NULL DEFAULT '0', "totalTokens" integer NOT NULL DEFAULT '0', "avgQualityScore" numeric(8,4), "schema_" jsonb NOT NULL DEFAULT '[]', "storageUrl" character varying, "storageFormat" character varying, "filters" jsonb NOT NULL DEFAULT '{}', "minRating" integer, "dateFrom" TIMESTAMP, "dateTo" TIMESTAMP, "lastUsedAt" TIMESTAMP, "usedByModel" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_6d8660e92ce3da668618fdc8562" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."training_examples" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "datasetId" character varying NOT NULL, "exampleType" character varying(50) NOT NULL, "input" jsonb NOT NULL, "output" jsonb NOT NULL, "preferred" jsonb, "qualityScore" numeric(4,2), "status" character varying(20) NOT NULL DEFAULT 'curated', "feedbackId" character varying, "predictionId" character varying, "curatedBy" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_3e25ab895f28833e51482352f2a" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."metacognition_evaluations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "predictionId" character varying NOT NULL, "evaluationType" character varying(50) NOT NULL, "selfConfidence" numeric(6,4) NOT NULL, "calibratedConfidence" numeric(6,4), "uncertaintyEstimate" numeric(6,4), "uncertaintyReason" text, "consistencyRuns" integer, "consistencyScore" numeric(6,4), "selfCritique" text, "knownLimitations" text, "shouldRefuse" boolean NOT NULL DEFAULT false, "refusalReason" text, "wasCorrect" boolean, "calibrationBucket" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_35e75f4f7af9e172c84dad4b0dd" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."model_performance_snapshots" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "modelName" character varying(100) NOT NULL, "modelVersion" character varying NOT NULL, "snapshotDate" date NOT NULL, "totalPredictions" integer NOT NULL, "totalFeedback" integer NOT NULL, "avgRating" numeric(6,4), "avgConfidence" numeric(6,4), "accuracyRate" numeric(8,4), "avgAbsoluteError" numeric(10,4), "totalCost" numeric(12,4), "avgCostPerCall" numeric(10,4), "calibrationError" numeric(6,4), "abTestGroupId" character varying, "liftVsControl" numeric(6,4), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e3258c24ddce90893b7bd468f9e" PRIMARY KEY ("id"));
    CREATE TABLE "tenancy"."conversion_batches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "totalTenancies" integer NOT NULL DEFAULT '0', "convertedCount" integer NOT NULL DEFAULT '0', "failedCount" integer NOT NULL DEFAULT '0', "pendingCount" integer NOT NULL DEFAULT '0', "conversionType" "tenancy"."conversion_batches_conversiontype_enum" NOT NULL, "status" "tenancy"."conversion_batches_status_enum" NOT NULL DEFAULT 'draft', "scheduledDate" TIMESTAMP WITH TIME ZONE, "completedDate" TIMESTAMP WITH TIME ZONE, "createdBy" character varying, "notes" text, "metadata" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a2dcae315ae10ff09b1b876c187" PRIMARY KEY ("id"));
    CREATE TABLE "tenancy"."conversion_records" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "batchId" character varying NOT NULL, "tenancyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "landlordId" character varying, "tenantIds" jsonb NOT NULL DEFAULT '[]', "previousType" character varying, "newType" character varying, "previousTerms" jsonb NOT NULL DEFAULT '{}', "newTerms" jsonb NOT NULL DEFAULT '{}', "status" "tenancy"."conversion_records_status_enum" NOT NULL DEFAULT 'pending', "convertedAt" TIMESTAMP WITH TIME ZONE, "error" text, "noticeGivenAt" TIMESTAMP WITH TIME ZONE, "noticePeriodDays" integer, "rraCompliant" boolean NOT NULL DEFAULT false, "complianceChecks" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_10e680e5d3299c820ed416e28c1" PRIMARY KEY ("id"));
    CREATE TABLE "tenancy"."conversion_templates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "conversionType" character varying NOT NULL, "templateContent" text NOT NULL, "variables" jsonb NOT NULL DEFAULT '[]', "isDefault" boolean NOT NULL DEFAULT false, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_52d5bcd4b4c9547fade358be069" PRIMARY KEY ("id"));
    CREATE TABLE "rra_property_checks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "agencyId" character varying NOT NULL, "regionCode" character varying(2) NOT NULL DEFAULT 'GB', "checkedAt" TIMESTAMP WITH TIME ZONE, "overallStatus" "public"."rra_property_checks_overallstatus_enum" NOT NULL DEFAULT 'pending_review', "checks" jsonb NOT NULL DEFAULT '{}', "decentHomesStandard" boolean NOT NULL DEFAULT false, "awaabsLaw" boolean NOT NULL DEFAULT false, "smokeAlarms" boolean NOT NULL DEFAULT false, "coAlarms" boolean NOT NULL DEFAULT false, "epcMinRating" character varying(2) NOT NULL DEFAULT 'E', "gasSafetyValid" boolean NOT NULL DEFAULT false, "eicrValid" boolean NOT NULL DEFAULT false, "electricalSafetyValid" boolean NOT NULL DEFAULT false, "propertyOmbudsman" boolean NOT NULL DEFAULT false, "depositProtected" boolean NOT NULL DEFAULT false, "howToRentGuideProvided" boolean NOT NULL DEFAULT false, "rightToRentChecked" boolean NOT NULL DEFAULT false, "hmoLicenceValid" boolean, "nextReviewDate" TIMESTAMP WITH TIME ZONE, "notes" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2b11a9ef9c252339bfe0208a09d" PRIMARY KEY ("id"));
    CREATE TABLE "rra_eviction_notices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "tenancyId" character varying NOT NULL, "noticeType" "public"."rra_eviction_notices_noticetype_enum" NOT NULL, "groundNumber" character varying, "servedBy" character varying, "servedAt" TIMESTAMP WITH TIME ZONE, "validUntil" TIMESTAMP WITH TIME ZONE, "noticePeriodDays" integer, "tenantId" character varying, "landlordId" character varying, "status" "public"."rra_eviction_notices_status_enum" NOT NULL DEFAULT 'draft', "challengeGrounds" text, "courtOutcome" text, "solicitorRef" character varying, "metadata" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c906c13d510cdfa270d65587336" PRIMARY KEY ("id"));
    CREATE TABLE "rra_tenant_rights" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenantId" character varying NOT NULL, "tenancyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "rightToDepositProtection" boolean NOT NULL DEFAULT true, "rightToPetRequest" boolean NOT NULL DEFAULT true, "rightToChallengeEviction" boolean NOT NULL DEFAULT true, "rightToNoticeBoard" boolean NOT NULL DEFAULT true, "rightToPortableDeposit" boolean NOT NULL DEFAULT true, "depositTransferred" boolean NOT NULL DEFAULT false, "portabilityScore" integer, "ombudsmanEnrolled" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_786b1691bd06b8ba8c291ad059b" PRIMARY KEY ("id"));
    CREATE TABLE "rra_compliance_audits" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "action" character varying NOT NULL, "checkType" character varying, "previousStatus" character varying, "newStatus" character varying, "performedBy" character varying, "performedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "notes" text, "evidence" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1e4eb8f921bbe40a9b09f9f2223" PRIMARY KEY ("id"));
    CREATE TABLE "rent_reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenancy_id" character varying NOT NULL, "landlord_id" character varying NOT NULL, "tenant_id" character varying NOT NULL, "property_id" character varying NOT NULL, "agency_id" character varying NOT NULL, "reviewType" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'scheduled', "current_rent" numeric(18,4) NOT NULL, "proposed_rent" numeric(18,4), "proposed_increase_pct" numeric(6,2), "proposed_increase_amount" numeric(18,4), "currency" character varying(3) NOT NULL DEFAULT 'GBP', "market_rent_estimate" numeric(18,4), "market_rent_source" character varying, "effective_date" TIMESTAMP, "response_deadline" TIMESTAMP, "landlord_notice_date" TIMESTAMP, "tenant_notice_date" TIMESTAMP, "region_code" character varying(2) NOT NULL DEFAULT 'GB', "notes" text, "metadata" jsonb NOT NULL DEFAULT '{}', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0ceda2cf804a58a3cba5cc37ea3" PRIMARY KEY ("id"));
    CREATE TABLE "rent_review_comparables" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "review_id" character varying NOT NULL, "property_id" character varying, "address" text, "bedrooms" smallint, "bathrooms" smallint, "sqm" numeric(8,2), "rent_amount" numeric(18,4) NOT NULL, "rent_per_sqm" numeric(10,4), "distance_meters" integer, "source" character varying, "fetched_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), CONSTRAINT "PK_def1f828d6cd898c08932b0cedd" PRIMARY KEY ("id"));
    CREATE TABLE "rent_review_history" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "review_id" character varying NOT NULL, "action" character varying NOT NULL, "previous_value" text, "new_value" text, "performed_by" character varying, "performed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(), "notes" text, CONSTRAINT "PK_a0ef2723877d0faf92c911eae1b" PRIMARY KEY ("id"));
    CREATE TABLE "rent_review_notices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "review_id" character varying NOT NULL, "notice_type" character varying NOT NULL, "served_by" character varying NOT NULL, "served_at" TIMESTAMP WITH TIME ZONE, "valid_until" TIMESTAMP, "tenant_id" character varying NOT NULL, "landlord_id" character varying NOT NULL, "property_id" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'draft', "notice_content" text, "delivery_method" character varying, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0fc3fb7c51faf484171bc8c6150" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."marketing_campaigns" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "name" character varying NOT NULL, "campaignType" "crm"."marketing_campaigns_campaigntype_enum" NOT NULL, "status" "crm"."marketing_campaigns_status_enum" NOT NULL DEFAULT 'draft', "channels" jsonb NOT NULL DEFAULT '[]', "budget" numeric(12,2), "budgetSpent" numeric(12,2) NOT NULL DEFAULT '0', "currency" character varying(3) NOT NULL DEFAULT 'GBP', "targetAudience" jsonb NOT NULL DEFAULT '{}', "startDate" TIMESTAMP WITH TIME ZONE, "endDate" TIMESTAMP WITH TIME ZONE, "impressions" integer NOT NULL DEFAULT '0', "clicks" integer NOT NULL DEFAULT '0', "enquiries" integer NOT NULL DEFAULT '0', "conversionCount" integer NOT NULL DEFAULT '0', "aiGeneratedContent" jsonb NOT NULL DEFAULT '{}', "metadata" jsonb NOT NULL DEFAULT '{}', "createdBy" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2601ceb29654c2a8adfddf2abbf" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."marketing_channels" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "channelType" "crm"."marketing_channels_channeltype_enum" NOT NULL, "channelId" character varying, "config" jsonb NOT NULL DEFAULT '{}', "isActive" boolean NOT NULL DEFAULT true, "lastPostedAt" TIMESTAMP WITH TIME ZONE, "totalPosts" integer NOT NULL DEFAULT '0', "totalImpressions" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d97e4271e6ae236bd41312e0e70" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."property_listings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "channelType" character varying NOT NULL, "externalId" character varying, "externalUrl" text, "status" "crm"."property_listings_status_enum" NOT NULL DEFAULT 'active', "syncedAt" TIMESTAMP WITH TIME ZONE, "expiresAt" TIMESTAMP WITH TIME ZONE, "impressions" integer NOT NULL DEFAULT '0', "clicks" integer NOT NULL DEFAULT '0', "enquiries" integer NOT NULL DEFAULT '0', "metadata" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_02e2417a501b0c611f347e39793" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."social_posts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "campaignId" character varying, "channelType" character varying NOT NULL, "content" text NOT NULL, "mediaUrls" jsonb NOT NULL DEFAULT '[]', "scheduledAt" TIMESTAMP WITH TIME ZONE, "postedAt" TIMESTAMP WITH TIME ZONE, "status" "crm"."social_posts_status_enum" NOT NULL DEFAULT 'draft', "externalPostId" character varying, "engagement" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2161864ea79f14525b8804bd7ff" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."email_campaigns" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying, "campaignId" character varying, "name" character varying NOT NULL, "subject" text NOT NULL, "bodyHtml" text NOT NULL, "recipientCount" integer NOT NULL DEFAULT '0', "sentCount" integer NOT NULL DEFAULT '0', "openCount" integer NOT NULL DEFAULT '0', "clickCount" integer NOT NULL DEFAULT '0', "bounceCount" integer NOT NULL DEFAULT '0', "unsubscribeCount" integer NOT NULL DEFAULT '0', "scheduledAt" TIMESTAMP WITH TIME ZONE, "sentAt" TIMESTAMP WITH TIME ZONE, "status" "crm"."email_campaigns_status_enum" NOT NULL DEFAULT 'draft', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_72bad329795785308e66d562350" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."mtd_vat_returns" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "periodKey" character varying NOT NULL, "periodStart" TIMESTAMP NOT NULL, "periodEnd" TIMESTAMP NOT NULL, "totalSales" numeric(18,6) NOT NULL, "totalExempt" numeric(18,6) NOT NULL, "totalVatDue" numeric(18,6) NOT NULL, "totalVatReclaimed" numeric(18,6) NOT NULL, "netVatDue" numeric(18,6) NOT NULL, "status" character varying NOT NULL DEFAULT 'draft', "submissionRef" character varying, "hmrcRef" character varying, "submittedAt" TIMESTAMP, "acceptedAt" TIMESTAMP, "dueDate" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_59e5f5c34d7450dd3ab17048140" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."mtd_income_tax_estimates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "userId" character varying NOT NULL, "taxYear" character varying NOT NULL, "quarterlyEstimates" jsonb, "totalIncome" numeric(18,6) NOT NULL, "totalExpenses" numeric(18,6) NOT NULL, "taxableProfit" numeric(18,6) NOT NULL, "estimatedTax" numeric(18,6) NOT NULL, "status" character varying NOT NULL DEFAULT 'draft', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_552215b4b2eef4498cbaf8edcf7" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."mtd_submission_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "returnType" character varying NOT NULL, "periodKey" character varying NOT NULL, "status" character varying NOT NULL, "requestPayload" jsonb, "responsePayload" jsonb, "errorMessage" character varying, "submittedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_19513293910024e679089adc005" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."prospecting_lists" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "agentId" character varying NOT NULL, "name" character varying NOT NULL, "description" text, "targetArea" character varying NOT NULL, "minPropertyValue" numeric(18,2), "maxPropertyValue" numeric(18,2), "propertyTypes" jsonb NOT NULL DEFAULT '[]', "status" character varying NOT NULL DEFAULT 'draft', "totalProperties" integer NOT NULL DEFAULT '0', "matchedProperties" integer NOT NULL DEFAULT '0', "estimatedConversionRate" numeric(5,2), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ee16e5a9063a30c797efb7732a9" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."prospecting_targets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "listId" uuid NOT NULL, "propertyId" character varying NOT NULL, "sellerName" character varying, "sellerPhone" character varying, "sellerEmail" character varying, "matchScore" integer NOT NULL DEFAULT '0', "matchReasons" jsonb NOT NULL DEFAULT '[]', "estimatedValue" numeric(18,2), "estimatedFee" numeric(18,2), "outreachStatus" character varying NOT NULL DEFAULT 'not_contacted', "outreachChannel" character varying, "lastContactedAt" TIMESTAMP, "contactAttempts" integer NOT NULL DEFAULT '0', "notes" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1679b3d0a64f0cdda0df2948c74" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."prospecting_outreach" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "targetId" uuid NOT NULL, "channel" character varying NOT NULL, "direction" character varying NOT NULL, "subject" character varying, "body" text NOT NULL, "aiGenerated" boolean NOT NULL DEFAULT false, "sentAt" TIMESTAMP, "deliveredAt" TIMESTAMP, "openedAt" TIMESTAMP, "respondedAt" TIMESTAMP, "templateId" character varying, "metadata" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f362435787db0e3d49d3a7c3da7" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."info_sheet_types" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "description" text, "regionCode" character varying(2) NOT NULL DEFAULT 'GB', "category" "compliance"."info_sheet_types_category_enum" NOT NULL, "mandatory" boolean NOT NULL DEFAULT true, "legalReference" text, "frequency" "compliance"."info_sheet_types_frequency_enum" NOT NULL DEFAULT 'once_at_start', "deliveryMethod" "compliance"."info_sheet_types_deliverymethod_enum" NOT NULL DEFAULT 'email', "retentionMonths" integer NOT NULL DEFAULT '24', "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_4514dee1e62021ec393faac2774" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."info_sheet_records" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenancyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "agencyId" character varying NOT NULL, "infoSheetTypeId" character varying NOT NULL, "tenantId" character varying, "deliveredAt" TIMESTAMP WITH TIME ZONE, "deliveryMethod" character varying, "deliveryProof" jsonb NOT NULL DEFAULT '{}', "acknowledgedAt" TIMESTAMP WITH TIME ZONE, "acknowledgedBy" character varying, "documentUrl" text, "version" integer NOT NULL DEFAULT '1', "sentBy" character varying, "notes" text, "status" "compliance"."info_sheet_records_status_enum" NOT NULL DEFAULT 'pending', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_69707105386ef72f4b291774621" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."info_sheet_templates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "infoSheetTypeId" character varying NOT NULL, "name" character varying NOT NULL, "contentHtml" text NOT NULL, "contentText" text, "variables" jsonb NOT NULL DEFAULT '[]', "version" integer NOT NULL DEFAULT '1', "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_aa23e0cc4cda8c0fb877abf3738" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."info_sheet_audits" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenancyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "agencyId" character varying NOT NULL, "totalRequired" integer NOT NULL DEFAULT '0', "totalDelivered" integer NOT NULL DEFAULT '0', "totalPending" integer NOT NULL DEFAULT '0', "totalOverdue" integer NOT NULL DEFAULT '0', "lastAuditAt" TIMESTAMP WITH TIME ZONE, "nextAuditAt" TIMESTAMP WITH TIME ZONE, "complianceScore" numeric(5,2) NOT NULL DEFAULT '0', "issues" jsonb NOT NULL DEFAULT '[]', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_fd227450ac58c7604b28e7a6605" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."fee_structures" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "description" character varying, "feeType" character varying NOT NULL, "calculationType" character varying NOT NULL, "baseRate" numeric(10,4) NOT NULL, "tiers" jsonb, "currency" character varying(3) NOT NULL, "vatApplicable" boolean NOT NULL DEFAULT true, "vatRate" numeric(10,4) NOT NULL DEFAULT '0', "frequency" character varying NOT NULL, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d634078deb9cf5ceb5788ad9b53" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."fee_agreements" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "clientId" character varying NOT NULL, "propertyId" character varying NOT NULL, "tenancyId" character varying, "feeStructureId" character varying NOT NULL, "agreedRate" numeric(10,4) NOT NULL, "agreedAmount" numeric(18,6) NOT NULL, "currency" character varying(3) NOT NULL, "discountPercent" numeric(10,4) NOT NULL DEFAULT '0', "discountAmount" numeric(18,6) NOT NULL DEFAULT '0', "startDate" TIMESTAMP NOT NULL, "endDate" TIMESTAMP, "status" character varying NOT NULL DEFAULT 'active', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_115ac040ed4a9ed5d0157408b04" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."fee_invoices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "clientId" character varying NOT NULL, "feeAgreementId" character varying NOT NULL, "propertyId" character varying NOT NULL, "invoiceId" character varying, "periodStart" TIMESTAMP NOT NULL, "periodEnd" TIMESTAMP NOT NULL, "description" character varying, "amount" numeric(18,6) NOT NULL, "vatAmount" numeric(18,6) NOT NULL, "total" numeric(18,6) NOT NULL, "currency" character varying(3) NOT NULL, "status" character varying NOT NULL DEFAULT 'draft', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_6916959219c76dfb86ecc822ab0" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."fee_discounts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "discountType" character varying NOT NULL, "value" numeric(10,4) NOT NULL, "validFrom" TIMESTAMP NOT NULL, "validUntil" TIMESTAMP NOT NULL, "maxUses" integer, "usedCount" integer NOT NULL DEFAULT '0', "applicableFeeTypes" jsonb, "isActive" boolean NOT NULL DEFAULT true, "code" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_5b6943d666ff399a3c51917a236" UNIQUE ("code"), CONSTRAINT "PK_f6a215e6332ee7ca614a8613e83" PRIMARY KEY ("id"));
    CREATE TABLE "auth"."email_connections" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "agencyId" character varying NOT NULL, "provider" character varying NOT NULL, "email" character varying NOT NULL, "accessToken" text NOT NULL, "refreshToken" text, "tokenExpiry" TIMESTAMP, "imapHost" character varying, "imapPort" integer, "smtpHost" character varying, "smtpPort" integer, "syncEnabled" boolean NOT NULL DEFAULT true, "lastSyncedAt" TIMESTAMP, "syncState" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_7190425eab77d1c9a75a0e36573" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."email_messages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "connectionId" uuid NOT NULL, "agencyId" character varying NOT NULL, "externalId" character varying NOT NULL, "threadId" character varying, "direction" character varying NOT NULL, "from" character varying NOT NULL, "to" jsonb NOT NULL DEFAULT '[]', "cc" jsonb NOT NULL DEFAULT '[]', "subject" character varying NOT NULL, "body" text NOT NULL, "bodyHtml" text, "receivedAt" TIMESTAMP, "sentAt" TIMESTAMP, "isRead" boolean NOT NULL DEFAULT false, "isStarred" boolean NOT NULL DEFAULT false, "hasAttachments" boolean NOT NULL DEFAULT false, "attachments" jsonb NOT NULL DEFAULT '[]', "category" character varying NOT NULL DEFAULT 'general', "leadId" character varying, "clientId" character varying, "propertyId" character varying, "conversationId" character varying, "aiSummary" text, "aiCategory" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_922cad79d5a315f5d1d06b077da" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."email_templates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "category" character varying NOT NULL, "subject" character varying NOT NULL, "bodyHtml" text NOT NULL, "bodyText" text, "variables" jsonb NOT NULL DEFAULT '[]', "isActive" boolean NOT NULL DEFAULT true, "usageCount" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_06c564c515d8cdb40b6f3bfbbb4" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."email_threads" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "subject" character varying NOT NULL, "participants" jsonb NOT NULL DEFAULT '[]', "lastMessageAt" TIMESTAMP, "messageCount" integer NOT NULL DEFAULT '0', "propertyId" character varying, "leadId" character varying, "clientId" character varying, "category" character varying NOT NULL DEFAULT 'general', "isArchived" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1f14199869568a456ff0bdc86a9" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."commission_structures" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "type" character varying NOT NULL, "applicability" character varying NOT NULL, "tiers" jsonb, "flatRate" numeric(10,4), "minAmount" numeric(18,6), "maxAmount" numeric(18,6), "currency" character varying(3) NOT NULL, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_0ce5b56c984be9309812e7b3696" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."commission_records" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "agentId" character varying NOT NULL, "structureId" character varying NOT NULL, "propertyId" character varying NOT NULL, "tenancyId" character varying, "transactionId" character varying NOT NULL, "type" character varying NOT NULL, "baseAmount" numeric(18,6) NOT NULL, "commissionAmount" numeric(18,6) NOT NULL, "currency" character varying(3) NOT NULL, "commissionRate" numeric(10,4) NOT NULL, "status" character varying NOT NULL DEFAULT 'pending', "approvedBy" character varying, "approvedAt" TIMESTAMP, "paidAt" TIMESTAMP, "payoutId" character varying, "notes" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_753b698adb502ac64230051f361" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."commission_payouts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "agentId" character varying NOT NULL, "periodStart" TIMESTAMP NOT NULL, "periodEnd" TIMESTAMP NOT NULL, "totalAmount" numeric(18,6) NOT NULL, "currency" character varying(3) NOT NULL, "recordCount" integer NOT NULL DEFAULT '0', "status" character varying NOT NULL DEFAULT 'pending', "paidAt" TIMESTAMP, "paymentReference" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_5ab2e1f7982ac213a3838c2944a" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."commission_splits" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "agentId" character varying NOT NULL, "propertyId" character varying, "splitType" character varying NOT NULL, "splitValue" numeric(10,4) NOT NULL, "leadSource" character varying, "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_3196ba3f44d69a8c7a32d35eb88" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."client_ledgers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "clientId" character varying NOT NULL, "clientType" character varying NOT NULL, "propertyId" character varying, "tenancyId" character varying, "currency" character varying(3) NOT NULL, "balance" numeric(18,6) NOT NULL DEFAULT '0', "frozenAmount" numeric(18,6) NOT NULL DEFAULT '0', "availableBalance" numeric(18,6) NOT NULL DEFAULT '0', "lastTransactionAt" TIMESTAMP, "status" character varying NOT NULL DEFAULT 'active', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_17ca0cf2e32eef2662e4c382772" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."invoices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "clientId" character varying NOT NULL, "ledgerId" character varying NOT NULL, "invoiceNumber" character varying NOT NULL, "propertyId" character varying, "tenancyId" character varying, "lineItems" jsonb, "subtotal" numeric(18,6) NOT NULL, "vatAmount" numeric(18,6) NOT NULL, "vatRate" numeric(10,4) NOT NULL, "total" numeric(18,6) NOT NULL, "currency" character varying(3) NOT NULL, "status" character varying NOT NULL DEFAULT 'draft', "issuedAt" TIMESTAMP, "dueAt" TIMESTAMP, "paidAt" TIMESTAMP, "paymentReference" character varying, "notes" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_bf8e0f9dd4558ef209ec111782d" UNIQUE ("invoiceNumber"), CONSTRAINT "PK_668cef7c22a427fd822cc1be3ce" PRIMARY KEY ("id"));
    CREATE TABLE "payments"."client_statements" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "clientId" character varying NOT NULL, "ledgerId" character varying NOT NULL, "periodStart" TIMESTAMP NOT NULL, "periodEnd" TIMESTAMP NOT NULL, "openingBalance" numeric(18,6) NOT NULL, "closingBalance" numeric(18,6) NOT NULL, "totalCredits" numeric(18,6) NOT NULL, "totalDebits" numeric(18,6) NOT NULL, "transactionCount" integer NOT NULL DEFAULT '0', "generatedAt" TIMESTAMP, "pdfUrl" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_8be1305b9cf69d6013a734a035b" PRIMARY KEY ("id"));
    CREATE TABLE "auth"."calendar_connections" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "provider" character varying NOT NULL, "accessToken" text NOT NULL, "refreshToken" text, "tokenExpiry" TIMESTAMP, "calendarId" character varying, "calendarName" character varying, "syncToken" character varying, "lastSyncedAt" TIMESTAMP, "isActive" boolean NOT NULL DEFAULT true, "syncDirection" character varying NOT NULL DEFAULT 'bidirectional', "metadata" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c2f78ae03c2e2a9389f6d8ddc64" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."calendar_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "agencyId" character varying NOT NULL, "externalId" character varying, "calendarConnectionId" uuid, "title" character varying NOT NULL, "description" text, "location" character varying, "startTime" TIMESTAMP WITH TIME ZONE NOT NULL, "endTime" TIMESTAMP WITH TIME ZONE NOT NULL, "allDay" boolean NOT NULL DEFAULT false, "eventType" character varying NOT NULL DEFAULT 'other', "propertyId" character varying, "leadId" character varying, "tenancyId" character varying, "status" character varying NOT NULL DEFAULT 'confirmed', "recurrenceRule" character varying, "reminderMinutes" integer, "attendees" jsonb NOT NULL DEFAULT '[]', "metadata" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_faf5391d232322a87cdd1c6f30c" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."calendar_sync_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "connectionId" uuid NOT NULL, "direction" character varying NOT NULL, "eventsSynced" integer NOT NULL DEFAULT '0', "eventsFailed" integer NOT NULL DEFAULT '0', "errors" jsonb NOT NULL DEFAULT '[]', "duration" integer, "syncedAt" TIMESTAMP NOT NULL, CONSTRAINT "PK_9b04be3899fc8336d5d6cba75e1" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."ai_compliance_checks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "checkType" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'pending', "result" jsonb, "score" numeric(5,2), "issues" jsonb, "recommendations" jsonb, "checkedAt" TIMESTAMP, "nextCheckAt" TIMESTAMP, "modelVersion" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a477389b2881749363413da5469" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."ai_compliance_certificates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "certificateType" character varying NOT NULL, "validFrom" TIMESTAMP NOT NULL, "validUntil" TIMESTAMP NOT NULL, "overallScore" numeric(5,2) NOT NULL, "checksPassed" integer NOT NULL DEFAULT '0', "checksTotal" integer NOT NULL DEFAULT '0', "documentUrl" character varying, "status" character varying NOT NULL DEFAULT 'active', "issuedAt" TIMESTAMP, "revokedAt" TIMESTAMP, "revokedReason" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1aba462d129398490055ba8f6c3" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."ai_renewal_schedules" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "documentType" character varying NOT NULL, "currentExpiryDate" TIMESTAMP NOT NULL, "renewalLeadTimeDays" integer NOT NULL DEFAULT '30', "nextRenewalDate" TIMESTAMP NOT NULL, "autoRenew" boolean NOT NULL DEFAULT false, "status" character varying NOT NULL DEFAULT 'active', "lastReminderAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_efba10d808dc5dcca1a6be7aeaa" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."insurance_policies" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "provider" character varying, "policyType" character varying NOT NULL, "policyNumber" character varying, "premium" numeric(10,2) NOT NULL, "premiumFrequency" character varying, "coverageAmount" integer, "excessAmount" integer, "startDate" TIMESTAMP, "endDate" TIMESTAMP, "renewalDate" TIMESTAMP, "status" character varying, "documentUrl" character varying, "coverage" jsonb, "notes" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_69af1d3a19277d1a822c9b13bf1" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."insurance_providers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "logoUrl" character varying, "website" character varying, "supportedTypes" jsonb, "apiEndpoint" character varying, "rating" integer, "isActive" boolean, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1b917328814bb47bfdf32f01a0a" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."referral_codes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "referrerId" character varying NOT NULL, "code" character varying NOT NULL, "referrerType" character varying, "commissionPercent" integer, "commissionFlat" integer, "maxUses" integer NOT NULL DEFAULT '0', "useCount" integer NOT NULL DEFAULT '0', "expiresAt" TIMESTAMP, "status" character varying NOT NULL DEFAULT 'active', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_99f08e2ed9d39d8ce902f5f1f41" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."referral_earnings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "referralCodeId" character varying NOT NULL, "referrerId" character varying NOT NULL, "referredTenancyId" character varying, "referredPropertyId" character varying, "amount" numeric(10,2) NOT NULL, "currency" character varying(3) NOT NULL DEFAULT 'GBP', "type" character varying, "status" character varying, "paidAt" TIMESTAMP, "notes" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_d5fa5a611a6f0f5d7f4907ab92b" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."api_keys" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "key" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'active', "scopes" jsonb, "lastUsedAt" TIMESTAMP, "expiresAt" TIMESTAMP, "rateLimit" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_5c8a79801b44bd27b79228e1dad" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."communications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "senderId" character varying NOT NULL, "leadId" character varying, "clientId" character varying, "channel" character varying NOT NULL, "direction" character varying NOT NULL, "subject" character varying, "body" text NOT NULL, "threadId" character varying NOT NULL, "attachments" text array NOT NULL DEFAULT '{}', "aiDrafted" boolean NOT NULL DEFAULT false, "sentAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_29ec793018d5d5ca19d40149e87" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."media" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" uuid NOT NULL, "agencyId" character varying NOT NULL, "mediaType" character varying NOT NULL, "url" character varying NOT NULL, "thumbnailUrl" character varying, "filename" character varying, "sizeBytes" integer, "sortOrder" integer, "caption" character varying, "isPrimary" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f4e0fcac36e050de337b670d8bd" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."sale_progressions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "offerId" character varying NOT NULL, "propertyId" character varying NOT NULL, "buyerId" character varying NOT NULL, "stage" character varying NOT NULL DEFAULT 'memorandum_of_sale', "checks" jsonb NOT NULL DEFAULT '{}', "notes" text, "completedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b954cb247813500817b7e55736a" PRIMARY KEY ("id"));
    CREATE TABLE "portal"."saved_properties" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "propertyId" uuid NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a2464e260f954bc376bd0d17ae9" PRIMARY KEY ("id"));
    CREATE TABLE "portal"."saved_searches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "name" character varying, "filters" jsonb NOT NULL, "alertFrequency" character varying NOT NULL DEFAULT 'instant', "isActive" boolean NOT NULL DEFAULT true, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d9a53c71ccc5cf66dcdc5b33dfe" PRIMARY KEY ("id"));
    CREATE TABLE "portal"."property_views" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "userId" character varying, "sessionId" character varying, "viewedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_af59c050eb84bbf1700199d5f1a" PRIMARY KEY ("id"));
    CREATE TABLE "contracts"."templates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying NOT NULL, "name" character varying NOT NULL, "regionCode" character varying NOT NULL, "contractType" character varying NOT NULL, "content" text NOT NULL, "requiredVariables" text array NOT NULL DEFAULT '{}', "requiredRoles" text array NOT NULL DEFAULT '{}', "isActive" boolean NOT NULL DEFAULT true, "version" character varying NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_be38737bf339baf63b1daeffb55" UNIQUE ("code"), CONSTRAINT "PK_515948649ce0bbbe391de702ae5" PRIMARY KEY ("id"));
    CREATE TABLE "tenancy"."tenants" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenancyId" uuid NOT NULL, "userId" character varying NOT NULL, "isPrimary" boolean NOT NULL DEFAULT false, "status" character varying NOT NULL DEFAULT 'invited', CONSTRAINT "PK_53be67a04681c66b87ee27c9321" PRIMARY KEY ("id"));
    CREATE TABLE "contractors"."jobs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "tenancyId" character varying, "maintenanceRequestId" character varying, "contractorId" uuid, "title" character varying NOT NULL, "description" text NOT NULL, "category" character varying NOT NULL, "urgency" character varying NOT NULL, "status" character varying NOT NULL DEFAULT 'created', "estimatedCost" numeric(18,4), "budgetMax" numeric(18,4), "actualCost" numeric(18,4), "currency" character varying(3) NOT NULL, "preferredDate" TIMESTAMP, "assignedAt" TIMESTAMP, "acceptedAt" TIMESTAMP, "startedAt" TIMESTAMP, "completedAt" TIMESTAMP, "verifiedAt" TIMESTAMP, "verifiedBy" character varying, "invoiceUrl" character varying, "rating" double precision, "review" text, "paymentReference" character varying, "notes" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_cf0a6c42b72fcc7f7c237def345" PRIMARY KEY ("id"));
    CREATE TABLE "marketplace"."integrations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying NOT NULL, "slug" character varying NOT NULL, "category" character varying NOT NULL, "type" character varying NOT NULL, "description" text, "logoUrl" character varying, "isPublished" boolean NOT NULL DEFAULT false, "configSchema" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9adcdc6d6f3922535361ce641e8" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."predictions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "entityType" character varying NOT NULL, "entityId" character varying NOT NULL, "predictionType" character varying NOT NULL, "modelName" character varying NOT NULL, "modelVersion" character varying NOT NULL, "score" numeric(6,4), "confidence" numeric(6,4), "result" jsonb, "features" jsonb, "recommendation" text, "validUntil" TIMESTAMP, "expiresAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b92c9e4db595214b289f5e28adc" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."content_generations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "entityType" character varying NOT NULL, "entityId" character varying NOT NULL, "contentType" character varying NOT NULL, "prompt" text NOT NULL, "output" text NOT NULL, "model" character varying NOT NULL, "tokensUsed" integer NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ead88b56ad549a63e42c3448d8d" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."dynamic_prices" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "suggestedPrice" numeric(18,2) NOT NULL, "currentPrice" numeric(18,2) NOT NULL, "deltaPct" numeric(6,2) NOT NULL, "reasoning" text, "validUntil" TIMESTAMP NOT NULL, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9a5711af8798cd6ddbdaa059343" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."fraud_alerts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "entityType" character varying NOT NULL, "entityId" character varying NOT NULL, "fraudScore" numeric(6,4) NOT NULL, "signals" jsonb NOT NULL, "status" character varying NOT NULL DEFAULT 'open', "reviewedBy" character varying, "reviewedAt" TIMESTAMP, "resolution" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d1e5b58078239461d43d906f08e" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."property_documents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "documentKey" character varying(100) NOT NULL, "label" character varying, "status" character varying NOT NULL DEFAULT 'pending', "fileUrl" character varying, "fileName" character varying, "fileSizeBytes" integer, "issuedDate" date, "expiryDate" date, "verifiedAt" TIMESTAMP, "verifiedBy" character varying, "rejectionReason" text, "metadata" jsonb NOT NULL DEFAULT '{}', "uploadedAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_325aeeeb5044657915b10c4ecb2" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."compliance_checks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "regionCode" character varying(5) NOT NULL, "listingType" character varying(10) NOT NULL, "canList" boolean NOT NULL, "overallScore" smallint NOT NULL, "blockers" jsonb NOT NULL DEFAULT '[]', "warnings" jsonb NOT NULL DEFAULT '[]', "documentStates" jsonb NOT NULL DEFAULT '[]', "triggeredBy" character varying, "triggeredAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e64798895fdb89aaef6ca4595a7" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."tax_calculations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying, "regionCode" character varying(5) NOT NULL, "propertyValue" numeric(15,2) NOT NULL, "currency" character varying(3) NOT NULL, "listingType" character varying(10), "isNonResident" boolean NOT NULL DEFAULT false, "calculations" jsonb NOT NULL, "calculatedBy" character varying, "calculatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2336d6892ee3f8738d374f10b76" PRIMARY KEY ("id"));
    CREATE TABLE "blockchain"."title_anchors" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "agencyId" character varying NOT NULL, "chain" character varying NOT NULL DEFAULT 'polygon', "network" character varying NOT NULL DEFAULT 'amoy', "documentType" character varying NOT NULL, "documentHash" character varying NOT NULL, "metadataHash" character varying NOT NULL, "ipfsCid" character varying, "txHash" character varying, "contractAddress" character varying NOT NULL, "tokenId" character varying, "blockNumber" bigint, "gasUsed" bigint, "anchoredAt" TIMESTAMP, "status" character varying NOT NULL DEFAULT 'pending', "submittedBy" character varying, "verifiedCount" integer NOT NULL DEFAULT '0', "lastVerifiedAt" TIMESTAMP, "revokedAt" TIMESTAMP, "revokedReason" text, "metadata" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_81dd63c28b92d2efb17b572e728" UNIQUE ("txHash"), CONSTRAINT "PK_81551037e093fb8191e7c18212f" PRIMARY KEY ("id"));
    CREATE TABLE "blockchain"."verification_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "anchorId" uuid NOT NULL, "requestedBy" character varying, "requesterIp" inet, "result" character varying, "onChainHash" character varying, "localHash" character varying, "chainConfirmed" boolean, "latencyMs" integer, "verifiedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c5d405ea25e8abd5b0b096a4f6f" PRIMARY KEY ("id"));
    CREATE TABLE "arrears"."risk_assessments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenancyId" character varying NOT NULL, "tenantUserId" character varying, "assessmentDate" date NOT NULL, "riskLevel" character varying NOT NULL, "probability30d" numeric(5,4) NOT NULL, "probability60d" numeric(5,4) NOT NULL, "probability90d" numeric(5,4) NOT NULL, "compositeScore" numeric(5,4) NOT NULL, "paymentVelocityScore" numeric(5,4), "daysLateTrendScore" numeric(5,4), "missedPaymentsScore" numeric(5,4), "incomeStabilityScore" numeric(5,4), "rentToIncomeScore" numeric(5,4), "communicationScore" numeric(5,4), "seasonalScore" numeric(5,4), "signals" jsonb NOT NULL DEFAULT '[]', "recommendedAction" character varying NOT NULL, "actionDeadline" date, "modelVersion" character varying NOT NULL DEFAULT '1.0.0', "openBankingDataUsed" boolean NOT NULL DEFAULT false, "notifiedAgent" boolean NOT NULL DEFAULT false, "notifiedAt" TIMESTAMP, "resolved" boolean NOT NULL DEFAULT false, "resolvedAt" TIMESTAMP, "outcome" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2717ff3f294d30390a712653d63" PRIMARY KEY ("id"));
    CREATE TABLE "arrears"."open_banking_consents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "tenancyId" character varying NOT NULL, "provider" character varying NOT NULL, "providerRef" character varying NOT NULL, "accessToken" character varying NOT NULL, "refreshToken" character varying, "scope" text array NOT NULL DEFAULT '{}', "status" character varying NOT NULL DEFAULT 'active', "expiresAt" TIMESTAMP NOT NULL, "lastFetchedAt" TIMESTAMP, "grantedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_39cfbac290fd6976bc025a05ea8" PRIMARY KEY ("id"));
    CREATE TABLE "arrears"."payment_velocity_snapshots" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tenancyId" character varying NOT NULL, "snapshotDate" date NOT NULL, "avgDaysLate" numeric(5,2), "paymentsOnTime" smallint, "paymentsLate" smallint, "paymentsMissed" smallint, "trendDirection" character varying, CONSTRAINT "PK_88838942f239fe3a0e3814b7ca6" PRIMARY KEY ("id"));
    CREATE TABLE "search"."conversations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying, "sessionId" character varying NOT NULL, "regionCode" character varying(2), "messages" jsonb NOT NULL DEFAULT '[]', "lastFilters" jsonb, "resultCount" integer, "resolvedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_ee34f4f7ced4ec8681f26bf04ef" PRIMARY KEY ("id"));
    CREATE TABLE "search"."search_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "conversationId" character varying, "userId" character varying, "sessionId" character varying NOT NULL, "queryText" text NOT NULL, "parsedIntent" character varying, "filters" jsonb, "resultCount" integer, "clickedIds" uuid array, "latencyMs" integer, "modelUsed" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c933651b7dda11e9107d4898f16" PRIMARY KEY ("id"));
    CREATE TABLE "vision"."property_analyses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "propertyId" character varying NOT NULL, "agencyId" character varying NOT NULL, "triggeredBy" character varying, "status" character varying NOT NULL DEFAULT 'pending', "totalSqmMeasured" numeric(8,2), "roomCount" smallint, "rooms" jsonb NOT NULL DEFAULT '[]', "overallCondition" character varying, "conditionScore" smallint, "issuesDetected" jsonb NOT NULL DEFAULT '[]', "estimatedRefurbCost" numeric(12,2), "estimatedRefurbLow" numeric(12,2), "estimatedRefurbHigh" numeric(12,2), "currency" character varying(3), "refurbBreakdown" jsonb NOT NULL DEFAULT '[]', "virtualTourUrl" character varying, "floorPlanUrl" character varying, "imagesAnalysed" smallint, "modelVersion" character varying, "confidence" numeric(4,3), "processingMs" integer, "completedAt" TIMESTAMP, "errorMessage" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_af101997a7949d938eb6eaadd76" PRIMARY KEY ("id"));
    CREATE TABLE "vision"."room_analyses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "analysisId" uuid NOT NULL, "roomType" character varying NOT NULL, "roomIndex" smallint NOT NULL, "lengthM" numeric(5,2), "widthM" numeric(5,2), "heightM" numeric(5,2), "sqm" numeric(7,2), "condition" character varying, "issues" jsonb NOT NULL DEFAULT '[]', "features" text array NOT NULL DEFAULT '{}', "imageUrl" character varying, "confidence" numeric(4,3), CONSTRAINT "PK_96c4defa0120769e4dac43cd07e" PRIMARY KEY ("id"));
    CREATE TABLE "diaspora"."transfer_intents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "propertyId" character varying, "tenancyId" character varying, "transferType" character varying NOT NULL, "sourceCurrency" character varying(3) NOT NULL, "sourceAmount" numeric(18,4) NOT NULL, "sourceCountry" character varying(2) NOT NULL, "destCurrency" character varying(3) NOT NULL, "destAmount" numeric(18,4), "destCountry" character varying(2) NOT NULL, "destBankName" character varying, "destAccountEnc" character varying, "destRoutingEnc" character varying, "fxRate" numeric(16,8), "fxProvider" character varying, "fxQuoteId" character varying, "fxQuoteExpiresAt" TIMESTAMP, "fxFee" numeric(12,4), "totalCost" numeric(18,4), "purposeCode" character varying, "cbnApprovalRef" character varying, "boaApprovalRef" character varying, "firaDeclarationRef" character varying, "sanctionsChecked" boolean NOT NULL DEFAULT false, "sanctionsResult" character varying, "amlChecked" boolean NOT NULL DEFAULT false, "amlResult" character varying, "status" character varying NOT NULL DEFAULT 'draft', "providerRef" character varying, "failureReason" text, "submittedAt" TIMESTAMP, "completedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_3667cb85f53808e0a31769f3c2b" PRIMARY KEY ("id"));
    CREATE TABLE "diaspora"."fx_rate_cache" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "fromCurrency" character varying(3) NOT NULL, "toCurrency" character varying(3) NOT NULL, "rate" numeric(16,8) NOT NULL, "bid" numeric(16,8), "ask" numeric(16,8), "provider" character varying NOT NULL, "fetchedAt" TIMESTAMP NOT NULL DEFAULT now(), "expiresAt" TIMESTAMP NOT NULL, CONSTRAINT "PK_b9b3aaae5f4ed1789ce4bdfbd8d" PRIMARY KEY ("id"));
    CREATE TABLE "iot"."maintenance_predictions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "deviceId" character varying NOT NULL, "propertyId" character varying NOT NULL, "predictionType" character varying NOT NULL, "failureProbability" numeric(5,4) NOT NULL, "predictedFailureAt" TIMESTAMP, "confidence" numeric(5,4), "signals" jsonb NOT NULL DEFAULT '[]', "recommendedAction" text NOT NULL, "urgency" character varying NOT NULL DEFAULT 'normal', "jobId" character varying, "acknowledged" boolean NOT NULL DEFAULT false, "acknowledgedBy" character varying, "acknowledgedAt" TIMESTAMP, "outcome" character varying, "modelVersion" character varying NOT NULL DEFAULT '1.0.0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9d67e45323a8a61e05f188a5324" PRIMARY KEY ("id"));
    CREATE TABLE "ai_training"."token_usage" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "service" character varying(50) NOT NULL, "deployment" character varying(100) NOT NULL, "tokensUsed" integer NOT NULL, "cachedTokens" integer NOT NULL DEFAULT '0', "costUsd" numeric(12,6), "modelVersion" character varying, "metadata" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_b85b17103d77d9695632654729d" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."property_alerts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "alertType" character varying(30) NOT NULL, "frequency" character varying NOT NULL DEFAULT 'instant', "filters" jsonb, "propertyId" character varying, "isActive" boolean NOT NULL DEFAULT true, "lastTriggeredAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_32898867905bfc71d2c7cf9f176" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."property_alert_events" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "alertId" character varying NOT NULL, "userId" character varying NOT NULL, "propertyId" character varying NOT NULL, "alertType" character varying(30) NOT NULL, "message" text NOT NULL, "oldValue" text, "newValue" text, "triggeredAt" TIMESTAMP NOT NULL DEFAULT now(), "readAt" TIMESTAMP, CONSTRAINT "PK_de1b072a4eb63a2df22fc808d5e" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."deposit_protections" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "tenancyId" character varying NOT NULL, "tenantId" character varying, "tenantName" character varying NOT NULL, "amount" numeric(10,2) NOT NULL, "currency" character varying(3) NOT NULL DEFAULT 'GBP', "scheme" character varying, "depositReference" character varying, "certificateUrl" character varying, "protectedAt" TIMESTAMP, "status" character varying, "schemeResponse" character varying, "repaymentStatus" character varying, "repaymentAmount" integer, "repaidAt" TIMESTAMP, "disputeStatus" character varying, "notes" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_25f7d9c399d174b49ff9b93c501" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."building_safety_registrations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "buildingName" character varying NOT NULL, "buildingAddress" character varying, "buildingHeight" character varying, "buildingStories" integer, "buildingUse" character varying, "registrationNumber" character varying, "registrationStatus" character varying, "registeredAt" TIMESTAMP, "nextAssessmentDate" TIMESTAMP, "safetyAssessments" jsonb, "fireRiskAssessment" jsonb, "complianceDocuments" jsonb, "responsiblePerson" character varying, "responsiblePersonEmail" character varying, "accountablePerson" character varying, "principalContractor" character varying, "completionCertificate" character varying, "notes" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_58af72266c3cba6a9756be9cef9" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."right_to_rent_checks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "tenantId" character varying NOT NULL, "tenantName" character varying NOT NULL, "shareCode" character varying, "documentType" character varying, "documentUrl" character varying, "checkType" character varying, "result" character varying, "status" character varying, "expiryDate" TIMESTAMP, "checkedAt" TIMESTAMP, "checkedById" character varying, "notes" character varying, "documentAnalysis" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_19249343e37669b20b6e4f00066" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."rent_mandates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "tenancyId" character varying NOT NULL, "tenantId" character varying, "tenantName" character varying NOT NULL, "tenantEmail" character varying NOT NULL, "mandateId" character varying, "redirectUrl" character varying, "status" character varying, "maxAmount" numeric(10,2) NOT NULL DEFAULT '0', "reference" character varying, "scheme" character varying, "nextCollectionDate" TIMESTAMP, "cancelledAt" TIMESTAMP, "failureReason" character varying(255), "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_832187b004ccc3564025fa47de2" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."rent_collections" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "mandateId" character varying NOT NULL, "tenancyId" character varying NOT NULL, "paymentId" character varying, "amount" numeric(10,2) NOT NULL, "currency" character varying(3) NOT NULL DEFAULT 'GBP', "dueDate" TIMESTAMP NOT NULL, "collectedAt" TIMESTAMP, "status" character varying NOT NULL DEFAULT 'pending', "failureReason" character varying(255), "chargeDate" TIMESTAMP, "retryCount" integer, "nextRetryDate" TIMESTAMP, "invoiceId" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_024b82681a79a95cb146adc360a" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."chat_sessions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" character varying NOT NULL, "agencyId" character varying NOT NULL, "tenantId" character varying, "tenancyId" character varying, "role" character varying(30) NOT NULL, "status" character varying NOT NULL DEFAULT 'active', "messageCount" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_efc151a4aafa9a28b73dedc485f" PRIMARY KEY ("id"));
    CREATE TABLE "vision"."virtual_staging" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "mediaId" character varying NOT NULL, "originalImageUrl" character varying NOT NULL, "stagedImageUrl" character varying, "stagedImageKey" character varying, "roomType" character varying(30) NOT NULL, "style" character varying(30) NOT NULL, "aiDescription" text, "revisedPrompt" text, "status" character varying NOT NULL DEFAULT 'pending', "errorMessage" character varying, "requestedById" character varying NOT NULL, "completedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_4baed4fcae9b1ab3bb80578afef" PRIMARY KEY ("id"));
    CREATE TABLE "compliance"."parsed_leases" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "tenancyId" character varying, "fileUrl" character varying NOT NULL, "fileName" character varying, "fileSizeBytes" integer, "rentAmount" numeric(12,2), "rentFrequency" character varying, "depositAmount" numeric(12,2), "depositScheme" character varying, "termMonths" integer, "startDate" character varying, "endDate" character varying, "breakClauseDate" character varying, "breakClauseNoticeMonths" integer, "landlordName" character varying, "tenantNames" jsonb, "specialClauses" jsonb, "keyClausesSummary" text, "rawExtraction" text, "confidence" numeric(5,4) NOT NULL DEFAULT '0', "status" character varying NOT NULL DEFAULT 'pending', "errorMessage" character varying, "uploadedById" character varying NOT NULL, "parsedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_970f606787a8bbe2379037f83ce" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."commercial_properties" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "propertyType" character varying, "useClass" character varying, "floorArea" character varying, "parkingSpaces" integer, "epcRating" character varying, "epcExpiry" TIMESTAMP, "serviceCharge" integer, "serviceChargePeriod" character varying, "insuranceCost" integer, "businessRates" integer, "energyPerformance" character varying, "amenities" jsonb, "certifications" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a3516596474b6eca60c04ba29f8" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."commercial_leases" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "tenantName" character varying NOT NULL, "tenantId" character varying, "leaseType" character varying, "rentAmount" numeric(12,2) NOT NULL, "rentFrequency" character varying(10) NOT NULL DEFAULT 'yearly', "rentReviewType" character varying, "rentReviewPeriod" character varying, "termYears" integer, "startDate" TIMESTAMP, "endDate" TIMESTAMP, "breakDate" TIMESTAMP, "breakNoticeMonths" integer, "status" character varying, "securityOfTenure" character varying, "permittedUse" text, "serviceChargeIncluded" boolean, "insuranceIncluded" boolean, "depositAmount" integer, "depositScheme" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_fe70eb534e7193ed92d1388af45" PRIMARY KEY ("id"));
    CREATE TABLE "crm"."service_charges" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "leaseId" character varying, "amount" numeric(12,2) NOT NULL, "period" character varying, "dueDate" TIMESTAMP, "paidAt" TIMESTAMP, "status" character varying, "description" text, "breakdown" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_fbc71db406b4ba5b7450a4663f8" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."short_let_properties" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "listingName" character varying, "description" text, "maxGuests" integer, "bedrooms" integer, "nightRate" numeric(10,2) NOT NULL, "weekRate" numeric(10,2), "cleaningFee" numeric(10,2), "depositAmount" numeric(10,2), "minNights" integer, "maxNights" integer, "checkInTime" character varying, "checkOutTime" character varying, "amenities" jsonb, "houseRules" jsonb, "photos" jsonb, "cancellationPolicy" character varying, "status" character varying NOT NULL DEFAULT 'active', "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c5540c03d82d803f59c4eb0202d" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."short_let_bookings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "propertyId" character varying NOT NULL, "guestName" character varying NOT NULL, "guestEmail" character varying, "guestPhone" character varying, "checkIn" TIMESTAMP NOT NULL, "checkOut" TIMESTAMP NOT NULL, "guests" integer NOT NULL, "totalAmount" numeric(10,2) NOT NULL, "depositPaid" numeric(10,2), "source" character varying, "status" character varying, "confirmedAt" TIMESTAMP, "cancelledAt" TIMESTAMP, "notes" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d1badca6a62eb41e1b8ba452c4d" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."maintenance_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "tenantId" character varying NOT NULL, "propertyId" character varying NOT NULL, "category" character varying NOT NULL, "priority" character varying NOT NULL, "title" character varying NOT NULL, "description" text NOT NULL, "status" character varying, "assignedTo" character varying, "scheduledAt" TIMESTAMP, "completedAt" TIMESTAMP, "estimatedCost" integer, "actualCost" integer, "resolutionNotes" text, "tenantRating" integer, "tenantFeedback" text, "attachments" jsonb, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_c1521eb67c471accae8c531f9fe" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."tenant_documents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "tenantId" character varying NOT NULL, "name" character varying NOT NULL, "type" character varying NOT NULL, "url" character varying, "fileSize" integer, "uploadedBy" character varying, "sharedWithTenant" boolean, "viewedAt" TIMESTAMP, "notes" text, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_9790c9cdb14cfc71b69a5dd5506" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."tenant_reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "tenantId" character varying NOT NULL, "propertyId" character varying NOT NULL, "tenancyId" character varying, "rating" integer NOT NULL, "reviewText" text, "category" character varying, "isPublished" boolean, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_ac1e415746defae2a751a2dd408" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."tenant_portal_activity" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "tenantId" character varying NOT NULL, "activityType" character varying NOT NULL, "description" text, "referenceType" character varying, "referenceId" character varying, "metadata" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_c5a0a63d85fea5e41f0c51656e7" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."workflow_templates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "name" character varying NOT NULL, "description" character varying, "category" character varying NOT NULL, "triggerType" character varying, "triggerConfig" jsonb, "steps" jsonb NOT NULL, "isActive" boolean, "version" integer, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_de336a1fce23ad3261d49423eae" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."workflow_instances" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "agencyId" character varying NOT NULL, "templateId" character varying NOT NULL, "triggeredBy" character varying, "triggerEntityType" character varying, "triggerEntityId" character varying, "status" character varying, "currentStep" integer, "contextData" jsonb, "startedAt" TIMESTAMP, "completedAt" TIMESTAMP, "errorMessage" character varying, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_90cc94e44ff8b7b7869f50e4fc4" PRIMARY KEY ("id"));
    CREATE TABLE "kiki"."workflow_execution_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "instanceId" character varying NOT NULL, "stepIndex" integer NOT NULL, "actionType" character varying NOT NULL, "status" character varying, "input" text, "output" text, "errorMessage" text, "executedAt" TIMESTAMP, "createdAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f2ddf71959d3f8fbdfe77a6922b" PRIMARY KEY ("id"))
    `);
    await qr.query(`
CREATE INDEX "IDX_85a8fafdd4050ed1e56e5ac404" ON "payments"."ledger_entries" ("walletId", "postedAt");
    CREATE INDEX "IDX_0ed52da6c4b2ae713ac04fff72" ON "payments"."escrow_accounts" ("tenancyId");
    CREATE INDEX "IDX_b98e0391c3d9bfe7fde50226a8" ON "payments"."virtual_cards" ("walletId");
    CREATE INDEX "IDX_e7015f6fef8de2c831955fb4b8" ON "payments"."card_transactions" ("cardId", "createdAt");
    CREATE INDEX "IDX_9c21ab958d01d7d0c01cfe33a5" ON "contracts" ("organization_id", "status");
    CREATE INDEX "IDX_59a7946f56cddfd6f80fafda48" ON "ai_training"."feedback" ("createdAt");
    CREATE INDEX "IDX_48289e978cb84a3ae31a096ab3" ON "ai_training"."feedback" ("contentType", "rating");
    CREATE INDEX "IDX_2c4d2d93f83b12f65c164eea4d" ON "ai_training"."feedback" ("predictionId");
    CREATE INDEX "IDX_0487ba4f4b66d9eba26ad6013e" ON "ai_training"."prediction_outcomes" ("modelName", "modelVersion");
    CREATE INDEX "IDX_d4fab4d1488b2b2e9954fd5aab" ON "ai_training"."prediction_outcomes" ("predictionType", "createdAt");
    CREATE INDEX "IDX_7a85d63e195b8580627de4282c" ON "ai_training"."model_registry" ("status");
    CREATE UNIQUE INDEX "IDX_fc82270dca0b3f2adb494dc16f" ON "ai_training"."model_registry" ("modelName", "version");
    CREATE INDEX "IDX_506ac942ac9bfc35d268763fb9" ON "ai_training"."prompt_variants" ("promptName", "status");
    CREATE INDEX "IDX_e524e14a8679301996005f2e8d" ON "ai_training"."training_datasets" ("purpose");
    CREATE INDEX "IDX_c312a861438917f680b55be42f" ON "ai_training"."training_datasets" ("status");
    CREATE INDEX "IDX_bea6829dcce060cd1c76981228" ON "ai_training"."training_examples" ("exampleType");
    CREATE INDEX "IDX_845e8fb035cb9f27ca757cd4db" ON "ai_training"."training_examples" ("datasetId");
    CREATE INDEX "IDX_02b5cd08ee79feea1f875ef576" ON "ai_training"."metacognition_evaluations" ("evaluationType");
    CREATE INDEX "IDX_68637aad188f491ba537da7ea2" ON "ai_training"."metacognition_evaluations" ("predictionId");
    CREATE INDEX "IDX_3be7de5a8dfb9cf35db40cb57f" ON "ai_training"."model_performance_snapshots" ("modelName", "modelVersion", "snapshotDate");
    CREATE INDEX "IDX_4621e7a03e5d678b4047d0ccca" ON "tenancy"."conversion_batches" ("agencyId", "conversionType");
    CREATE INDEX "IDX_85cccc7590447db70acdfe22fa" ON "tenancy"."conversion_batches" ("agencyId", "status");
    CREATE INDEX "IDX_358b6f78557f6852f77e620fed" ON "tenancy"."conversion_records" ("propertyId");
    CREATE INDEX "IDX_7977de42c08b6bfc378fdf2bf0" ON "tenancy"."conversion_records" ("tenancyId");
    CREATE INDEX "IDX_3dbf457b47eede83632546649a" ON "tenancy"."conversion_records" ("batchId", "status");
    CREATE INDEX "IDX_7a924d837228ce7a9d76c5ca94" ON "tenancy"."conversion_templates" ("agencyId", "conversionType");
    CREATE INDEX "IDX_504805b7e9c2a9987a48cf7dd1" ON "rra_property_checks" ("overallStatus");
    CREATE INDEX "IDX_254afcb72359b988aeab89930e" ON "rra_property_checks" ("propertyId", "agencyId");
    CREATE INDEX "IDX_c4bded0576c48a7015ebad1c3e" ON "rra_eviction_notices" ("status");
    CREATE INDEX "IDX_ac853bf0ed512fac52d5efe695" ON "rra_eviction_notices" ("tenancyId");
    CREATE INDEX "IDX_e78610e6b81d6abe9ae3ee4049" ON "rra_eviction_notices" ("propertyId");
    CREATE INDEX "IDX_a4e7c84b251c74d4bb39a3fd75" ON "rra_tenant_rights" ("tenancyId");
    CREATE INDEX "IDX_323ef6f3616e40fe0f314aac6c" ON "rra_tenant_rights" ("tenantId");
    CREATE INDEX "IDX_adbe2ba1366df8ac1e202b03bc" ON "rra_compliance_audits" ("action");
    CREATE INDEX "IDX_8aae288bf6a9a67b0d710e7ec5" ON "rra_compliance_audits" ("propertyId");
    CREATE INDEX "IDX_9047c3639ccaea73b50c171bcc" ON "rent_reviews" ("effective_date");
    CREATE INDEX "IDX_d9aebecf62ad089b82d7397728" ON "rent_reviews" ("agency_id", "status");
    CREATE INDEX "IDX_efeb43e092178a86950300ec40" ON "rent_reviews" ("property_id");
    CREATE INDEX "IDX_b8f8a13808bc16658eac093391" ON "rent_reviews" ("tenant_id", "status");
    CREATE INDEX "IDX_86a5acd864f06d405835c5c890" ON "rent_reviews" ("landlord_id", "status");
    CREATE INDEX "IDX_39c36b5767b4942e8be9c836f4" ON "rent_reviews" ("tenancy_id", "status");
    CREATE INDEX "IDX_6404be6f935443ccb5ea8a8abd" ON "rent_review_comparables" ("property_id");
    CREATE INDEX "IDX_d75c9853fa0288894ed649db9b" ON "rent_review_comparables" ("review_id");
    CREATE INDEX "IDX_cffa2fc0c7a6b0866f1321695d" ON "rent_review_history" ("review_id", "performed_at");
    CREATE INDEX "IDX_7fea25f5e363c4af8956e28359" ON "rent_review_history" ("review_id");
    CREATE INDEX "IDX_8a0511f1df0e36d1f2212513c1" ON "rent_review_notices" ("status");
    CREATE INDEX "IDX_60039ff07be9a32457801c701e" ON "rent_review_notices" ("landlord_id");
    CREATE INDEX "IDX_bb8d533e1e1e67f18031766384" ON "rent_review_notices" ("tenant_id");
    CREATE INDEX "IDX_217c3261a622502a0b821ba74b" ON "rent_review_notices" ("review_id");
    CREATE INDEX "IDX_2813e3c0bc7a71cf29a4e8464b" ON "crm"."marketing_campaigns" ("propertyId");
    CREATE INDEX "IDX_f4f1cc20a66e576cfc188047a3" ON "crm"."marketing_campaigns" ("agencyId", "campaignType");
    CREATE INDEX "IDX_1f232311893886f17b68cdb501" ON "crm"."marketing_campaigns" ("agencyId", "status");
    CREATE INDEX "IDX_12ee5a4f01e7c395ea9553f211" ON "crm"."marketing_channels" ("agencyId", "isActive");
    CREATE INDEX "IDX_0b1c9cdc02675fd4967993dd3e" ON "crm"."marketing_channels" ("agencyId", "channelType");
    CREATE INDEX "IDX_33667c0fb457b098f19c1171d8" ON "crm"."property_listings" ("propertyId", "status");
    CREATE INDEX "IDX_629409b417901de987bfb18d49" ON "crm"."property_listings" ("propertyId", "channelType");
    CREATE INDEX "IDX_054a62029f467dcd43a00662c7" ON "crm"."social_posts" ("campaignId");
    CREATE INDEX "IDX_335df55621059e4615cd90324a" ON "crm"."social_posts" ("propertyId");
    CREATE INDEX "IDX_73ecc46df3746ba8241d89a85f" ON "crm"."social_posts" ("agencyId", "status");
    CREATE INDEX "IDX_4593821a86a35c6b4029230522" ON "crm"."email_campaigns" ("campaignId");
    CREATE INDEX "IDX_13f27ea423b821101d2c149d69" ON "crm"."email_campaigns" ("agencyId", "status");
    CREATE INDEX "IDX_aa4c6a79a091706f91e848dcc1" ON "compliance"."mtd_vat_returns" ("agencyId", "periodKey");
    CREATE INDEX "IDX_ef14f9432f02a66ea837b5cb23" ON "compliance"."mtd_income_tax_estimates" ("agencyId", "userId", "taxYear");
    CREATE INDEX "IDX_b2598eeac08d5ce2c1e9310a24" ON "compliance"."mtd_submission_logs" ("agencyId", "returnType", "periodKey");
    CREATE INDEX "IDX_446d6f9e86aa00c24c9bdb0ce1" ON "crm"."prospecting_lists" ("agencyId", "status");
    CREATE INDEX "IDX_1f23833eb7bb5952db7d6f40c7" ON "crm"."prospecting_lists" ("agencyId", "agentId");
    CREATE INDEX "IDX_bd9c0802752f4c3cc018d2e26f" ON "crm"."prospecting_targets" ("propertyId");
    CREATE INDEX "IDX_5eb9d859c975bf8325c7d606e8" ON "crm"."prospecting_targets" ("listId", "matchScore");
    CREATE INDEX "IDX_9e17bbb37f4322442c3bbbb252" ON "crm"."prospecting_targets" ("listId", "outreachStatus");
    CREATE INDEX "IDX_35fd71ba6608006cd4d06e4785" ON "crm"."prospecting_outreach" ("targetId", "sentAt");
    CREATE INDEX "IDX_8bf0befbaff09aec28a33904f9" ON "crm"."prospecting_outreach" ("targetId", "channel");
    CREATE INDEX "IDX_c27437f7292e123125cfa4be82" ON "compliance"."info_sheet_types" ("mandatory");
    CREATE INDEX "IDX_4881adf88d451bc945a503bf0b" ON "compliance"."info_sheet_types" ("regionCode", "category");
    CREATE INDEX "IDX_0f434669a5e2e56bb403db17b1" ON "compliance"."info_sheet_records" ("tenantId");
    CREATE INDEX "IDX_0944bd3a19039ab58b54d039af" ON "compliance"."info_sheet_records" ("agencyId", "status");
    CREATE INDEX "IDX_863e301685316e235edb344474" ON "compliance"."info_sheet_records" ("propertyId");
    CREATE INDEX "IDX_5465ad3e482db11febcd49892d" ON "compliance"."info_sheet_records" ("tenancyId", "infoSheetTypeId");
    CREATE INDEX "IDX_e771751f803f6918c49f3ea0fc" ON "compliance"."info_sheet_templates" ("agencyId", "infoSheetTypeId");
    CREATE INDEX "IDX_36a8d0c1a7a7159b30290bd806" ON "compliance"."info_sheet_audits" ("agencyId");
    CREATE INDEX "IDX_210c6d5e91d156ad41fdead813" ON "compliance"."info_sheet_audits" ("propertyId");
    CREATE INDEX "IDX_f144037dd4460052ce553b2c8a" ON "compliance"."info_sheet_audits" ("tenancyId");
    CREATE INDEX "IDX_ad88ae28068c5a62a707f707c9" ON "payments"."fee_structures" ("agencyId", "isActive");
    CREATE INDEX "IDX_8fb9d05090c245f9b7f8deb5ce" ON "payments"."fee_agreements" ("agencyId", "clientId");
    CREATE INDEX "IDX_7344eab688c936082f25ddb354" ON "payments"."fee_invoices" ("agencyId", "clientId");
    CREATE UNIQUE INDEX "IDX_20d58fbe77463d4f9eba311069" ON "payments"."fee_discounts" ("agencyId", "code");
    CREATE INDEX "IDX_f3d9d11e6637cd79215ab85228" ON "auth"."email_connections" ("userId", "provider");
    CREATE INDEX "IDX_3eff0f1cdf070ecf71bb6536fe" ON "crm"."email_messages" ("clientId");
    CREATE INDEX "IDX_053145c3bb6387377348b24ab1" ON "crm"."email_messages" ("leadId");
    CREATE INDEX "IDX_e49034b357246e8633a1faf908" ON "crm"."email_messages" ("threadId");
    CREATE INDEX "IDX_96823e8d511d9ddc0658b3a6b2" ON "crm"."email_messages" ("agencyId", "receivedAt");
    CREATE UNIQUE INDEX "IDX_82482a5ac2c7bb700ae39c72f2" ON "crm"."email_messages" ("connectionId", "externalId");
    CREATE INDEX "IDX_0dd62d8dccec170849800c05f9" ON "crm"."email_templates" ("agencyId", "category");
    CREATE INDEX "IDX_e95249c24f4d2cdc93c117cfac" ON "crm"."email_threads" ("propertyId");
    CREATE INDEX "IDX_71addaf42411583b6db0f0358c" ON "crm"."email_threads" ("clientId");
    CREATE INDEX "IDX_3e2784a48ca5539ca0c7db9699" ON "crm"."email_threads" ("leadId");
    CREATE INDEX "IDX_46803a62e473006255596ccabc" ON "crm"."email_threads" ("agencyId", "lastMessageAt");
    CREATE INDEX "IDX_87c089065994d4cbf9223cfab8" ON "payments"."commission_structures" ("agencyId", "isActive");
    CREATE INDEX "IDX_c552ed66333138d9d760050cf1" ON "payments"."commission_records" ("status");
    CREATE INDEX "IDX_e8256aa2ebb56120bc0b9c1015" ON "payments"."commission_records" ("agencyId", "agentId");
    CREATE INDEX "IDX_f3dda1f40623915ba886d514e0" ON "payments"."commission_payouts" ("agencyId", "agentId");
    CREATE INDEX "IDX_1f6d24bdcafcd40b822ef120b6" ON "payments"."commission_splits" ("agencyId", "agentId");
    CREATE INDEX "IDX_b63fa8aed17ebf1238f8825c8a" ON "payments"."client_ledgers" ("agencyId", "clientId");
    CREATE UNIQUE INDEX "IDX_bf8e0f9dd4558ef209ec111782" ON "payments"."invoices" ("invoiceNumber");
    CREATE INDEX "IDX_ffdd8ce99ce4cc59c3e7fb1481" ON "payments"."invoices" ("agencyId", "clientId");
    CREATE INDEX "IDX_04c8ca2cc8bc3b88797d616c65" ON "payments"."client_statements" ("agencyId", "clientId");
    CREATE INDEX "IDX_725764f85be59c89e9e3666fc7" ON "auth"."calendar_connections" ("userId", "provider");
    CREATE INDEX "IDX_353eab71642bf8d4fea61c12fc" ON "crm"."calendar_events" ("externalId");
    CREATE INDEX "IDX_566966ef6faf8f0c6053b7defd" ON "crm"."calendar_events" ("agencyId", "startTime");
    CREATE INDEX "IDX_d42060e775df126af503ebfe0f" ON "crm"."calendar_events" ("userId", "startTime");
    CREATE INDEX "IDX_82f15d4713c57037740fd218fb" ON "crm"."calendar_sync_logs" ("syncedAt");
    CREATE INDEX "IDX_c4c95e238cd4e8ccb47301c4da" ON "crm"."calendar_sync_logs" ("connectionId");
    CREATE INDEX "IDX_c952c1ecde8a068262aa9add49" ON "compliance"."ai_compliance_checks" ("checkType");
    CREATE INDEX "IDX_50385742d30f238435d7db8828" ON "compliance"."ai_compliance_checks" ("agencyId", "propertyId");
    CREATE INDEX "IDX_8c6cefd8801c5dbac40402709c" ON "compliance"."ai_compliance_certificates" ("agencyId", "propertyId");
    CREATE INDEX "IDX_26ad4698c1f7c68ebe541e972e" ON "compliance"."ai_renewal_schedules" ("agencyId", "propertyId");
    CREATE INDEX "IDX_e306aa2cbe88ccf06c741afe90" ON "kiki"."insurance_policies" ("propertyId");
    CREATE INDEX "IDX_5616d6f3e87320967d3ca0e9b4" ON "kiki"."insurance_policies" ("agencyId");
    CREATE INDEX "IDX_adda7b9deda346ff710695f496" ON "kiki"."referral_codes" ("code");
    CREATE INDEX "IDX_e129c999cb515e9f16496c2baf" ON "kiki"."referral_codes" ("agencyId");
    CREATE INDEX "IDX_1022a803b766d2132740db1320" ON "kiki"."referral_earnings" ("referredTenancyId");
    CREATE INDEX "IDX_95ce3d1de90b93fbbcca011824" ON "kiki"."referral_earnings" ("referralCodeId");
    CREATE INDEX "IDX_3f98b3a5d1d1aec9f1e813e219" ON "kiki"."referral_earnings" ("agencyId");
    CREATE INDEX "IDX_dfa5e4a8263f32e4029b32ce72" ON "kiki"."api_keys" ("agencyId");
    CREATE INDEX "IDX_0d8a1d2a238b5450943866387c" ON "crm"."communications" ("leadId");
    CREATE INDEX "IDX_fc28536a08357f819bf227d65f" ON "crm"."communications" ("agencyId", "threadId");
    CREATE INDEX "IDX_4e0ad1fd8670608fb21dc23710" ON "crm"."media" ("propertyId", "mediaType");
    CREATE UNIQUE INDEX "IDX_5e65004c205bb2d9db671b4ef3" ON "portal"."saved_properties" ("userId", "propertyId");
    CREATE INDEX "IDX_507a6228007bed5e89b3a29157" ON "portal"."saved_searches" ("userId");
    CREATE INDEX "IDX_1e476ca116cf22167d717259bf" ON "portal"."property_views" ("userId");
    CREATE INDEX "IDX_a742773b506c4afd27382cf7ad" ON "portal"."property_views" ("propertyId");
    CREATE INDEX "IDX_5511320348cec337c558b66324" ON "contractors"."jobs" ("contractorId", "status");
    CREATE INDEX "IDX_c67c476babe51577e7052dad24" ON "contractors"."jobs" ("agencyId", "status");
    CREATE INDEX "IDX_0887c201f381fb3166d0089d71" ON "kiki"."predictions" ("entityType", "entityId", "predictionType");
    CREATE INDEX "IDX_00a9e79e89963b079f939df4fd" ON "kiki"."fraud_alerts" ("entityType", "entityId");
    CREATE INDEX "IDX_d451926d1eb4bafae8b6a7d0cd" ON "compliance"."property_documents" ("expiryDate") WHERE "expiryDate" IS NOT NULL AND status = 'verified';
    CREATE INDEX "IDX_6f4743896ddc6f4880a660c1b6" ON "compliance"."property_documents" ("status");
    CREATE UNIQUE INDEX "IDX_acaab887a2acad6fc2fdb308c9" ON "compliance"."property_documents" ("propertyId", "documentKey");
    CREATE INDEX "IDX_8afd9f35e0d1a04defd1530b3c" ON "compliance"."compliance_checks" ("propertyId", "triggeredAt");
    CREATE INDEX "IDX_b5596aeccd1b07bfd85d25f372" ON "compliance"."tax_calculations" ("propertyId");
    CREATE INDEX "IDX_86cf89321ffb2746aacf810e6a" ON "blockchain"."title_anchors" ("status") WHERE status IN ('pending','submitted');
    CREATE INDEX "IDX_6081bc5e2e8ff47e70f9488127" ON "blockchain"."title_anchors" ("documentHash");
    CREATE UNIQUE INDEX "IDX_66f975845519dcd735eb19f1b3" ON "blockchain"."title_anchors" ("txHash") WHERE "txHash" IS NOT NULL;
    CREATE INDEX "IDX_39d90610d8a0e49dd3a327210d" ON "blockchain"."title_anchors" ("propertyId");
    CREATE INDEX "IDX_b0ec34ff0cb93f95a59ed1d680" ON "blockchain"."verification_requests" ("anchorId");
    CREATE INDEX "IDX_2ecd5067290bafbe65bf95ff73" ON "arrears"."risk_assessments" ("riskLevel") WHERE "riskLevel" IN ('high','critical') AND resolved = FALSE;
    CREATE INDEX "IDX_1b8523986f47dcf21b84de3f8f" ON "arrears"."risk_assessments" ("tenancyId");
    CREATE INDEX "IDX_30dd4f9e00ee7f91c7a6a0b546" ON "arrears"."open_banking_consents" ("userId", "status");
    CREATE INDEX "IDX_cdb3b3171180bc9daa92661d92" ON "arrears"."payment_velocity_snapshots" ("tenancyId");
    CREATE INDEX "IDX_c31a766e74d436d2f73a02ada4" ON "search"."conversations" ("userId") WHERE "userId" IS NOT NULL;
    CREATE INDEX "IDX_f2ed60b5bbc1b88d6c1e45d616" ON "vision"."property_analyses" ("propertyId");
    CREATE INDEX "IDX_72690e92387d64de44ec9dd455" ON "vision"."room_analyses" ("analysisId");
    CREATE INDEX "IDX_306faff3d2e0b9f1e0ba63638b" ON "diaspora"."transfer_intents" ("status") WHERE status IN ('kyc_pending','compliance_review','submitted');
    CREATE INDEX "IDX_417dcd9554baeae98cd8e150c0" ON "diaspora"."transfer_intents" ("userId");
    CREATE INDEX "IDX_b3e006c6ea5465aac3e5e703ce" ON "diaspora"."fx_rate_cache" ("fromCurrency", "toCurrency");
    CREATE INDEX "IDX_ad61761dde7dfa74892490baf0" ON "iot"."maintenance_predictions" ("urgency") WHERE urgency IN ('emergency','urgent') AND acknowledged = FALSE;
    CREATE INDEX "IDX_958fabf483f978118ac3407f7d" ON "iot"."maintenance_predictions" ("propertyId");
    CREATE INDEX "IDX_761159e34e2c25a09ecd22eaa9" ON "ai_training"."token_usage" ("deployment", "createdAt");
    CREATE INDEX "IDX_9c439165ec3ea5d0543f8e9f4a" ON "ai_training"."token_usage" ("service", "createdAt");
    CREATE INDEX "IDX_5414de0e7dd7edba883d298191" ON "kiki"."property_alerts" ("agencyId");
    CREATE INDEX "IDX_c8a15883db3e7faed767df3f80" ON "kiki"."property_alerts" ("userId", "isActive");
    CREATE INDEX "IDX_895076fdb59f709e48b93a4622" ON "kiki"."property_alert_events" ("userId", "readAt");
    CREATE INDEX "IDX_e883d55e863f469096e430bbd0" ON "kiki"."property_alert_events" ("alertId");
    CREATE INDEX "IDX_9b9668aa809668a8f9a7fbf02a" ON "compliance"."deposit_protections" ("depositReference");
    CREATE INDEX "IDX_e01a7f2bf3141f71f98eacad37" ON "compliance"."deposit_protections" ("tenancyId");
    CREATE INDEX "IDX_6f20f28c9581fbdb6ec92e39f5" ON "compliance"."deposit_protections" ("agencyId");
    CREATE INDEX "IDX_a059b94f8383fcea78ca50c2ad" ON "compliance"."building_safety_registrations" ("propertyId");
    CREATE INDEX "IDX_a4ba84dfa344745b439bcc0e6c" ON "compliance"."building_safety_registrations" ("agencyId");
    CREATE INDEX "IDX_dac765c82c81d48db8120b21fc" ON "compliance"."right_to_rent_checks" ("tenantId");
    CREATE INDEX "IDX_32102189352d08671734a99878" ON "compliance"."right_to_rent_checks" ("agencyId");
    CREATE INDEX "IDX_53088b74123f31b24ecc914f95" ON "kiki"."rent_mandates" ("tenancyId");
    CREATE INDEX "IDX_fca48b3cffec692ed9a7cdb4c6" ON "kiki"."rent_mandates" ("agencyId");
    CREATE INDEX "IDX_3ffa694ea5f5ef7f1f82c2ebd7" ON "kiki"."rent_collections" ("mandateId");
    CREATE INDEX "IDX_55c3cfe26e27348db5d9a48f11" ON "kiki"."rent_collections" ("agencyId");
    CREATE INDEX "IDX_ec0264e61a5ac2e36e16acedfc" ON "kiki"."chat_sessions" ("tenantId");
    CREATE INDEX "IDX_5d0abd265b994234c9b8029529" ON "kiki"."chat_sessions" ("agencyId");
    CREATE INDEX "IDX_d0320df1059d8a029a460f4161" ON "kiki"."chat_sessions" ("userId");
    CREATE INDEX "IDX_654dac19aa561ea2706b9cba67" ON "vision"."virtual_staging" ("propertyId");
    CREATE INDEX "IDX_e5e516ee0346ae251538c958fc" ON "vision"."virtual_staging" ("agencyId");
    CREATE INDEX "IDX_407acf9843e422c86177eabf24" ON "compliance"."parsed_leases" ("propertyId");
    CREATE INDEX "IDX_e93dc87cafd8daf1398cdc633c" ON "compliance"."parsed_leases" ("agencyId");
    CREATE INDEX "IDX_4c23e8213bc17c789cd513f4a1" ON "crm"."commercial_properties" ("agencyId");
    CREATE INDEX "IDX_179fb4c73a7363d6b1f16b05ee" ON "crm"."commercial_leases" ("propertyId");
    CREATE INDEX "IDX_ee3dc6252dc1ca6b099abb7703" ON "crm"."commercial_leases" ("agencyId");
    CREATE INDEX "IDX_5ace9046e06baec588cd59093f" ON "crm"."service_charges" ("propertyId");
    CREATE INDEX "IDX_d1028352578567809c55be3777" ON "crm"."service_charges" ("agencyId");
    CREATE INDEX "IDX_36c25752e92d8a9e2aa56fdc17" ON "kiki"."short_let_properties" ("propertyId");
    CREATE INDEX "IDX_aa31cb62aac50a2918136b1aa7" ON "kiki"."short_let_properties" ("agencyId");
    CREATE INDEX "IDX_8cab688ee95d3aba4574fa3036" ON "kiki"."short_let_bookings" ("propertyId");
    CREATE INDEX "IDX_a20dbaa4ad14cb63ed17719e38" ON "kiki"."short_let_bookings" ("agencyId");
    CREATE INDEX "IDX_0fa682ed08cee03a5381e00b76" ON "kiki"."maintenance_requests" ("propertyId");
    CREATE INDEX "IDX_0aea50a0b5a28267b8e793218f" ON "kiki"."maintenance_requests" ("tenantId");
    CREATE INDEX "IDX_9e1bc0cd9d01047b28973b249e" ON "kiki"."maintenance_requests" ("agencyId");
    CREATE INDEX "IDX_e66a753b41023f762820d8b73b" ON "kiki"."tenant_documents" ("tenantId");
    CREATE INDEX "IDX_038eef545d7857ef0108189bb3" ON "kiki"."tenant_documents" ("agencyId");
    CREATE INDEX "IDX_fa57820b9f2b7d81a145055206" ON "kiki"."tenant_reviews" ("propertyId");
    CREATE INDEX "IDX_72f42d5c374def68077ff776aa" ON "kiki"."tenant_reviews" ("tenantId");
    CREATE INDEX "IDX_297d1f68034fbfb8f2bb5aa43c" ON "kiki"."tenant_reviews" ("agencyId");
    CREATE INDEX "IDX_25e0734705b00148cd107071bb" ON "kiki"."tenant_portal_activity" ("tenantId");
    CREATE INDEX "IDX_2fec6ae1da90bf94dd769c2ed2" ON "kiki"."tenant_portal_activity" ("agencyId");
    CREATE INDEX "IDX_17851deab7a554897cac837f60" ON "kiki"."workflow_templates" ("agencyId");
    CREATE INDEX "IDX_d24ffb9ffbc6814ad1a008f427" ON "kiki"."workflow_instances" ("templateId");
    CREATE INDEX "IDX_02cfbace2f1173dbab352ee0d6" ON "kiki"."workflow_instances" ("agencyId");
    CREATE INDEX "IDX_48ffcac694a9369458809a36f2" ON "kiki"."workflow_execution_logs" ("instanceId")
    `);
    await qr.query(`
ALTER TABLE "crm"."prospecting_targets" ADD CONSTRAINT "FK_b85042c2d30218abdf4b0d9881a" FOREIGN KEY ("listId") REFERENCES "crm"."prospecting_lists"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "crm"."prospecting_outreach" ADD CONSTRAINT "FK_f5aa97f681e6d4cc8e76256b2c6" FOREIGN KEY ("targetId") REFERENCES "crm"."prospecting_targets"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "crm"."email_messages" ADD CONSTRAINT "FK_373b9564bad12d512fc48072619" FOREIGN KEY ("connectionId") REFERENCES "auth"."email_connections"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "crm"."calendar_events" ADD CONSTRAINT "FK_571b2e97afa81bb106030c438e7" FOREIGN KEY ("calendarConnectionId") REFERENCES "auth"."calendar_connections"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "crm"."calendar_sync_logs" ADD CONSTRAINT "FK_c4c95e238cd4e8ccb47301c4da8" FOREIGN KEY ("connectionId") REFERENCES "auth"."calendar_connections"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "crm"."media" ADD CONSTRAINT "FK_002dc9026d4ae43dea33ab15e13" FOREIGN KEY ("propertyId") REFERENCES "crm"."properties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "portal"."saved_properties" ADD CONSTRAINT "FK_bc0fde5fa627d3eb2c562e7826e" FOREIGN KEY ("propertyId") REFERENCES "crm"."properties"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "tenancy"."tenants" ADD CONSTRAINT "FK_7b62b9194698162d3f8fa28074e" FOREIGN KEY ("tenancyId") REFERENCES "tenancy"."tenancies"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "blockchain"."verification_requests" ADD CONSTRAINT "FK_b0ec34ff0cb93f95a59ed1d6807" FOREIGN KEY ("anchorId") REFERENCES "blockchain"."title_anchors"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "vision"."room_analyses" ADD CONSTRAINT "FK_72690e92387d64de44ec9dd455a" FOREIGN KEY ("analysisId") REFERENCES "vision"."property_analyses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
    ALTER TABLE "iot"."maintenance_predictions" ADD CONSTRAINT "FK_11dc913c4875a3ece431f464334" FOREIGN KEY ("deviceId") REFERENCES "iot"."devices"("deviceId") ON DELETE NO ACTION ON UPDATE NO ACTION
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`
      DROP TABLE IF EXISTS ai_training.feedback CASCADE;
      DROP TABLE IF EXISTS ai_training.metacognition_evaluations CASCADE;
      DROP TABLE IF EXISTS ai_training.model_performance_snapshots CASCADE;
      DROP TABLE IF EXISTS ai_training.model_registry CASCADE;
      DROP TABLE IF EXISTS ai_training.prediction_outcomes CASCADE;
      DROP TABLE IF EXISTS ai_training.prompt_variants CASCADE;
      DROP TABLE IF EXISTS ai_training.token_usage CASCADE;
      DROP TABLE IF EXISTS ai_training.training_datasets CASCADE;
      DROP TABLE IF EXISTS ai_training.training_examples CASCADE;
      DROP TABLE IF EXISTS arrears.open_banking_consents CASCADE;
      DROP TABLE IF EXISTS arrears.payment_velocity_snapshots CASCADE;
      DROP TABLE IF EXISTS arrears.risk_assessments CASCADE;
      DROP TABLE IF EXISTS auth.calendar_connections CASCADE;
      DROP TABLE IF EXISTS auth.email_connections CASCADE;
      DROP TABLE IF EXISTS blockchain.title_anchors CASCADE;
      DROP TABLE IF EXISTS blockchain.verification_requests CASCADE;
      DROP TABLE IF EXISTS compliance.ai_compliance_certificates CASCADE;
      DROP TABLE IF EXISTS compliance.ai_compliance_checks CASCADE;
      DROP TABLE IF EXISTS compliance.ai_renewal_schedules CASCADE;
      DROP TABLE IF EXISTS compliance.building_safety_registrations CASCADE;
      DROP TABLE IF EXISTS compliance.compliance_checks CASCADE;
      DROP TABLE IF EXISTS compliance.deposit_protections CASCADE;
      DROP TABLE IF EXISTS compliance.info_sheet_audits CASCADE;
      DROP TABLE IF EXISTS compliance.info_sheet_records CASCADE;
      DROP TABLE IF EXISTS compliance.info_sheet_templates CASCADE;
      DROP TABLE IF EXISTS compliance.info_sheet_types CASCADE;
      DROP TABLE IF EXISTS compliance.mtd_income_tax_estimates CASCADE;
      DROP TABLE IF EXISTS compliance.mtd_submission_logs CASCADE;
      DROP TABLE IF EXISTS compliance.mtd_vat_returns CASCADE;
      DROP TABLE IF EXISTS compliance.parsed_leases CASCADE;
      DROP TABLE IF EXISTS compliance.property_documents CASCADE;
      DROP TABLE IF EXISTS compliance.right_to_rent_checks CASCADE;
      DROP TABLE IF EXISTS compliance.tax_calculations CASCADE;
      DROP TABLE IF EXISTS contract_signatures CASCADE;
      DROP TABLE IF EXISTS contract_templates CASCADE;
      DROP TABLE IF EXISTS contract_versions CASCADE;
      DROP TABLE IF EXISTS contractors.jobs CASCADE;
      DROP TABLE IF EXISTS contracts CASCADE;
      DROP TABLE IF EXISTS contracts.templates CASCADE;
      DROP TABLE IF EXISTS crm.calendar_events CASCADE;
      DROP TABLE IF EXISTS crm.calendar_sync_logs CASCADE;
      DROP TABLE IF EXISTS crm.commercial_leases CASCADE;
      DROP TABLE IF EXISTS crm.commercial_properties CASCADE;
      DROP TABLE IF EXISTS crm.communications CASCADE;
      DROP TABLE IF EXISTS crm.email_campaigns CASCADE;
      DROP TABLE IF EXISTS crm.email_messages CASCADE;
      DROP TABLE IF EXISTS crm.email_templates CASCADE;
      DROP TABLE IF EXISTS crm.email_threads CASCADE;
      DROP TABLE IF EXISTS crm.marketing_campaigns CASCADE;
      DROP TABLE IF EXISTS crm.marketing_channels CASCADE;
      DROP TABLE IF EXISTS crm.media CASCADE;
      DROP TABLE IF EXISTS crm.property_listings CASCADE;
      DROP TABLE IF EXISTS crm.prospecting_lists CASCADE;
      DROP TABLE IF EXISTS crm.prospecting_outreach CASCADE;
      DROP TABLE IF EXISTS crm.prospecting_targets CASCADE;
      DROP TABLE IF EXISTS crm.sale_progressions CASCADE;
      DROP TABLE IF EXISTS crm.service_charges CASCADE;
      DROP TABLE IF EXISTS crm.social_posts CASCADE;
      DROP TABLE IF EXISTS diaspora.fx_rate_cache CASCADE;
      DROP TABLE IF EXISTS diaspora.transfer_intents CASCADE;
      DROP TABLE IF EXISTS iot.maintenance_predictions CASCADE;
      DROP TABLE IF EXISTS kiki.api_keys CASCADE;
      DROP TABLE IF EXISTS kiki.chat_sessions CASCADE;
      DROP TABLE IF EXISTS kiki.content_generations CASCADE;
      DROP TABLE IF EXISTS kiki.dynamic_prices CASCADE;
      DROP TABLE IF EXISTS kiki.fraud_alerts CASCADE;
      DROP TABLE IF EXISTS kiki.insurance_policies CASCADE;
      DROP TABLE IF EXISTS kiki.insurance_providers CASCADE;
      DROP TABLE IF EXISTS kiki.maintenance_requests CASCADE;
      DROP TABLE IF EXISTS kiki.predictions CASCADE;
      DROP TABLE IF EXISTS kiki.property_alert_events CASCADE;
      DROP TABLE IF EXISTS kiki.property_alerts CASCADE;
      DROP TABLE IF EXISTS kiki.referral_codes CASCADE;
      DROP TABLE IF EXISTS kiki.referral_earnings CASCADE;
      DROP TABLE IF EXISTS kiki.rent_collections CASCADE;
      DROP TABLE IF EXISTS kiki.rent_mandates CASCADE;
      DROP TABLE IF EXISTS kiki.short_let_bookings CASCADE;
      DROP TABLE IF EXISTS kiki.short_let_properties CASCADE;
      DROP TABLE IF EXISTS kiki.tenant_documents CASCADE;
      DROP TABLE IF EXISTS kiki.tenant_portal_activity CASCADE;
      DROP TABLE IF EXISTS kiki.tenant_reviews CASCADE;
      DROP TABLE IF EXISTS kiki.workflow_execution_logs CASCADE;
      DROP TABLE IF EXISTS kiki.workflow_instances CASCADE;
      DROP TABLE IF EXISTS kiki.workflow_templates CASCADE;
      DROP TABLE IF EXISTS marketplace.integrations CASCADE;
      DROP TABLE IF EXISTS payments.card_transactions CASCADE;
      DROP TABLE IF EXISTS payments.client_ledgers CASCADE;
      DROP TABLE IF EXISTS payments.client_statements CASCADE;
      DROP TABLE IF EXISTS payments.commission_payouts CASCADE;
      DROP TABLE IF EXISTS payments.commission_records CASCADE;
      DROP TABLE IF EXISTS payments.commission_splits CASCADE;
      DROP TABLE IF EXISTS payments.commission_structures CASCADE;
      DROP TABLE IF EXISTS payments.escrow_accounts CASCADE;
      DROP TABLE IF EXISTS payments.fee_agreements CASCADE;
      DROP TABLE IF EXISTS payments.fee_discounts CASCADE;
      DROP TABLE IF EXISTS payments.fee_invoices CASCADE;
      DROP TABLE IF EXISTS payments.fee_structures CASCADE;
      DROP TABLE IF EXISTS payments.invoices CASCADE;
      DROP TABLE IF EXISTS payments.ledger_entries CASCADE;
      DROP TABLE IF EXISTS payments.virtual_cards CASCADE;
      DROP TABLE IF EXISTS portal.property_views CASCADE;
      DROP TABLE IF EXISTS portal.saved_properties CASCADE;
      DROP TABLE IF EXISTS portal.saved_searches CASCADE;
      DROP TABLE IF EXISTS rent_review_comparables CASCADE;
      DROP TABLE IF EXISTS rent_review_history CASCADE;
      DROP TABLE IF EXISTS rent_review_notices CASCADE;
      DROP TABLE IF EXISTS rent_reviews CASCADE;
      DROP TABLE IF EXISTS rra_compliance_audits CASCADE;
      DROP TABLE IF EXISTS rra_eviction_notices CASCADE;
      DROP TABLE IF EXISTS rra_property_checks CASCADE;
      DROP TABLE IF EXISTS rra_tenant_rights CASCADE;
      DROP TABLE IF EXISTS search.conversations CASCADE;
      DROP TABLE IF EXISTS search.search_events CASCADE;
      DROP TABLE IF EXISTS tenancy.conversion_batches CASCADE;
      DROP TABLE IF EXISTS tenancy.conversion_records CASCADE;
      DROP TABLE IF EXISTS tenancy.conversion_templates CASCADE;
      DROP TABLE IF EXISTS tenancy.tenants CASCADE;
      DROP TABLE IF EXISTS vision.property_analyses CASCADE;
      DROP TABLE IF EXISTS vision.room_analyses CASCADE;
      DROP TABLE IF EXISTS vision.virtual_staging CASCADE
    `);
    await qr.query(`
      DROP TYPE IF EXISTS tenancy.conversion_batches_conversiontype_enum CASCADE;
      DROP TYPE IF EXISTS tenancy.conversion_batches_status_enum CASCADE;
      DROP TYPE IF EXISTS tenancy.conversion_records_status_enum CASCADE;
      DROP TYPE IF EXISTS public.rra_property_checks_overallstatus_enum CASCADE;
      DROP TYPE IF EXISTS public.rra_eviction_notices_noticetype_enum CASCADE;
      DROP TYPE IF EXISTS public.rra_eviction_notices_status_enum CASCADE;
      DROP TYPE IF EXISTS crm.marketing_campaigns_campaigntype_enum CASCADE;
      DROP TYPE IF EXISTS crm.marketing_campaigns_status_enum CASCADE;
      DROP TYPE IF EXISTS crm.marketing_channels_channeltype_enum CASCADE;
      DROP TYPE IF EXISTS crm.property_listings_status_enum CASCADE;
      DROP TYPE IF EXISTS crm.social_posts_status_enum CASCADE;
      DROP TYPE IF EXISTS crm.email_campaigns_status_enum CASCADE;
      DROP TYPE IF EXISTS compliance.info_sheet_types_category_enum CASCADE;
      DROP TYPE IF EXISTS compliance.info_sheet_types_frequency_enum CASCADE;
      DROP TYPE IF EXISTS compliance.info_sheet_types_deliverymethod_enum CASCADE;
      DROP TYPE IF EXISTS compliance.info_sheet_records_status_enum CASCADE
    `);
  }
}
