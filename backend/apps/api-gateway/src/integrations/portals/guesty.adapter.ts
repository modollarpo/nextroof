import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult, WebhookResult, PropertyMapping } from '../adapters/base.adapter';

interface GuestyTokenCache {
  accessToken: string;
  expiresAt: number;
}

@Injectable()
export class GuestyAdapter extends BaseIntegrationAdapter {
  readonly id = 'guesty';
  readonly name = 'Guesty';
  readonly category = 'portal' as const;
  readonly authType = 'oauth2' as const;
  readonly regions = ['*'];

  private readonly BASE_URL = 'https://open-api.guesty.com/v1';
  private readonly TOKEN_URL = 'https://open-api.guesty.com/oauth2/token';
  private tokenCache = new Map<string, GuestyTokenCache>();

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      const token = await this.getAccessToken(config);
      const listings = await this.makeRequest<{ success: boolean; data: { docs: any[] } }>(
        `${this.BASE_URL}/listings`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return {
        success: true,
        connectedAt: new Date(),
        metadata: {
          tokenType: 'Bearer',
          expiresIn: 86400,
          listingsCount: listings.data?.docs?.length ?? 0,
        },
      };
    } catch (err) {
      return {
        success: false,
        connectedAt: new Date(),
        message: `Guesty connection failed: ${(err as Error).message}`,
      };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.tokenCache.delete(agencyId);
    this.logger.log(`Disconnected Guesty for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      const token = await this.getAccessToken(config);
      await this.makeRequest(`${this.BASE_URL}/accounts/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      return true;
    } catch {
      return false;
    }
  }

  async getAccessToken(config: IntegrationConfig): Promise<string> {
    const cacheKey = config.agencyId;
    const cached = this.tokenCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now() + 300_000) {
      return cached.accessToken;
    }

    const clientId = config.credentials.clientId;
    const clientSecret = config.credentials.clientSecret;

    const params = new URLSearchParams({
      grant_type: 'client_credentials',
      scope: 'open-api',
      client_id: clientId,
      client_secret: clientSecret,
    });

    const response = await fetch(this.TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Guesty OAuth failed (${response.status}): ${body}`);
    }

    const data = (await response.json()) as {
      access_token: string;
      expires_in: number;
      token_type: string;
    };

    this.tokenCache.set(cacheKey, {
      accessToken: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    });

    return data.access_token;
  }

  async publishProperty(
    config: IntegrationConfig,
    property: PropertyMapping,
  ): Promise<{ success: boolean; externalId?: string; error?: string }> {
    try {
      const token = await this.getAccessToken(config);
      const response = await this.makeRequest<{ success: boolean; data: { _id: string } }>(
        `${this.BASE_URL}/listings`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: {
            title: property.title,
            description: property.description,
            accommodates: (property.bedrooms || 1) * 2,
            bedrooms: property.bedrooms,
            bathrooms: property.bathrooms,
            address: {
              street: property.address.line1,
              city: property.address.city,
              zip: property.address.postcode,
              country: property.address.country || 'GB',
              lat: property.latitude,
              lng: property.longitude,
            },
            pictures: (property.images || []).map((img, i) => ({
              url: img.url,
              caption: img.caption,
              order: img.order ?? i,
            })),
            roomType: property.propertyType === 'apartment' ? 'entire/apartment' : 'entire/home',
            propertyType: property.propertyType,
          },
        },
      );
      return { success: true, externalId: response.data?._id };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  async fetchProperty(
    config: IntegrationConfig,
    externalId: string,
  ): Promise<Record<string, any> | null> {
    try {
      const token = await this.getAccessToken(config);
      const response = await this.makeRequest<{ success: boolean; data: any }>(
        `${this.BASE_URL}/listings/${externalId}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return response.data;
    } catch {
      return null;
    }
  }

  async fetchLeads(config: IntegrationConfig): Promise<any[]> {
    try {
      const token = await this.getAccessToken(config);
      const response = await this.makeRequest<{ success: boolean; data: { docs: any[] } }>(
        `${this.BASE_URL}/reservations?status=new&limit=100`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return (response.data?.docs ?? []).map((r: any) => ({
        externalId: r._id,
        portal: 'guesty',
        firstName: r.guest?.firstName || '',
        lastName: r.guest?.lastName || '',
        email: r.guest?.email || '',
        phone: r.guest?.phone || '',
        message: r.guest?.message || '',
        propertyRef: r.listingId,
        budget: r.price?.total || 0,
        currency: r.price?.currency || 'GBP',
        createdAt: new Date(r.createdAt),
      }));
    } catch {
      return [];
    }
  }

  async fetchCalendar(
    config: IntegrationConfig,
    listingId: string,
    startDate: string,
    endDate: string,
  ): Promise<any[]> {
    try {
      const token = await this.getAccessToken(config);
      const response = await this.makeRequest<{ success: boolean; data: any }>(
        `${this.BASE_URL}/calendar/listings/${listingId}?from=${startDate}&to=${endDate}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return response.data?.days ?? [];
    } catch {
      return [];
    }
  }

  async updateCalendar(
    config: IntegrationConfig,
    listingId: string,
    dates: Array<{ date: string; available: boolean; price?: number; minStay?: number }>,
  ): Promise<boolean> {
    try {
      const token = await this.getAccessToken(config);
      await this.makeRequest(
        `${this.BASE_URL}/calendar/listings/${listingId}`,
        {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}` },
          body: {
            days: dates.map(d => ({
              date: d.date,
              status: d.available ? 'available' : 'closed',
              ...(d.price != null && { price: d.price }),
              ...(d.minStay != null && { minStay: d.minStay }),
            })),
          },
        },
      );
      return true;
    } catch {
      return false;
    }
  }

  async fetchReservation(
    config: IntegrationConfig,
    reservationId: string,
  ): Promise<any | null> {
    try {
      const token = await this.getAccessToken(config);
      const response = await this.makeRequest<{ success: boolean; data: any }>(
        `${this.BASE_URL}/reservations/${reservationId}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return response.data;
    } catch {
      return null;
    }
  }

  async fetchReservations(
    config: IntegrationConfig,
    listingId?: string,
    status?: string,
  ): Promise<any[]> {
    try {
      const token = await this.getAccessToken(config);
      const params = new URLSearchParams({ limit: '100' });
      if (listingId) params.set('listingId', listingId);
      if (status) params.set('status', status);
      const response = await this.makeRequest<{ success: boolean; data: { docs: any[] } }>(
        `${this.BASE_URL}/reservations?${params.toString()}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      return response.data?.docs ?? [];
    } catch {
      return [];
    }
  }

  async onWebhook(payload: unknown, signature: string): Promise<WebhookResult> {
    const body = payload as any;
    const event = body?.event || body?.type || 'unknown';
    this.logger.log(`Guesty webhook: ${event}`);
    return { received: true, processed: true, event, data: body?.data };
  }
}
