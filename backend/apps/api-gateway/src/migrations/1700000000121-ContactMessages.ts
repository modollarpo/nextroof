import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Public contact / enquiry messages submitted from the public marketing pages
 * (contact, help, careers) and the dashboard support widget.
 */
export class ContactMessages1700000000121 implements MigrationInterface {
  name = 'ContactMessages1700000000121';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(`
      CREATE TABLE IF NOT EXISTS public.contact_messages (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "source" character varying(32) NOT NULL DEFAULT 'contact',
        "name" character varying(120) NOT NULL,
        "email" character varying(255) NOT NULL,
        "company" character varying(120),
        "subject" character varying(255),
        "message" text NOT NULL,
        "phone" character varying(40),
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "status" character varying(20) NOT NULL DEFAULT 'new',
        "createdAt" TIMESTAMP NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP NOT NULL DEFAULT now(),
        CONSTRAINT "PK_contact_messages" PRIMARY KEY ("id")
      );
      CREATE INDEX "IDX_contact_messages_email" ON public.contact_messages ("email");
      CREATE INDEX "IDX_contact_messages_status" ON public.contact_messages ("status");
      CREATE INDEX "IDX_contact_messages_created" ON public.contact_messages ("createdAt");
    `);
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(`DROP TABLE IF EXISTS public.contact_messages CASCADE`);
  }
}
