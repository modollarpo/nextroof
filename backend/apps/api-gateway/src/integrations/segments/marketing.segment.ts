import { Injectable } from '@nestjs/common';
import { BaseSegmentAdapter } from './base-segment.adapter';
import { SegmentCategory, ConnectorConfig, SyncResult, SyncOptions } from './segment.types';

@Injectable()
export class MarketingSegment extends BaseSegmentAdapter {
  readonly id = 'marketing';
  readonly partnerId = 'propertybox';
  readonly segmentId: SegmentCategory = 'marketing';
  readonly name = 'Property Marketing & Valuations';
  readonly description = 'AI photography, descriptions, floor plans, EPC, and valuation tools';
  readonly regions = ['GB'];

  private readonly PARTNERS: Record<string, { name: string; url: string; features: string[] }> = {
    propertybox: { name: 'PropertyBox', url: 'https://api.propertybox.co.uk', features: ['ai_photography', 'descriptions'] },
    sprift: { name: 'Sprift', url: 'https://api.sprift.com', features: ['property_reports', 'prospecting'] },
    acaboom: { name: 'Acaboom', url: 'https://api.acaboom.com', features: ['market_appraisal', 'proposals'] },
    focal_agent: { name: 'Focal Agent', url: 'https://api.focalagent.co.uk', features: ['photography', 'floor_plans', 'cgi'] },
  };

  async connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'propertybox'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'propertybox'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'propertybox'];
      const baseUrl = partner.url;

      if (!options?.entityTypes || options.entityTypes.includes('property_reports')) {
        const reports = await this.makeRequest<any[]>(
          `${baseUrl}/v1/reports?agency_id=${config.agencyId}`,
          { headers: { 'X-API-Key': config.credentials.apiKey } },
        );
        for (const report of (reports || [])) {
          try { processed++; } catch (e: any) { errors.push({ itemId: report.id, error: e.message }); }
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
