import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { trueLayerAuthBase, trueLayerApiBase } from '../../common/utils/truelayer.util';

export type OpenBankingProviderType = 'truelayer' | 'plaid' | 'mono' | 'okra';

@Injectable()
export class OpenBankingProvider {
  private readonly logger = new Logger(OpenBankingProvider.name);

  constructor(private config: ConfigService) {}

  async initiatePayment(data: { amount: number; currency: string; walletId: string }): Promise<{ reference: string; checkoutUrl: string }> {
    this.logger.log(`Initiating Open Banking payment for wallet ${data.walletId}`);
    // Open Banking payment initiation (TrueLayer/Plaid/Mono Payment Initiation)
    // is not yet integrated. Fail loudly instead of returning a fabricated
    // checkout URL that would take the user nowhere.
    throw new Error('Open Banking payment initiation is not yet available. Use card or bank-transfer top-up instead.');
  }

  async getConsentUrl(provider: string, userId: string, redirectUri: string): Promise<string> {
    switch (provider) {
      case 'truelayer': return this.getTruelayerConsentUrl(userId, redirectUri);
      case 'plaid':     return this.getPlaidConsentUrl(userId, redirectUri);
      case 'mono':      return this.getMonoConsentUrl(userId, redirectUri);
      default:          throw new Error(`Unsupported Open Banking provider: ${provider}`);
    }
  }

  private async getTruelayerConsentUrl(userId: string, redirectUri: string): Promise<string> {
    const clientId = this.config.getOrThrow('TRUELAYER_CLIENT_ID');
    const params = new URLSearchParams({
      response_type: 'code', client_id: clientId, scope: 'info accounts balance transactions',
      redirect_uri: redirectUri, providers: 'uk-ob-all uk-oauth-all',
      state: Buffer.from(JSON.stringify({ userId, provider: 'truelayer' })).toString('base64'),
    });
    return `${trueLayerAuthBase(this.config)}/?${params}`;
  }

  private async getPlaidConsentUrl(userId: string, redirectUri: string): Promise<string> {
    const clientId = this.config.get('PLAID_CLIENT_ID', '');
    const secret   = this.config.get('PLAID_SECRET', '');
    const res = await axios.post('https://sandbox.plaid.com/link/token/create', {
      client_id: clientId, secret, client_name: 'NextRoof',
      user: { client_user_id: userId }, products: ['transactions', 'income_verification'],
      country_codes: ['GB', 'NG', 'GH', 'KE', 'ZA', 'US'],
      redirect_uri: redirectUri, language: 'en',
    });
    return `https://cdn.plaid.com/link/v2/stable/link.html?token=${res.data.link_token}`;
  }

  private async getMonoConsentUrl(userId: string, redirectUri: string): Promise<string> {
    const publicKey = this.config.get('MONO_PUBLIC_KEY', '');
    return `https://connect.mono.co/?key=${publicKey}&scope=accounts,transactions&redirect_url=${encodeURIComponent(redirectUri)}&reference=${userId}`;
  }

  async exchangeCode(provider: string, code: string): Promise<{ accessToken: string; accountId: string }> {
    switch (provider) {
      case 'truelayer': {
        const res = await axios.post(`${trueLayerAuthBase(this.config)}/connect/token`, {
          grant_type: 'authorization_code', client_id: this.config.get('TRUELAYER_CLIENT_ID'),
          client_secret: this.config.get('TRUELAYER_CLIENT_SECRET'), code,
          redirect_uri: this.config.get('TRUELAYER_REDIRECT_URI'),
        });
        return { accessToken: res.data.access_token, accountId: '' };
      }
      default: throw new Error(`Unsupported Open Banking provider: "${provider}". Supported values: truelayer, plaid, mono`);
    }
  }

  async exchangeCodePlaid(publicToken: string): Promise<{ accessToken: string; accountId: string }> {
    const clientId = this.config.getOrThrow('PLAID_CLIENT_ID');
    const secret   = this.config.getOrThrow('PLAID_SECRET');
    const baseUrl  = this.config.get('PLAID_ENV', 'sandbox') === 'production'
      ? 'https://production.plaid.com'
      : 'https://sandbox.plaid.com';

    const res = await axios.post(`${baseUrl}/item/public_token/exchange`, {
      client_id: clientId, secret, public_token: publicToken,
    });
    // Get first account ID
    const accsRes = await axios.post(`${baseUrl}/accounts/get`, {
      client_id: clientId, secret, access_token: res.data.access_token,
    });
    const accountId = accsRes.data.accounts?.[0]?.account_id ?? '';
    return { accessToken: res.data.access_token, accountId };
  }

  async exchangeCodeMono(code: string): Promise<{ accessToken: string; accountId: string }> {
    const secretKey = this.config.getOrThrow('MONO_SECRET_KEY');
    const res = await axios.post('https://api.withmono.com/account/auth', {
      code,
    }, { headers: { 'mono-sec-key': secretKey } });
    return { accessToken: res.data.token, accountId: res.data.id ?? '' };
  }

  // Unused block needed to close the switch properly

  async getTransactions(provider: string, accessToken: string, from: Date, to: Date): Promise<any[]> {
    switch (provider) {
      case 'truelayer': {
        const tlApi = trueLayerApiBase(this.config);
        const res = await axios.get(`${tlApi}/data/v1/accounts`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const accountId = res.data.results[0]?.account_id;
        if (!accountId) return [];
        const txRes = await axios.get(
          `${tlApi}/data/v1/accounts/${accountId}/transactions?from=${from.toISOString()}&to=${to.toISOString()}`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        return txRes.data.results ?? [];
      }
      default: return [];
    }
  }
}
