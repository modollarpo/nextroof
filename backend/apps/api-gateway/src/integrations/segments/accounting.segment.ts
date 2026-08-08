import { Injectable } from '@nestjs/common';
import { BaseSegmentAdapter } from './base-segment.adapter';
import { SegmentCategory, ConnectorConfig, SyncResult, SyncOptions } from './segment.types';

@Injectable()
export class AccountingSegment extends BaseSegmentAdapter {
  readonly id = 'accounting';
  readonly partnerId = 'lettspay';
  readonly segmentId: SegmentCategory = 'accounting';
  readonly name = 'Accounting, Utilities & Portals';
  readonly description = 'Client accounting, rent collection, utility changeovers, and portal feeds';
  readonly regions = ['GB'];

  private readonly PARTNERS: Record<string, { name: string; url: string; features: string[] }> = {
    lettspay: { name: 'LettsPay', url: 'https://api.lettspay.co.uk', features: ['client_accounting', 'rent_collection', 'payouts'] },
    just_move_in: { name: 'Just Move In', url: 'https://api.justmovein.co.uk', features: ['utility_changeovers', 'void_management'] },
    rightmove: { name: 'Rightmove', url: 'https://api.rightmove.co.uk', features: ['portal_feed'] },
    zoopla: { name: 'Zoopla', url: 'https://api.zoopla.co.uk', features: ['portal_feed'] },
    onthemarket: { name: 'OnTheMarket', url: 'https://api.onthemarket.com', features: ['portal_feed'] },
    homeflow: { name: 'Homeflow', url: 'https://api.homeflow.co.uk', features: ['website_sync', 'lead_generation'] },
  };

  async connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'lettspay'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'lettspay'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'lettspay'];
      const baseUrl = partner.url;

      if (!options?.entityTypes || options.entityTypes.includes('transactions')) {
        const transactions = await this.makeRequest<any[]>(
          `${baseUrl}/v1/transactions?agency_id=${config.agencyId}`,
          { headers: { 'X-API-Key': config.credentials.apiKey } },
        );
        for (const tx of (transactions || [])) {
          try { processed++; } catch (e: any) { errors.push({ itemId: tx.id, error: e.message }); }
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
