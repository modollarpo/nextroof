import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Agent verification records. Identity / AML / professional / insurance
 * documents are stored as `submitted` and must be manually reviewed — they
 * are never auto-verified by the API.
 */
export class Verifications1700000000122 implements MigrationInterface {
  name = 'Verifications1700000000122';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS public.verifications (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "agentId" character varying NOT NULL,
        "verificationType" character varying(32) NOT NULL,
        "status" character varying(20) NOT NULL DEFAULT 'submitted',
        "documents" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "verifiedBy" character varying,
        "verifiedAt" TIMESTAMP,
        "expiresAt" TIMESTAMP,
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_verifications" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_verifications_agent" ON public.verifications ("agentId");
      CREATE INDEX "IDX_verifications_agent_type" ON public.verifications ("agentId", "verificationType");
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS public.verifications CASCADE`);
  }
}
