import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

export type AuditAction =
  | 'CREATE' | 'UPDATE' | 'DELETE' | 'VIEW'
  | 'LOGIN' | 'LOGOUT' | 'FAILED_LOGIN'
  | 'PAYMENT_INITIATED' | 'PAYMENT_COMPLETED' | 'PAYMENT_FAILED'
  | 'CONTRACT_CREATED' | 'CONTRACT_SIGNED' | 'CONTRACT_VOIDED'
  | 'KYC_SUBMITTED' | 'KYC_APPROVED' | 'KYC_REJECTED'
  | 'EXPORT' | 'PERMISSION_CHANGE'
  | 'USER_REGISTERED' | 'ACCOUNT_LOCKED' | 'PASSWORD_RESET_REQUESTED'
  | 'BLOCKCHAIN_ANCHORED' | 'DIASPORA_TRANSFER'
  | 'SUBSCRIPTION_CREATED' | 'SUBSCRIPTION_UPGRADED' | 'SUBSCRIPTION_DOWNGRADED'
  | 'SUBSCRIPTION_CANCEL_REQUESTED' | 'SUBSCRIPTION_REACTIVATED'
  | 'BILLING_PLAN_CHANGED' | 'INVOICE_GENERATED';

export interface AuditEntry {
  userId?: string;
  organizationId?: string;
  action: AuditAction;
  resource: string;
  resourceId?: string;
  region?: string;
  ipAddress?: string;
  userAgent?: string;
  before?: Record<string, any>;
  after?: Record<string, any>;
  metadata?: Record<string, any>;
  severity?: 'low' | 'medium' | 'high' | 'critical';
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.ds.query(
        `INSERT INTO audit.audit_logs
          (event_type, user_id, agency_id, resource, resource_id, region,
           ip_address, user_agent, before_state, after_state, metadata, severity, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())`,
        [
          entry.action,
          entry.userId       ?? null,
          entry.organizationId ?? null,
          entry.resource,
          entry.resourceId   ?? null,
          entry.region       ?? null,
          entry.ipAddress    ?? null,
          entry.userAgent    ?? null,
          entry.before ? JSON.stringify(entry.before) : null,
          entry.after  ? JSON.stringify(entry.after)  : null,
          entry.metadata ? JSON.stringify(entry.metadata) : null,
          entry.severity ?? 'low',
        ],
      );
    } catch (err: any) {
      this.logger.error(`Audit log failed: ${err.message}`, { entry });
    }
  }

  async query(filters: {
    userId?: string;
    resource?: string;
    action?: AuditAction;
    from?: Date;
    to?: Date;
    limit?: number;
    offset?: number;
  }) {
    const conditions: string[] = ['1=1'];
    const params: any[] = [];
    let i = 1;

    if (filters.userId)   { conditions.push(`user_id = $${i++}`);      params.push(filters.userId); }
    if (filters.resource) { conditions.push(`resource = $${i++}`);     params.push(filters.resource); }
    if (filters.action)   { conditions.push(`event_type = $${i++}`);   params.push(filters.action); }
    if (filters.from)     { conditions.push(`created_at >= $${i++}`);  params.push(filters.from); }
    if (filters.to)       { conditions.push(`created_at <= $${i++}`);  params.push(filters.to); }

    const limit  = filters.limit  ?? 50;
    const offset = filters.offset ?? 0;

    return this.ds.query(
      `SELECT * FROM audit.audit_logs WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC LIMIT $${i++} OFFSET $${i++}`,
      [...params, limit, offset],
    );
  }
}
