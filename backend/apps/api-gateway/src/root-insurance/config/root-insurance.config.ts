import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class RootInsuranceConfig {
  constructor(private config: ConfigService) {}

  get apiKey(): string {
    return this.config.get<string>('ROOT_API_KEY') ?? '';
  }

  get environment(): string {
    return this.config.get<string>('ROOT_ENVIRONMENT', 'sandbox');
  }

  get organisationId(): string {
    return this.config.get<string>('ROOT_ORGANISATION_ID') ?? '';
  }

  get productModuleRgi(): string {
    return this.config.get<string>('ROOT_PRODUCT_MODULE_RGI', 'nextroof_rgi');
  }

  get productModuleTli(): string {
    return this.config.get<string>('ROOT_PRODUCT_MODULE_TLI', 'nextroof_tli');
  }

  get productModuleDri(): string {
    return this.config.get<string>('ROOT_PRODUCT_MODULE_DRI', 'nextroof_dri');
  }

  get webhookSecret(): string {
    return this.config.get<string>('ROOT_WEBHOOK_SECRET') ?? '';
  }

  get baseUrl(): string {
    return this.environment === 'production'
      ? 'https://api.uk.rootplatform.com/v1/insurance'
      : 'https://sandbox.uk.rootplatform.com/v1/insurance';
  }

  getProductModuleType(productType: string): string {
    switch (productType) {
      case 'rgi': return this.productModuleRgi;
      case 'tli': return this.productModuleTli;
      case 'dri': return this.productModuleDri;
      default: return productType;
    }
  }
}
