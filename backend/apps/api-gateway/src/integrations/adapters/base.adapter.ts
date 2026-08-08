import { Logger } from '@nestjs/common';

export type IntegrationCategory =
  | 'portal' | 'compliance' | 'accounting' | 'communications'
  | 'crm' | 'data' | 'payments' | 'insurance' | 'maintenance'
  | 'marketing' | 'analytics';

export type AuthType = 'oauth2' | 'apikey' | 'basic' | 'bearer' | 'webhook';

export interface IntegrationConfig {
  agencyId: string;
  integrationId: string;
  credentials: Record<string, any>;
  settings?: Record<string, any>;
  accessToken?: string;
  refreshToken?: string;
  tokenExpiresAt?: number;
}

export interface ConnectionResult {
  success: boolean;
  connectedAt: Date;
  message?: string;
  metadata?: Record<string, any>;
}

export interface WebhookResult {
  received: boolean;
  processed: boolean;
  event?: string;
  data?: Record<string, any>;
}

export interface SyncOptions {
  agencyId: string;
  propertyId?: string;
  direction: 'inbound' | 'outbound';
  batchSize?: number;
  forceFullSync?: boolean;
}

export interface SyncResult {
  success: boolean;
  itemsProcessed: number;
  itemsSucceeded: number;
  itemsFailed: number;
  errors: Array<{ itemId: string; error: string }>;
  duration: number;
}

export interface PropertyMapping {
  externalId?: string;
  title: string;
  description: string;
  propertyType: string;
  listingType: string;
  price: number;
  currency: string;
  bedrooms: number;
  bathrooms: number;
  address: {
    line1: string;
    line2?: string;
    city: string;
    postcode: string;
    country: string;
  };
  features: string[];
  images: Array<{ url: string; caption?: string; order?: number }>;
  floorPlanUrl?: string;
  epcRating?: string;
  sqm?: number;
  yearBuilt?: number;
  latitude?: number;
  longitude?: number;
  virtualTourUrl?: string;
}

export interface PortalLead {
  externalId: string;
  portal: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  message?: string;
  propertyRef?: string;
  budget?: number;
  currency?: string;
  createdAt: Date;
  metadata?: Record<string, any>;
}

export abstract class BaseIntegrationAdapter {
  protected readonly logger: Logger;

  abstract readonly id: string;
  abstract readonly name: string;
  abstract readonly category: IntegrationCategory;
  abstract readonly authType: AuthType;
  abstract readonly regions: string[];

  constructor() {
    this.logger = new Logger(this.constructor.name);
  }

  abstract connect(config: IntegrationConfig): Promise<ConnectionResult>;
  abstract disconnect(agencyId: string): Promise<void>;
  abstract testConnection(config: IntegrationConfig): Promise<boolean>;

  onConnect?(config: IntegrationConfig): Promise<void>;
  onDisconnect?(agencyId: string): Promise<void>;
  onWebhook?(payload: unknown, signature: string): Promise<WebhookResult>;

  protected async makeRequest<T = any>(
    url: string,
    options: {
      method?: string;
      headers?: Record<string, string>;
      body?: any;
      timeout?: number;
    } = {},
  ): Promise<T> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeout ?? 30000);

    try {
      const response = await fetch(url, {
        method: options.method ?? 'GET',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...options.headers,
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorBody}`);
      }

      return (await response.json()) as T;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  protected buildAuthHeaders(config: IntegrationConfig): Record<string, string> {
    switch (this.authType) {
      case 'oauth2':
      case 'bearer':
        return config.accessToken
          ? { Authorization: `Bearer ${config.accessToken}` }
          : {};
      case 'apikey':
        return config.credentials.apiKey
          ? { 'X-API-Key': config.credentials.apiKey }
          : {};
      case 'basic': {
        const { username, password } = config.credentials;
        return username
          ? { Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}` }
          : {};
      }
      default:
        return {};
    }
  }
}
