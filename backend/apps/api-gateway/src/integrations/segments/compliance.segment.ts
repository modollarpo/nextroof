import { Injectable } from '@nestjs/common';
import { BaseSegmentAdapter } from './base-segment.adapter';
import { SegmentCategory, ConnectorConfig, SyncResult, SyncOptions } from './segment.types';

@Injectable()
export class ComplianceSegment extends BaseSegmentAdapter {
  readonly id = 'compliance';
  readonly partnerId = 'smartsearch';
  readonly segmentId: SegmentCategory = 'compliance';
  readonly name = 'Compliance, AML & Onboarding';
  readonly description = 'AML checks, identity verification, safety certificates';
  readonly regions = ['GB'];

  private readonly PARTNERS: Record<string, { name: string; url: string; features: string[] }> = {
    smartsearch: { name: 'SmartSearch', url: 'https://api.smartsearch.com', features: ['aml', 'identity_verification'] },
    kotini: { name: 'Kotini', url: 'https://api.kotini.co.uk', features: ['buyer_seller_onboarding'] },
    moverly: { name: 'Moverly', url: 'https://api.moverly.com', features: ['material_information', 'compliance'] },
    aut_cert: { name: 'AutoCert', url: 'https://api.autocert.co.uk', features: ['gas_cert', 'electric_cert', 'epc'] },
    symple: { name: 'Symple', url: 'https://api.symple.co.uk', features: ['compliance_tracking'] },
    gas_safe: { name: 'Gas Safe Register', url: 'https://api.gassaferegister.co.uk', features: ['gas_engineer_verification'] },
  };

  async connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'smartsearch'];
      await this.makeRequest(`${partner.url}/v1/ping`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'smartsearch'];
      await this.makeRequest(`${partner.url}/v1/ping`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'smartsearch'];
      const baseUrl = partner.url;

      if (!options?.entityTypes || options.entityTypes.includes('aml_checks')) {
        const checks = await this.makeRequest<any[]>(
          `${baseUrl}/v1/checks?agency_id=${config.agencyId}`,
          { headers: { 'X-API-Key': config.credentials.apiKey } },
        );
        for (const check of (checks || [])) {
          try { processed++; } catch (e: any) { errors.push({ itemId: check.id, error: e.message }); }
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
