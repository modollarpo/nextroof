import { Injectable } from '@nestjs/common';
import { BaseSegmentAdapter } from './base-segment.adapter';
import { SegmentCategory, ConnectorConfig, SyncResult, SyncOptions } from './segment.types';

@Injectable()
export class MaintenanceSegment extends BaseSegmentAdapter {
  readonly id = 'maintenance';
  readonly partnerId = 'fixflo';
  readonly segmentId: SegmentCategory = 'maintenance';
  readonly name = 'Property Management & Maintenance';
  readonly description = 'Repair reporting, inspections, and maintenance tracking';
  readonly regions = ['GB'];

  private readonly PARTNERS: Record<string, { name: string; url: string; features: string[] }> = {
    fixflo: { name: 'Fixflo', url: 'https://api.fixflo.com', features: ['repair_reporting', 'maintenance_tracking'] },
    inventory_base: { name: 'Inventory Base', url: 'https://api.inventorybase.co.uk', features: ['inventory', 'inspections'] },
    brickwise: { name: 'Brickwise', url: 'https://api.brickwise.co.uk', features: ['maintenance_automation'] },
    touchright: { name: 'TouchRight', url: 'https://api.touchright.co.uk', features: ['inspections', 'condition_reporting'] },
  };

  async connect(config: ConnectorConfig): Promise<{ success: boolean; error?: string }> {
    try {
      const partner = this.PARTNERS[config.credentials?.partnerId || 'fixflo'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'fixflo'];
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
      const partner = this.PARTNERS[config.credentials?.partnerId || 'fixflo'];
      const baseUrl = partner.url;

      if (!options?.entityTypes || options.entityTypes.includes('maintenance')) {
        const jobs = await this.makeRequest<any[]>(
          `${baseUrl}/v1/jobs?agency_id=${config.agencyId}`,
          { headers: { 'X-API-Key': config.credentials.apiKey } },
        );
        for (const job of (jobs || [])) {
          try { processed++; } catch (e: any) { errors.push({ itemId: job.id, error: e.message }); }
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
