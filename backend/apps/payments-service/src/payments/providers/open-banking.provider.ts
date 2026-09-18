import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import axios from 'axios';

export type OpenBankingProviderType = 'truelayer' | 'plaid' | 'mono' | 'okra';

export interface PlaidRecipient {
  name: string;
  bacs?: { account: string; sort_code: string };
  iban?: string;
  ach?: { routing: string; account: string };
}

export interface PaymentInitiationRequest {
  amount: number;
  currency: string;
  reference?: string;
  walletId?: string;
  tenancyId?: string;
  payee?: PlaidRecipient;
  payerBacs?: { account: string; sort_code: string };
}

export interface PaymentInitiationResult {
  reference: string;
  paymentId: string;
  paymentToken: string;
  checkoutUrl: string;
  status: string;
  recipientId?: string;
}

const LINK_HOST = 'https://cdn.plaid.com/link/v2/stable/link.html';
const SUPPORTED_CURRENCIES = ['GBP', 'USD', 'EUR'] as const;
const PAYMENT_STATUS_TERMINAL = new Set([
  'PAYMENT_STATUS_EXECUTED',
  'PAYMENT_STATUS_SETTLED',
  'PAYMENT_STATUS_FAILED',
  'PAYMENT_STATUS_CANCELLED',
  'PAYMENT_STATUS_BLOCKED',
  'PAYMENT_STATUS_INSUFFICIENT_FUNDS',
]);

@Injectable()
export class OpenBankingProvider {
  private readonly logger = new Logger(OpenBankingProvider.name);

  constructor(
    private config: ConfigService,
    @InjectRedis() private redis: Redis,
  ) {}

  private plaidBaseUrl(): string {
    const env = (this.config.get('PLAID_ENV', 'sandbox') ?? 'sandbox').toLowerCase();
    switch (env) {
      case 'production':
        return 'https://production.plaid.com';
      case 'development':
        return 'https://development.plaid.com';
      default:
        return 'https://sandbox.plaid.com';
    }
  }

  private plaidCreds(): { client_id: string; secret: string } {
    return {
      client_id: this.config.getOrThrow('PLAID_CLIENT_ID'),
      secret:    this.config.getOrThrow('PLAID_SECRET'),
    };
  }

  /** Normalises + validates the currency against Plaid-supported schemes. */
  private resolveCurrency(currency?: string): string {
    const cur = (currency ?? 'GBP').toUpperCase();
    if (!(SUPPORTED_CURRENCIES as readonly string[]).includes(cur)) {
      throw new BadRequestException(`Unsupported currency for Plaid Payment Initiation: ${cur} (supported: ${SUPPORTED_CURRENCIES.join(', ')})`);
    }
    return cur;
  }

  /** Returns the Plaid number-scheme object required for a currency. */
  private recipientNumbers(payee: PlaidRecipient, currency: string): Record<string, unknown> {
    switch (currency) {
      case 'USD': {
        if (!payee.ach?.routing || !payee.ach?.account) {
          throw new BadRequestException('USD payments require payee.ach { routing, account } (US ACH)');
        }
        const routing = payee.ach.routing.replace(/\D/g, '');
        const account = payee.ach.account.replace(/\D/g, '');
        if (routing.length !== 9) throw new BadRequestException('US ACH routing number must be 9 digits');
        if (!account) throw new BadRequestException('US ACH account number is required');
        return { ach: { routing, account } };
      }
      case 'EUR':
        if (!payee.iban) throw new BadRequestException('EUR payments require payee.iban (SEPA)');
        return { iban: payee.iban.toUpperCase().replace(/\s/g, '') };
      default: { // GBP
        if (!payee.bacs?.account && !(payee.bacs?.sort_code)) {
          throw new BadRequestException('GBP payments require payee.bacs { account, sort_code } (UK BACS)');
        }
        const account  = (payee.bacs?.account ?? '').replace(/\D/g, '');
        const sortCode = (payee.bacs?.sort_code ?? '').replace(/\D/g, '');
        if (sortCode.length !== 6) throw new BadRequestException('BACS sort code must be 6 digits (e.g. 112233)');
        if (account.length < 6 || account.length > 10) throw new BadRequestException('BACS account number must be 6-10 digits');
        return { bacs: { account, sort_code: sortCode } };
      }
    }
  }

