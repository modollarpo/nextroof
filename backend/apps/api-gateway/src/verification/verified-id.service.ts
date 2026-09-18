// ============================================================
// NextRoof — Microsoft Entra Verified ID Service
// Decentralized-identity credential PRESENTATION (verification)
// using AZURE_VERIFIED_ID_* credentials. Fail-closed: when not
// configured the service refuses presentation requests (503)
// instead of returning a mock.
// ============================================================
import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { randomUUID } from 'crypto';

// Microsoft Entra Verified ID API resource app id (fixed)
const VERIFIED_ID_RESOURCE = '3db474b9-6a0c-4840-96ac-1fceb342124f';
const VERIFIED_ID_BASE = 'https://verifiedid.did.msidentity.com/v1.0/verifiableCredentials';

export interface VerifiedIdPresentation {
  requestId: string;
  url: string;
  expiry: number;
  mock: boolean;
}

export interface VerifiedIdCallbackResult {
  requestId: string | null;
  state: string | null;
  requestStatus: string | null;
  verified: boolean;
  subject: string | null;
  error: string | null;
}

@Injectable()
export class VerifiedIdService {
  private readonly logger = new Logger(VerifiedIdService.name);
  private readonly tenantId: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly did: string;
  private readonly callbackUrl: string;

  constructor(
    @InjectRedis() private readonly redis: Redis,
    private readonly config: ConfigService,
  ) {
    this.tenantId = config.get('AZURE_VERIFIED_ID_TENANT_ID', '');
    this.clientId = config.get('AZURE_VERIFIED_ID_CLIENT_ID', '');
    this.clientSecret = config.get('AZURE_VERIFIED_ID_CLIENT_SECRET', '');
    this.did = config.get('AZURE_VERIFIED_ID_DID', '');
    this.callbackUrl = config.get(
      'VERIFIED_ID_CALLBACK_URL',
      `${config.get('API_URL', 'https://api.nextroof.co.uk/api/v1')}/verification/verified-id/callback`,
    );
  }

  isConfigured(): boolean {
    return !!(
      this.tenantId && this.clientId && this.clientSecret && this.did &&
      !this.tenantId.includes('your-') &&
      !this.clientId.includes('your-') &&
      !this.clientSecret.includes('your-') &&
      !this.did.includes('your-')
    );
  }

  private async getAccessToken(): Promise<string> {
    const cached = await this.redis.get('verifiedid:token');
    if (cached) return cached;

    const res = await fetch(`https://login.microsoftonline.com/${this.tenantId}/oauth2/v2.0/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.clientId,
        client_secret: this.clientSecret,
        scope: `${VERIFIED_ID_RESOURCE}/.default`,
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Verified ID token request failed: ${res.status} ${err}`);
    }

    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (data.access_token) {
      const ttl = Math.max(60, Math.floor((data.expires_in ?? 3600) - 300));
      await this.redis.setex('verifiedid:token', ttl, data.access_token);
    }
    return data.access_token ?? '';
  }

  async createPresentationRequest(opts: {
    purpose?: string;
    credentialType?: string;
    state?: string;
  } = {}): Promise<VerifiedIdPresentation> {
    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Entra Verified ID is not configured — set AZURE_VERIFIED_ID_TENANT_ID/CLIENT_ID/CLIENT_SECRET/DID. ' +
        'Presentation requests are refused rather than mocked.',
      );
    }

    const token = await this.getAccessToken();
    if (!token) throw new Error('Failed to acquire Entra Verified ID access token');

    const state = opts.state ?? randomUUID();
    const body = {
      authority: this.did,
      tenantId: this.tenantId,
      includeQRCode: true,
      registration: {
        clientName: 'NextRoof',
        purpose: opts.purpose ?? 'Verify your identity to NextRoof',
      },
      callback: {
        url: this.callbackUrl,
        state,
      },
      requestedCredentials: [
        {
          type: opts.credentialType ?? 'VerifiedIdentityCredential',
          purpose: opts.purpose ?? 'Verify your identity to NextRoof',
          acceptedIssuers: [this.did],
          configuration: {
            validation: { allowRevoked: true, validateLinking: false },
          },
        },
      ],
    };

    const res = await fetch(`${VERIFIED_ID_BASE}/createPresentationRequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const data = (await res.json()) as { requestId?: string; url?: string; expiry?: number; error?: any };
    if (!res.ok || !data.requestId) {
      throw new Error(`createPresentationRequest failed: ${res.status} ${JSON.stringify(data)}`);
    }

    this.logger.log(`Verified ID presentation request created: ${data.requestId}`);
    return { requestId: data.requestId, url: data.url ?? '', expiry: data.expiry ?? 0, mock: false };
  }

  handleCallback(body: Record<string, any>): VerifiedIdCallbackResult {
    const requestStatus = body?.requestStatus ?? null;
    const verified = requestStatus === 'presentation_verified' || requestStatus === 'issuance_successful';
    this.logger.log(
      `Verified ID callback: requestId=${body?.requestId ?? '?'} status=${requestStatus} verified=${verified}`,
    );
    return {
      requestId: body?.requestId ?? null,
      state: body?.state ?? null,
      requestStatus,
      verified,
      subject: body?.subject ?? null,
      error: body?.error?.message ?? null,
    };
  }
}
