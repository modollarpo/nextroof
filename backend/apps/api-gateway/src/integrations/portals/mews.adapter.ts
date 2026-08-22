import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface MewsCredentials {
  clientToken: string;
  accessToken: string;
}

@Injectable()
export class MewsAdapter {
  private readonly logger = new Logger(MewsAdapter.name);

  constructor(private config: ConfigService) {}

  private getBaseUrl(): string {
    const env = this.config.get<string>('MEWS_ENV', 'production');
    return env === 'demo'
      ? 'https://api.mews-demo.com/api/connector/v1'
      : 'https://api.mews.com/api/connector/v1';
  }

  async post<T = any>(
    creds: MewsCredentials,
    path: string,
    body: Record<string, any> = {},
  ): Promise<T> {
    const url = `${this.getBaseUrl()}/${path}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          ClientToken: creds.clientToken,
          AccessToken: creds.accessToken,
          Client: 'NextRoof-Integration',
          ...body,
        }),
        signal: controller.signal,
      });

      const text = await response.text();

      if (!response.ok) {
        this.logger.error(`Mews API ${response.status} at ${path}: ${text}`);
        throw new Error(`Mews API ${response.status}: ${text}`);
      }

      return JSON.parse(text);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async getConfiguration(creds: MewsCredentials) {
    return this.post(creds, 'configuration/get');
  }

  async getAllResources(creds: MewsCredentials, limit = 100) {
    return this.post(creds, 'resources/getAll', { Limit: limit });
  }

  async getAllResourceCategories(creds: MewsCredentials) {
    return this.post(creds, 'resourceCategories/getAll');
  }

  async getAllResourceFeatures(creds: MewsCredentials) {
    return this.post(creds, 'resourceFeatures/getAll');
  }

  async getAllServices(creds: MewsCredentials) {
    return this.post(creds, 'services/getAll');
  }

  async getAllRates(creds: MewsCredentials) {
    return this.post(creds, 'rates/getAll');
  }

  async getAllReservations(
    creds: MewsCredentials,
    opts: {
      states?: string[];
      serviceIds?: string[];
      limit?: number;
      cursor?: string;
    } = {},
  ) {
    return this.post(creds, 'reservations/getAll/2023-06-06', {
      States: opts.states,
      ServiceIds: opts.serviceIds,
      Limitation: {
        Count: opts.limit || 100,
        ...(opts.cursor ? { Cursor: opts.cursor } : {}),
      },
    });
  }

  async getImageUrls(creds: MewsCredentials, imageIds: string[]) {
    return this.post(creds, 'images/getImageUrls', { ImageIds: imageIds });
  }

  async getAllCustomers(
    creds: MewsCredentials,
    opts: { limit?: number; cursor?: string } = {},
  ) {
    return this.post(creds, 'customers/getAll', {
      Limitation: {
        Count: opts.limit || 100,
        ...(opts.cursor ? { Cursor: opts.cursor } : {}),
      },
    });
  }

  async getResourceOccupancy(
    creds: MewsCredentials,
    resourceIds: string[],
    startUtc: string,
    endUtc: string,
  ) {
    return this.post(creds, 'resources/getOccupancyState', {
      ResourceIds: resourceIds,
      StartUtc: startUtc,
      EndUtc: endUtc,
    });
  }
}
