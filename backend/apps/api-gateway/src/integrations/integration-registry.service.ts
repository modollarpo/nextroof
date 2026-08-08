import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationCategory } from './adapters/base.adapter';

@Injectable()
export class IntegrationRegistryService {
  private readonly logger = new Logger(IntegrationRegistryService.name);
  private readonly adapters = new Map<string, BaseIntegrationAdapter>();

  registerAdapter(adapter: BaseIntegrationAdapter): void {
    if (this.adapters.has(adapter.id)) {
      this.logger.warn(`Adapter '${adapter.id}' already registered — overwriting`);
    }
    this.adapters.set(adapter.id, adapter);
    this.logger.log(`Registered adapter: ${adapter.id} (${adapter.name})`);
  }

  registerAdapters(adapters: BaseIntegrationAdapter[]): void {
    for (const adapter of adapters) {
      this.registerAdapter(adapter);
    }
  }

  getAdapter(id: string): BaseIntegrationAdapter {
    const adapter = this.adapters.get(id);
    if (!adapter) {
      throw new NotFoundException(`Integration adapter '${id}' not found`);
    }
    return adapter;
  }

  getAdaptersByCategory(category: IntegrationCategory): BaseIntegrationAdapter[] {
    return Array.from(this.adapters.values()).filter(a => a.category === category);
  }

  getAdaptersByRegion(region: string): BaseIntegrationAdapter[] {
    return Array.from(this.adapters.values()).filter(
      a => a.regions.includes('*') || a.regions.includes(region),
    );
  }

  getAllAdapters(): BaseIntegrationAdapter[] {
    return Array.from(this.adapters.values());
  }

  getAdapterIds(): string[] {
    return Array.from(this.adapters.keys());
  }

  hasAdapter(id: string): boolean {
    return this.adapters.has(id);
  }
}
