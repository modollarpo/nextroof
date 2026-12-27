import { Injectable, Logger, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DpsTokenResponse,
  DpsTenancyCreateRequest,
  DpsTenancyCreateResponse,
  DpsMarkForBankTransferRequest,
  DpsMarkForBankTransferResponse,
  DpsErrorResponse,
} from './dps.types';

@Injectable()
export class DpsClientService {
  private readonly logger = new Logger(DpsClientService.name);
  private cachedToken: string | null = null;
  private tokenExpiresAt = 0;

  constructor(private readonly config: ConfigService) {}

  get isConfigured(): boolean {
    const clientId = this.clientId;
    const clientSecret = this.clientSecret;
    return !!clientId && !!clientSecret && !clientId.startsWith('placeholder');
  }

  get baseUrl(): string {
    return this.config.get<string>('DPS_BASE_URL', 'https://api-uat.depositprotection.com').replace(/\/$/, '');
  }

  get clientId(): string {
    return this.config.get<string>('DPS_CLIENT_ID', '');
  }

  get clientSecret(): string {
    return this.config.get<string>('DPS_CLIENT_SECRET', '');
  }

  get defaultAgentId(): string {
    return this.config.get<string>('DPS_AGENT_ID', '1234567');
  }

  /**
   * Obtain an OAuth 2.0 access token via Client Credentials flow.
   * Caches token until 60 seconds before expiration.
   */
  async getAccessToken(): Promise<string> {
    const now = Date.now();
    if (this.cachedToken && this.tokenExpiresAt > now + 60000) {
      return this.cachedToken;
    }

    if (!this.isConfigured) {
      throw new BadRequestException(
        'DPS integration is not configured. Please set DPS_CLIENT_ID and DPS_CLIENT_SECRET.',
      );
    }

    const tokenUrl = `${this.baseUrl}/v1.0/connect/token`;
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: this.clientId,
      client_secret: this.clientSecret,
    });

    this.logger.debug(`Requesting DPS access token from ${tokenUrl}`);
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });

    if (!response.ok) {
      const errText = await response.text();
      this.logger.error(`DPS Token request failed (${response.status}): ${errText}`);
      throw new BadRequestException(`DPS Authentication failed: ${response.status}`);
    }

    const data = (await response.json()) as DpsTokenResponse;
    this.cachedToken = data.access_token;
    this.tokenExpiresAt = Date.now() + (data.expires_in || 3600) * 1000;

    this.logger.log(`Obtained DPS access token, expires in ${data.expires_in}s`);
    return this.cachedToken;
  }

  /**
   * Create a tenancy deposit in DPS via POST /v1.0/tenancy/create.
   */
  async createTenancy(request: DpsTenancyCreateRequest): Promise<{ depositId: string }> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl}/v1.0/tenancy/create`;

    this.logger.log(`Registering tenancy with DPS at ${url} for VRN/Ref ${request.TenancyReference}`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(request),
    });

    const raw = await response.text();
    let data: any;
    try {
      data = JSON.parse(raw);
    } catch {
      data = { raw };
    }

    if (!response.ok) {
      this.handleError('DPS create tenancy failed', response.status, data);
    }

    const depositId = (data as DpsTenancyCreateResponse)['deposit ID'] || data?.depositId || data?.id;
    if (!depositId) {
      this.logger.error('DPS create succeeded but returned no deposit ID', data);
      throw new InternalServerErrorException('DPS did not return a valid deposit ID');
    }

    return { depositId: String(depositId) };
  }

  /**
   * Mark tenancy deposit for bank transfer via POST /v1.0/tenancy/MarkForBankTransfer.
   */
  async markForBankTransfer(
    request: DpsMarkForBankTransferRequest,
  ): Promise<{ paymentReference: string; requestId: string }> {
    const token = await this.getAccessToken();
    const url = `${this.baseUrl}/v1.0/tenancy/MarkForBankTransfer`;

    this.logger.log(`Marking deposit ${request.DepositId} for bank transfer at ${url}`);

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify(request),
    });

    const data = await response.json();
    if (!response.ok) {
      this.handleError('DPS MarkForBankTransfer failed', response.status, data);
    }

    const resObj = data as DpsMarkForBankTransferResponse;
    const paymentReference = resObj?.response?.paymentReference;
    if (!paymentReference) {
      throw new InternalServerErrorException('DPS did not return a payment reference');
    }

    return {
      paymentReference,
      requestId: resObj.requestId,
    };
  }

  private handleError(context: string, status: number, data: DpsErrorResponse | any): never {
    const err = data?.error || data?.Error;
    const details = err?.details || [];
    const detailMsg = details
      .map((d: any) => `${d.field || ''}: ${d.message || d.errors?.[0]?.message || ''}`)
      .filter(Boolean)
      .join('; ');

    const message = `${context} (HTTP ${status}): ${err?.message || data?.message || 'Unknown error'}${
      detailMsg ? ` — [${detailMsg}]` : ''
    }`;

    this.logger.error(message, JSON.stringify(data));
    throw new BadRequestException(message);
  }
}