  /**
   * Creates (or reuses) a Plaid Payment Initiation recipient for the payee
   * (e.g. the verified landlord's receiving account). Idempotent server-side,
   * and cached locally to avoid redundant upstream calls. Supports UK BACS
   * (GBP), SEPA IBAN (EUR) and US ACH (USD) recipients.
   */
  async getOrCreateRecipient(payee: PlaidRecipient, currency?: string): Promise<{ recipientId: string }> {
    if (!payee?.name) throw new BadRequestException('Recipient name is required for Open Banking payment initiation');

    const cur   = this.resolveCurrency(currency);
    const numbers = this.recipientNumbers(payee, cur);

    const cacheKey = `plaid:recipient:${cur}:${Buffer.from(JSON.stringify({ name: payee.name, numbers })).toString('base64')}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return { recipientId: cached };

    let res;
    try {
      res = await axios.post(`${this.plaidBaseUrl()}/payment_initiation/recipient/create`, {
        ...this.plaidCreds(),
        name: payee.name,
        ...numbers,
      });
    } catch (err: any) {
      const code    = err?.response?.data?.error_code;
      const message = err?.response?.data?.error_message ?? err?.message;
      if (cur === 'USD' && (code === 'UNKNOWN_FIELDS' || code === 'INVALID_FIELD')) {
        throw new BadRequestException(
          `US ACH Payment Initiation is not yet offered by Plaid (recipient/create rejected: ${message}). ` +
          'For USD, keep using Plaid Auth + Identity for verification and settle rent through a supporting rail (e.g. Wise / Stripe / card).',
        );
      }
      throw new BadRequestException(`Plaid recipient/create failed for ${cur}: ${message}`);
    }

    const recipientId: string = res.data?.recipient_id;
    if (!recipientId) throw new Error('Plaid recipient/create returned no recipient_id');

    await this.redis.setex(cacheKey, 30 * 86400, recipientId);
    return { recipientId };
  }

  /**
   * Real Plaid Payment Initiation (UK BACS / EU SEPA / US ACH).
   * Creates a payment and returns a Link URL with the one-time payment_token —
   * the payer (tenant) authorises the payment at their bank via Link.
   * NextRoof never touches the funds: money moves payee-account-to-payer-account.
   */
  async initiatePayment(data: PaymentInitiationRequest): Promise<PaymentInitiationResult> {
    if (!data.amount || data.amount <= 0) throw new BadRequestException('Amount must be greater than zero');
    if (!data.payee) {
      throw new BadRequestException(
        'Open Banking payment initiation requires payee bank details ' +
        '(GBP: bacs account+sort_code, EUR: iban, USD: ach routing+account). ' +
        'Verify the recipient account with Plaid Auth first.',
      );
    }

    const currency = this.resolveCurrency(data.currency);
    const { recipientId } = await this.getOrCreateRecipient(data.payee, currency);
    const reference = (data.reference ?? `NR-OB-${Date.now()}`).replace(/[^a-zA-Z0-9]/g, '').slice(0, 18);

    const body: any = {
      ...this.plaidCreds(),
      recipient_id: recipientId,
      reference,
      amount: {
        value: Math.round(Number(data.amount) * 100) / 100,
        currency,
      },
    };
    if (data.payerBacs?.account && data.payerBacs?.sort_code) {
      body.options = { bacs: data.payerBacs };
    }

    let res;
    try {
      res = await axios.post(`${this.plaidBaseUrl()}/payment_initiation/payment/create`, body);
    } catch (err: any) {
      const message = err?.response?.data?.error_message ?? err?.message;
      throw new BadRequestException(`Plaid payment/create failed for ${currency}: ${message}`);
    }

    const paymentId: string = res.data?.payment_id;
    const paymentToken: string | null = res.data?.payment_token ?? null;
    if (!paymentId) {
      throw new Error('Plaid payment/create returned no payment_id');
    }

    this.logger.log(`Plaid payment created: paymentId=${paymentId} reference=${reference} amount=${data.amount}${currency}`);

    return {
      reference,
      paymentId,
      paymentToken,
      checkoutUrl: paymentToken ? `${LINK_HOST}?token=${paymentToken}` : null,
      status: 'PAYMENT_STATUS_INPUT_NEEDED',
      recipientId,
    };
  }

  /** Polls live payment status from Plaid. */
  async getPaymentStatus(paymentId: string): Promise<{
    paymentId: string;
    status: string;
    reference: string;
    amount: { value: string; currency: string } | null;
    recipientId: string | null;
    created: string | null;
    externalAccountId: string | null;
  }> {
    let res;
    try {
      res = await axios.post(`${this.plaidBaseUrl()}/payment_initiation/payment/get`, {
        ...this.plaidCreds(),
        payment_id: paymentId,
      });
    } catch (err: any) {
      const message = err?.response?.data?.error_message ?? err?.message;
      throw new BadRequestException(`Plaid payment/get failed for ${paymentId}: ${message}`);
    }
    const p = res.data ?? {};
    return {
      paymentId: p.payment_id,
      status: p.status ?? 'PAYMENT_STATUS_UNKNOWN',
      reference: p.reference ?? '',
      amount: p.amount ?? null,
      recipientId: p.recipient_id ?? null,
      created: p.created ?? null,
      externalAccountId: p.external_account_id ?? null,
    };
  }

  /** Sandbox-only helper to advance a payment through its lifecycle. */
  async simulatePayment(paymentId: string, nextStatus: 'PAYMENT_STATUS_PROCESSING' | 'PAYMENT_STATUS_EXECUTED' | 'PAYMENT_STATUS_SETTLED' | 'PAYMENT_STATUS_FAILED'): Promise<{ ok: boolean; status: string; note?: string }> {
    if ((this.config.get('PLAID_ENV', 'sandbox')) === 'production') {
      throw new BadRequestException('Payment simulation is sandbox-only');
    }
    try {
      await axios.post(`${this.plaidBaseUrl()}/sandbox/payment/simulate`, {
        ...this.plaidCreds(),
        payment_id: paymentId,
        new_status: nextStatus,
      });
      return { ok: true, status: nextStatus };
    } catch (err: any) {
      const message = err?.response?.data?.error_message ?? err?.message;
      this.logger.warn(`sandbox/payment/simulate failed (${message}) — payment may already be in a terminal state`);
      return { ok: false, status: nextStatus, note: message };
    }
  }

  isTerminalStatus(status: string): boolean {
    return PAYMENT_STATUS_TERMINAL.has(status);
  }

  async getConsentUrl(provider: string, userId: string, redirectUri: string, countryCodes?: string[]): Promise<string> {
    switch (provider) {
      case 'truelayer': return this.getTruelayerConsentUrl(userId, redirectUri);
      case 'plaid':     return this.getPlaidConsentUrl(userId, redirectUri, countryCodes);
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
    return `https://auth.truelayer.com/?${params}`;
  }

