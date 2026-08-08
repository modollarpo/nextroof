import { Injectable } from '@nestjs/common';
import { BaseSegmentAdapter } from './base-segment.adapter';
import { SegmentCategory, ConnectorConfig, SyncResult, SyncOptions } from './segment.types';

@Injectable()
export class SalesProgressionSegment extends BaseSegmentAdapter {
  readonly id = 'sales-progression';
  readonly partnerId = 'viewmychain';
  readonly segmentId: SegmentCategory = 'sales-progression';
  readonly name = 'Sales Progression & Auctions';
  readonly description = 'Chain tracking, milestone updates, and online auctions';
  readonly regions = ['GB'];

  private readonly PARTNERS: Record<string, { name: string; url: string; features: string[] }> = {
    viewmychain: { name: 'ViewMyChain', url: 'https://api.viewmychain.co.uk', features: ['chain_tracking', 'milestones'] },
    bamboo_auctions: { name: 'Bamboo Auctions', url: 'https://api.bambooauctions.co.uk', features: ['online_auctions'] },
    snappily: { name: 'Snappily', url: 'https://api.snappily.co.uk', features: ['sales_progression'] },
  };

  async connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'viewmychain'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'viewmychain'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'viewmychain'];
      const baseUrl = partner.url;

      if (!options?.entityTypes || options.entityTypes.includes('chains')) {
        const chains = await this.makeRequest<any[]>(
          `${baseUrl}/v1/chains?agency_id=${config.agencyId}`,
          { headers: { 'X-API-Key': config.credentials.apiKey } },
        );
        for (const chain of (chains || [])) {
          try { processed++; } catch (e: any) { errors.push({ itemId: chain.id, error: e.message }); }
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
