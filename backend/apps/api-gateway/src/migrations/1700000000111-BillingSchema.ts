import { MigrationInterface, QueryRunner } from 'typeorm';

export class BillingSchema1700000000111 implements MigrationInterface {
  name = 'BillingSchema1700000000111';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`CREATE SCHEMA IF NOT EXISTS billing`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS billing.subscriptions (
        id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"             UUID NOT NULL,
        "userId"               UUID,
        "stripeCustomerId"     VARCHAR(255),
        "stripeSubscriptionId" VARCHAR(255),
        "stripePriceId"        VARCHAR(255),
        plan                   VARCHAR(20) NOT NULL,
        billing                VARCHAR(10) NOT NULL,
        "regionCode"           VARCHAR(5),
        currency               VARCHAR(3),
        "basePrice"            DECIMAL(12,2) NOT NULL,
        discount               DECIMAL(12,2) NOT NULL DEFAULT 0,
        "finalPrice"           DECIMAL(12,2) NOT NULL,
        status                 VARCHAR(20) NOT NULL DEFAULT 'active',
        "currentPeriodStart"   TIMESTAMPTZ,
        "currentPeriodEnd"     TIMESTAMPTZ,
        "trialEndsAt"          TIMESTAMPTZ,
        "cancelledAt"          TIMESTAMPTZ,
        "cancelReason"         TEXT,
        "cancelAtPeriodEnd"    BOOLEAN NOT NULL DEFAULT FALSE,
        "currentUnits"         INT NOT NULL DEFAULT 0,
        "currentUsers"         INT NOT NULL DEFAULT 0,
        "addOns"               JSONB NOT NULL DEFAULT '[]',
        "createdAt"            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"            TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_sub_agency ON billing.subscriptions("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_sub_stripe_id ON billing.subscriptions("stripeSubscriptionId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_sub_status ON billing.subscriptions(status)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS billing.invoices (
        id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"             UUID NOT NULL,
        "subscriptionId"       UUID NOT NULL,
        "stripeInvoiceId"      VARCHAR(255),
        "stripePaymentIntentId" VARCHAR(255),
        type                   VARCHAR(30) NOT NULL DEFAULT 'subscription',
        status                 VARCHAR(30) NOT NULL,
        subtotal               DECIMAL(12,2) NOT NULL,
        tax                    DECIMAL(12,2) NOT NULL DEFAULT 0,
        total                  DECIMAL(12,2) NOT NULL,
        currency               VARCHAR(3),
        "periodStart"          DATE NOT NULL,
        "periodEnd"            DATE NOT NULL,
        "lineItems"            JSONB NOT NULL DEFAULT '[]',
        "paidAt"               TIMESTAMPTZ,
        "dueDate"              TIMESTAMPTZ,
        "invoiceUrl"           TEXT,
        "invoicePdf"           TEXT,
        "createdAt"            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"            TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_inv_agency ON billing.invoices("agencyId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_inv_stripe_id ON billing.invoices("stripeInvoiceId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_inv_status ON billing.invoices(status)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS billing.dunning_attempts (
        id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "subscriptionId"       UUID NOT NULL,
        "invoiceId"            UUID NOT NULL,
        "attemptNumber"        INT NOT NULL,
        status                 VARCHAR(20) NOT NULL,
        "stripePaymentIntentId" VARCHAR(255),
        "failureReason"        TEXT,
        "failureCode"          INT,
        "nextRetryAt"          TIMESTAMPTZ,
        "emailSent"            BOOLEAN NOT NULL DEFAULT FALSE,
        "smsSent"              BOOLEAN NOT NULL DEFAULT FALSE,
        "notifiedAt"           TIMESTAMPTZ,
        "createdAt"            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"            TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_dunning_sub ON billing.dunning_attempts("subscriptionId")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_dunning_status ON billing.dunning_attempts(status)`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS billing.plan_changes (
        id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"         UUID NOT NULL,
        "subscriptionId"   UUID NOT NULL,
        "changeType"       VARCHAR(20) NOT NULL,
        "previousPlan"     VARCHAR(20) NOT NULL,
        "newPlan"          VARCHAR(20) NOT NULL,
        "previousBilling"  VARCHAR(10) NOT NULL,
        "newBilling"       VARCHAR(10) NOT NULL,
        "prorationAmount"  DECIMAL(12,2) NOT NULL DEFAULT 0,
        "creditAmount"     DECIMAL(12,2) NOT NULL DEFAULT 0,
        "chargeAmount"     DECIMAL(12,2) NOT NULL DEFAULT 0,
        "stripeInvoiceId"  VARCHAR(255),
        "effectiveAt"      TIMESTAMPTZ NOT NULL,
        "processedAt"      TIMESTAMPTZ,
        "createdAt"        TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_plan_change_agency ON billing.plan_changes("agencyId")`);

    await qr.query(`
      CREATE TABLE IF NOT EXISTS billing.tax_invoices (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        "agencyId"      UUID NOT NULL,
        "invoiceNumber" VARCHAR(255) NOT NULL,
        "lineItems"     JSONB NOT NULL,
        subtotal        DECIMAL(12,2) NOT NULL,
        "totalTax"      DECIMAL(12,2) NOT NULL,
        total           DECIMAL(12,2) NOT NULL,
        currency        VARCHAR(3),
        "issueDate"     DATE NOT NULL,
        "dueDate"       DATE NOT NULL,
        status          VARCHAR(20) NOT NULL DEFAULT 'open',
        "agencyBilling" JSONB,
        "pdfUrl"        TEXT,
        "stripeInvoiceId" VARCHAR(255),
        "createdAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "updatedAt"     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_tax_inv_agency ON billing.tax_invoices("agencyId")`);
    await qr.query(`CREATE UNIQUE INDEX IF NOT EXISTS idx_tax_inv_number ON billing.tax_invoices("invoiceNumber")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    for (const t of ['tax_invoices','plan_changes','dunning_attempts','invoices','subscriptions']) {
      await qr.query(`DROP TABLE IF EXISTS billing.${t}`);
    }
  }
}
