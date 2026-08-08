import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Allow `crm.calendar_sync_logs.connectionId` to be NULL.
 *
 * `CalendarSyncService.syncCalendar()` runs in two modes:
 *   - single connection (user-triggered sync / initial sync on connect), and
 *   - aggregate over ALL active connections (the periodic 15-minute cron).
 *
 * In aggregate mode the code previously wrote the string literal `'all'`,
 * which is neither a valid uuid nor present in `auth.calendar_connections` —
 * every full sync crashed with a uuid/FK violation. NULL correctly
 * represents "aggregate run across all connections".
 */
export class CalendarSyncLogsConnectionNullable1700000000116 implements MigrationInterface {
  name = 'CalendarSyncLogsConnectionNullable1700000000116';

  public async up(qr: QueryRunner): Promise<void> {
    await qr.query(
      `ALTER TABLE "crm"."calendar_sync_logs" ALTER COLUMN "connectionId" DROP NOT NULL`,
    );
  }

  public async down(qr: QueryRunner): Promise<void> {
    await qr.query(
      `ALTER TABLE "crm"."calendar_sync_logs" ALTER COLUMN "connectionId" SET NOT NULL`,
    );
  }
}
