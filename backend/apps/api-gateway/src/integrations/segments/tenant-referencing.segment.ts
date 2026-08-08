import { Injectable } from '@nestjs/common';
import { BaseSegmentAdapter } from './base-segment.adapter';
import { SegmentCategory, ConnectorConfig, SyncResult, SyncOptions } from './segment.types';

export interface TenantReference {
  externalId: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  status: 'pending' | 'in_progress' | 'passed' | 'failed' | 'referred';
  referenceType: string;
  employer?: string;
  income?: number;
  creditScore?: number;
  rightToRent?: boolean;
  completedAt?: Date;
  provider: string;
}

@Injectable()
export class TenantReferencingSegment extends BaseSegmentAdapter {
  readonly id = 'tenant-referencing';
  readonly partnerId = 'goodlord';
  readonly segmentId: SegmentCategory = 'tenant-referencing';
  readonly name = 'Tenant Referencing & Onboarding';
  readonly description = 'End-to-end tenancy progression, referencing, and onboarding';
  readonly regions = ['GB'];

  private readonly PARTNERS: Record<string, { name: string; url: string; features: string[] }> = {
    goodlord: { name: 'Goodlord', url: 'https://api.goodlord.co', features: ['referencing', 'contracts', 'compliance'] },
    vouch: { name: 'Vouch', url: 'https://api.vouch.co.uk', features: ['referencing', 'utility_switching'] },
    canopy: { name: 'Canopy', url: 'https://api.canopy.co.uk', features: ['referencing', 'rent_tracking'] },
    homelet: { name: 'HomeLet', url: 'https://api.homelet.co.uk', features: ['referencing', 'insurance'] },
    fcc_paragon: { name: 'FCC Paragon', url: 'https://api.fccparagon.co.uk', features: ['referencing', 'rent_protection'] },
    openflo: { name: 'Openflo', url: 'https://api.openflo.co.uk', features: ['pre_tenancy', 'compliance'] },
    lettings_in_a_box: { name: 'Lettings in a Box', url: 'https://api.lettingsinabox.co.uk', features: ['onboarding'] },
  };

  async connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'goodlord'];
      if (!partner) return { success: false, error: 'Unknown referencing partner' };
      await this.makeRequest(`${partner.url}/v1/ping`, {
        headers: { 'Authorization': `Bearer ${config.credentials.apiKey}` },
      });
      this.updateStatus(config.agencyId, { state: 'connected', lastSyncAt: new Date() });
      return { success: true };
    } catch (e: any) {
      this.updateStatus(config.agencyId, { state: 'error', lastError: e.message });
      return { success: false, error: 'Connection failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.connectionState.delete(agencyId);
  }

  async testConnection(config: ConnectorConfig): Promise<boolean> {
    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'goodlord'];
      await this.makeRequest(`${partner.url}/v1/ping`, {
        headers: { 'Authorization': `Bearer ${config.credentials.apiKey}` },
      });
      return true;
    } catch {
      return false;
    }
  }

  async sync(config: ConnectorConfig, options?: SyncOptions): Promise<SyncResult> {
    const start = Date.now();
    const errors: Array<{ itemId: string; error: string }> = [];
    let processed = 0;

    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'goodlord'];
      const baseUrl = partner.url;

      if (!options?.entityTypes || options.entityTypes.includes('references')) {
        const references = await this.makeRequest<any[]>(
          `${baseUrl}/v1/references?agency_id=${config.agencyId}`,
          { headers: { 'Authorization': `Bearer ${config.credentials.apiKey}` } },
        );
        for (const ref of (references || [])) {
          try {
            processed++;
          } catch (e: any) {
            errors.push({ itemId: ref.externalId, error: e.message });
          }
        }
      }

      this.updateStatus(config.agencyId, { lastSyncAt: new Date(), syncCount: 1 });
      return errors.length > 0
        ? this.errorResult(this.partnerId, this.segmentId, errors, Date.now() - start)
        : this.successResult(this.partnerId, this.segmentId, processed, processed, 0, Date.now() - start);
    } catch (error: any) {
      return this.errorResult(this.partnerId, this.segmentId, [{ itemId: 'sync', error: error.message }], Date.now() - start);
    }
  }
}
