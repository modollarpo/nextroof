import { Injectable } from '@nestjs/common';
import { BaseIntegrationAdapter, IntegrationConfig, ConnectionResult } from '../adapters/base.adapter';

@Injectable()
export class CheckatradeAdapter extends BaseIntegrationAdapter {
  readonly id = 'checkatrade';
  readonly name = 'Checkatrade';
  readonly category = 'compliance' as const;
  readonly authType = 'apikey' as const;
  readonly regions = ['GB'];

  private readonly BASE_URL = 'https://api.checkatrade.com/v1';

  async connect(config: IntegrationConfig): Promise<ConnectionResult> {
    try {
      await this.makeRequest<{ status: string }>(`${this.BASE_URL}/ping`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return { success: true, connectedAt: new Date() };
    } catch {
      return { success: false, connectedAt: new Date(), message: 'Checkatrade API connection failed' };
    }
  }

  async disconnect(agencyId: string): Promise<void> {
    this.logger.log(`Disconnecting Checkatrade for agency ${agencyId}`);
  }

  async testConnection(config: IntegrationConfig): Promise<boolean> {
    try {
      await this.makeRequest(`${this.BASE_URL}/ping`, {
        headers: { 'X-API-Key': config.credentials.apiKey },
      });
      return true;
    } catch {
      return false;
    }
  }

  async verifyMember(
    config: IntegrationConfig,
    memberId: string,
  ): Promise<{
    verified: boolean;
    member?: {
      companyName: string;
      tradingName: string;
      memberSince: string;
      memberStatus: string;
      averageScore: number;
      totalReviews: number;
      trades: string[];
      postcode: string;
      telephone: string;
      verified: boolean;
      insurance: boolean;
    };
  }> {
    try {
      const response = await this.makeRequest<any>(
        `${this.BASE_URL}/members/${memberId}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return {
        verified: response.memberStatus === 'active',
        member: {
          companyName: response.companyName,
          tradingName: response.tradingName,
          memberSince: response.memberSince,
          memberStatus: response.memberStatus,
          averageScore: response.averageScore,
          totalReviews: response.totalReviews,
          trades: response.trades,
          postcode: response.postcode,
          telephone: response.telephone,
          verified: response.verified,
          insurance: response.insurance,
        },
      };
    } catch {
      return { verified: false };
    }
  }

  async getReviews(
    config: IntegrationConfig,
    memberId: string,
    limit = 10,
  ): Promise<{
    reviews: Array<{
      author: string;
      score: number;
      text: string;
      date: string;
      trade: string;
      verified: boolean;
    }>;
  }> {
    try {
      const response = await this.makeRequest<any>(
        `${this.BASE_URL}/members/${memberId}/reviews?limit=${limit}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return {
        reviews: (response.reviews || []).map((r: any) => ({
          author: r.author,
          score: r.score,
          text: r.text,
          date: r.date,
          trade: r.trade,
          verified: r.verified,
        })),
      };
    } catch {
      return { reviews: [] };
    }
  }

  async searchByTrade(
    config: IntegrationConfig,
    trade: string,
    postcode: string,
    radius = 10,
  ): Promise<{
    members: Array<{
      memberId: string;
      companyName: string;
      averageScore: number;
      totalReviews: number;
      distance: number;
    }>;
  }> {
    try {
      const response = await this.makeRequest<any>(
        `${this.BASE_URL}/search?trade=${encodeURIComponent(trade)}&postcode=${encodeURIComponent(postcode)}&radius=${radius}`,
        { headers: { 'X-API-Key': config.credentials.apiKey } },
      );
      return {
        members: (response.members || []).map((m: any) => ({
          memberId: m.memberId,
          companyName: m.companyName,
          averageScore: m.averageScore,
          totalReviews: m.totalReviews,
          distance: m.distance,
        })),
      };
    } catch {
      return { members: [] };
    }
  }
}
