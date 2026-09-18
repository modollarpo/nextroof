import { MigrationInterface, QueryRunner } from 'typeorm';

export class ObUsageAndAccountVerification1700000001236 implements MigrationInterface {
  name = 'ObUsageAndAccountVerification1700000001236';

  public async up(qr: QueryRunner): Promise<void> {
    // Metered Open Banking / Plaid usage — the basis of NextRoof's
    // wholesale-resale monetisation (billed to landlords, never out of rent).
    await qr.query(`
      CREATE TABLE IF NOT EXISTS billing.ob_usage_logs (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "userId" varchar,
        "agencyId" varchar,
        "tenancyId" varchar,
        provider varchar NOT NULL,
        product varchar NOT NULL,
        reference varchar,
        currency varchar NOT NULL DEFAULT 'GBP',
        "costApplied" numeric(12,4),
        "priceApplied" numeric(12,4),
        metadata jsonb NOT NULL DEFAULT '{}',
        "createdAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ob_usage_agency ON billing.ob_usage_logs ("agencyId", "createdAt")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ob_usage_product ON billing.ob_usage_logs (product, "createdAt")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_ob_usage_user ON billing.ob_usage_logs ("userId", "createdAt")`);

    // Verified connected account (Plaid Auth + Identity) — landlords'
    // receiving accounts and tenants' payment accounts.
    await qr.query(`
      CREATE TABLE IF NOT EXISTS public.account_verifications (
        id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "userId" varchar NOT NULL,
        "tenancyId" varchar,
        provider varchar NOT NULL,
        "accountHolderName" varchar NOT NULL,
        "sortCode" varchar,
        "accountNumber" varchar,
        iban varchar,
        mask varchar,
        emails jsonb NOT NULL DEFAULT '[]',
        "institutionName" varchar,
        verified boolean NOT NULL DEFAULT true,
        raw jsonb NOT NULL DEFAULT '{}',
        "verifiedAt" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_account_verifications_user ON public.account_verifications ("userId", "verifiedAt")`);
    await qr.query(`CREATE INDEX IF NOT EXISTS idx_account_verifications_user_tenancy ON public.account_verifications ("userId", "tenancyId")`);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS public.account_verifications`);
    await qr.query(`DROP TABLE IF EXISTS billing.ob_usage_logs`);
  }
}