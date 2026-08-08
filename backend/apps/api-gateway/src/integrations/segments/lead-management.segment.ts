import { Injectable } from '@nestjs/common';
import { BaseSegmentAdapter } from './base-segment.adapter';
import { SegmentCategory, ConnectorConfig, SyncResult, SyncOptions } from './segment.types';

@Injectable()
export class LeadManagementSegment extends BaseSegmentAdapter {
  readonly id = 'lead-management';
  readonly partnerId = 'leadpro';
  readonly segmentId: SegmentCategory = 'lead-management';
  readonly name = 'Lead Management & Communication';
  readonly description = 'Lead qualification, viewing workflows, messaging, and VOIP';
  readonly regions = ['GB'];

  private readonly PARTNERS: Record<string, { name: string; url: string; features: string[] }> = {
    leadpro: { name: 'LeadPro', url: 'https://api.leadpro.co.uk', features: ['lead_tracking', 'responder'] },
    bridge_ai: { name: 'Bridge AI', url: 'https://api.bridgeai.co.uk', features: ['lead_qualification', 'viewing_workflows'] },
    tappter: { name: 'Tappter', url: 'https://api.tappter.com', features: ['whatsapp', 'sms', 'omnichannel'] },
    yo_telecom: { name: 'Yo Telecom', url: 'https://api.yotelecom.co.uk', features: ['voip', 'call_logging'] },
    hybr: { name: 'Hybr', url: 'https://api.hybr.co.uk', features: ['student_lettings', 'young_professional'] },
  };

  async connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'leadpro'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'leadpro'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'leadpro'];
      const baseUrl = partner.url;

      if (!options?.entityTypes || options.entityTypes.includes('leads')) {
        const leads = await this.makeRequest<any[]>(
          `${baseUrl}/v1/leads?agency_id=${config.agencyId}`,
          { headers: { 'X-API-Key': config.credentials.apiKey } },
        );
        for (const lead of (leads || [])) {
          try { processed++; } catch (e: any) { errors.push({ itemId: lead.id, error: e.message }); }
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