  private async getPlaidConsentUrl(userId: string, redirectUri: string, countryCodes?: string[]): Promise<string> {
    const clientId = this.config.get('PLAID_CLIENT_ID', '');
    const secret   = this.config.get('PLAID_SECRET', '');
    const res = await axios.post(`${this.plaidBaseUrl()}/link/token/create`, {
      client_id: clientId, secret, client_name: 'NextRoof',
      user: { client_user_id: userId }, products: ['transactions', 'auth', 'identity'],
      country_codes: countryCodes?.length ? countryCodes : ['GB'],
      redirect_uri: redirectUri, language: 'en',
    });
    return `${LINK_HOST}?token=${res.data.link_token}`;
  }

  private async getMonoConsentUrl(userId: string, redirectUri: string): Promise<string> {
    const publicKey = this.config.get('MONO_PUBLIC_KEY', '');
    return `https://connect.mono.co/?key=${publicKey}&scope=accounts,transactions&redirect_url=${encodeURIComponent(redirectUri)}&reference=${userId}`;
  }

  async exchangeCode(provider: string, code: string): Promise<{ accessToken: string; accountId: string }> {
    switch (provider) {
      case 'truelayer': {
        const res = await axios.post('https://auth.truelayer.com/connect/token', {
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
    const baseUrl = this.plaidBaseUrl();
    const res = await axios.post(`${baseUrl}/item/public_token/exchange`, {
      ...this.plaidCreds(), public_token: publicToken,
    });
    const accsRes = await axios.post(`${baseUrl}/accounts/get`, {
      ...this.plaidCreds(), access_token: res.data.access_token,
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

  async getTransactions(provider: string, accessToken: string, from: Date, to: Date): Promise<any[]> {
    switch (provider) {
      case 'truelayer': {
        const res = await axios.get('https://api.truelayer.com/data/v1/accounts', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const accountId = res.data.results[0]?.account_id;
        if (!accountId) return [];
        const txRes = await axios.get(
          `https://api.truelayer.com/data/v1/accounts/${accountId}/transactions?from=${from.toISOString()}&to=${to.toISOString()}`,
          { headers: { Authorization: `Bearer ${accessToken}` } },
        );
        return txRes.data.results ?? [];
      }
      default: return [];
    }
  }
}