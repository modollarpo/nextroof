// ============================================================
// WiseProvider — cross-border / multi-currency payout rail
// Used for the USD + diaspora corridors where Plaid Payment
// Initiation is not available (e.g. US ACH). NextRoof never
// holds client money: outbound transfers are funded from the
// agency/landlord wallet on NextRoof's separate fee rail.
// ============================================================
import { Injectable, Logger, BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import axios from 'axios';

const WISE_LIVE = 'https://api.transferwise.com';
const WISE_SANDBOX = 'https://api.sandbox.transferwise.tech';

const SUPPORTED_CURRENCIES = new Set(['GBP', 'USD', 'EUR', 'AUD', 'CAD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'HUF', 'CZK', 'RON', 'BGN', 'SGD', 'HKD', 'JPY', 'NZD', 'ZAR', 'AED', 'NGN', 'KES', 'GHS']);

export interface WiseQuoteRequest {
  sourceCurrency: string;
  targetCurrency: string;
  amount: number;
  /** SOURCE = amount is what the payer sends; TARGET = amount the recipient receives. */
  payOut?: 'SOURCE' | 'TARGET';
  targetAccountId?: number;
  /** payIn method: BALANCE uses existing Wise balance; BANK_TRANSFER sends funds from external bank account. */
  payIn?: 'BALANCE' | 'BANK_TRANSFER';
}

function isPlaceholderKey(v: string | undefined): boolean {
  if (!v) return true;
  const t = v.trim();
  if (t.length < 12) return true;
  return /^(dummy|your[-_]?wise|changeme|placeholder|xxx)/i.test(t);
}

@Injectable()
export class WiseProvider {
  private readonly logger = new Logger(WiseProvider.name);

  constructor(private config: ConfigService) {}

  private baseUrl(): string {
    const env = (this.config.get<string>('WISE_ENV', 'sandbox') || 'sandbox').toLowerCase();
    return env === 'live' || env === 'production' ? WISE_LIVE : WISE_SANDBOX;
  }

  private token(): string {
    const key = this.config.get<string>('WISE_API_KEY');
    if (isPlaceholderKey(key)) {
      throw new BadRequestException(
        'Wise is not configured yet — set WISE_API_KEY (and optionally WISE_PROFILE_ID) in .env.deploy, sync to Key Vault, and redeploy payments-service.',
      );
    }
    return key!.trim();
  }

  private async request<T = any>(path: string, opts: { method?: string; body?: any; params?: Record<string, any> } = {}): Promise<T> {
    let res;
    try {
      res = await axios.request<T>({
        url: `${this.baseUrl()}${path.startsWith('/v3') ? path : `/v1${path}`}`,
        method: opts.method ?? 'GET',
        params: opts.params,
        headers: { Authorization: `Bearer ${this.token()}`, 'Content-Type': 'application/json' },
        ...(opts.body ? { data: opts.body } : {}),
      });
    } catch (err: any) {
      const status = err?.response?.status;
      const wiseErrors = err?.response?.data?.errors;
      const msg = Array.isArray(wiseErrors) && wiseErrors.length
        ? wiseErrors.map((e: any) => e.message ?? e.code).join('; ')
        : err?.response?.data?.error ?? err?.message;
      if (status === 401 || status === 403) {
        throw new ServiceUnavailableException(`Wise authentication failed (HTTP ${status}) — check WISE_API_KEY`);
      }
      throw new BadRequestException(`Wise API error (HTTP ${status ?? 'network'}): ${msg}`);
    }
    return res.data;
  }

  private assertCurrency(currency: string): string {
    const c = (currency || '').toUpperCase();
    if (!SUPPORTED_CURRENCIES.has(c)) {
      throw new BadRequestException(`Unsupported Wise currency: ${currency}`);
    }
    return c;
  }

  /** Resolves the Wise business/personal profile used as transfer originator. */
  async getProfile(): Promise<{ id: number; type: string; name: string }> {
    const configured = this.config.get<string>('WISE_PROFILE_ID');
    if (configured && /^\d+$/.test(configured.trim())) {
      return { id: Number(configured.trim()), type: 'configured', name: 'WISE_PROFILE_ID' };
    }
    const profiles = await this.request<any[]>('/profiles');
    const list = Array.isArray(profiles) ? profiles : [];
    const business = list.find((p) => p.type === 'business');
    const chosen = business ?? list[0];
    if (!chosen?.id) throw new BadRequestException('No Wise profile found — create a Wise profile or set WISE_PROFILE_ID');
    return { id: Number(chosen.id), type: chosen.type ?? 'personal', name: chosen.fullName ?? chosen.details?.name ?? 'Wise profile' };
  }

  /** Multi-currency balances held on the Wise profile. */
  async getBalances(): Promise<Array<{ currency: string; amount: number }>> {
    const profile = await this.getProfile();
    const rows = await this.request<any[]>(`/borderless-accounts?profileId=${profile.id}`);
    const account = Array.isArray(rows) ? rows[0] : null;
    const balances = account?.balances ?? [];
    return balances.map((b: any) => ({ currency: b.currency, amount: Number(b.amount?.value ?? b.amount ?? 0) }));
  }

  /** Creates a live FX quote (rate locked) for a source→target corridor (Wise v3 flat schema). */
  async createQuote(req: WiseQuoteRequest): Promise<{
    id: string; sourceCurrency: string; targetCurrency: string;
    sourceAmount: number; targetAmount: number; rate: number; fee: number;
  }> {
    const sourceCurrency = this.assertCurrency(req.sourceCurrency);
    const targetCurrency = this.assertCurrency(req.targetCurrency);
    if (!(req.amount > 0)) throw new BadRequestException('Wise quote amount must be greater than zero');
    if (sourceCurrency === targetCurrency) throw new BadRequestException('Wise quote requires two different currencies');

    const profile = await this.getProfile();
    const amountIsTarget = (req.payOut ?? 'SOURCE').toUpperCase() === 'TARGET';

    const body: any = {
      sourceCurrency,
      targetCurrency,
      payOut: 'BANK_TRANSFER',
      preferredPayIn: req.payIn ?? 'BALANCE',
      type: 'REGULAR',
    };
    if (req.targetAccountId) body.targetAccount = Number(req.targetAccountId);
    body[amountIsTarget ? 'targetAmount' : 'sourceAmount'] = req.amount;

    const q = await this.request<any>(`/v3/profiles/${profile.id}/quotes`, { method: 'POST', body });
    const opts: any[] = Array.isArray(q.paymentOptions) ? q.paymentOptions : [];
    const pick = opts.find((o: any) => o.payIn === body.preferredPayIn)
      ?? opts.find((o: any) => !o.disabled)
      ?? opts[0];
    const sourceAmount = Number(q.sourceAmount ?? pick?.sourceAmount ?? 0);
    const targetAmount = Number(q.targetAmount ?? pick?.targetAmount ?? 0);
    return {
      id: String(q.id),
      sourceCurrency: q.sourceCurrency ?? sourceCurrency,
      targetCurrency: q.targetCurrency ?? targetCurrency,
      sourceAmount: Number.isFinite(sourceAmount) ? sourceAmount : 0,
      targetAmount: Number.isFinite(targetAmount) ? targetAmount : 0,
      rate: Number(q.rate ?? 0),
      fee: Number(pick?.fee?.total ?? q.fee?.total?.value?.amount ?? q.fee ?? 0),
    };
  }

  /**
   * Creates (or reuses) a Wise recipient. Payload depends on currency corridor:
   *  - GBP  → type 'sort_code', accountNumber + sortCode
   *  - USD  → type 'aba', accountNumber + abartn (+ address)
   *  - EUR/other IBAN → type 'iban', iban
   *  - fallback → type 'swift_code', swiftCode + accountNumber
   */
  async createRecipient(data: {
    currency: string;
    accountHolderName: string;
    accountNumber?: string;
    sortCode?: string;
    iban?: string;
    routingNumber?: string;
    swiftCode?: string;
    country?: string;
    address?: { firstLine?: string; city?: string; postCode?: string; state?: string; country?: string };
  }): Promise<{ id: number; currency: string; type: string; accountHolderName: string }> {
    const currency = this.assertCurrency(data.currency);
    const profile = await this.getProfile();
    if (!data.accountHolderName?.trim()) throw new BadRequestException('accountHolderName is required');

    let type: string;
    const details: Record<string, any> = { legalType: 'PRIVATE' };
    if (data.iban) {
      type = 'iban';
      details.iban = data.iban;
      if (data.address) details.address = this.mapAddress(data.address);
    } else if (data.routingNumber || currency === 'USD') {
      type = 'aba';
      details.accountNumber = data.accountNumber;
      details.abartn = data.routingNumber;
      details.address = this.mapAddress(data.address ?? {});
    } else if (data.sortCode) {
      type = 'sort_code';
      details.accountNumber = data.accountNumber;
      details.sortCode = data.sortCode;
    } else if (data.swiftCode) {
      type = 'swift_code';
      details.accountNumber = data.accountNumber;
      details.swiftCode = data.swiftCode;
      if (data.address) details.address = this.mapAddress(data.address);
    } else {
      throw new BadRequestException('Recipient needs one of: iban, routingNumber (USD), sortCode (GBP), or swiftCode');
    }

    const body = {
      profile: profile.id,
      accountHolderName: data.accountHolderName.trim(),
      currency,
      type,
      details,
    };
    const r = await this.request<any>(`/accounts`, { method: 'POST', body });
    return { id: Number(r.id), currency, type, accountHolderName: r.accountHolderName ?? body.accountHolderName };
  }

  /** Creates a transfer from a locked quote to a recipient account (customerTransactionId must be a UUID). */
  async createTransfer(data: {
    targetAccountId: number;
    quoteId: string;
    reference: string;
    sourceCurrency?: string;
  }): Promise<{ id: number; status: string; reference: string; rate: number }> {
    const profile = await this.getProfile();
    const reference = (data.reference ?? `NR-${Date.now()}`).replace(/[^a-zA-Z0-9-]/g, '').slice(0, 20);
    const t = await this.request<any>('/transfers', {
      method: 'POST',
      body: {
        targetAccount: data.targetAccountId,
        quoteUuid: data.quoteId,
        customerTransactionId: randomUUID(),
        details: { reference, transferPurpose: 'verification', sourceOfFunds: 'verification' },
      },
    });
    this.logger.log(`Wise transfer created: id=${t.id} reference=${reference} profile=${profile.id}`);
    return {
      id: Number(t.id),
      status: t.status ?? 'incoming_payment_waiting',
      reference: t.customerTransactionId ?? reference,
      rate: Number(t.rate ?? 0),
    };
  }

  async getTransferStatus(transferId: number | string): Promise<{
    id: number; status: string; reference: string; sourceCurrency: string;
    targetCurrency: string; sourceValue: number; targetValue: number; created?: string;
  }> {
    const t = await this.request<any>(`/transfers/${transferId}`, { params: { profileId: (await this.getProfile()).id } });
    return {
      id: Number(t.id),
      status: t.status ?? 'unknown',
      reference: t.customerTransactionId ?? '',
      sourceCurrency: t.sourceCurrency ?? '',
      targetCurrency: t.targetCurrency ?? '',
      sourceValue: Number(t.sourceValue ?? 0),
      targetValue: Number(t.targetValue ?? 0),
      created: t.created,
    };
  }

  private mapAddress(a: { firstLine?: string; city?: string; postCode?: string; state?: string; country?: string }) {
    return {
      firstLine: a.firstLine ?? 'NextRoof',
      city: a.city ?? 'London',
      postCode: a.postCode ?? 'EC1A 1BB',
      state: a.state,
      country: (a.country ?? 'GB').toUpperCase(),
    };
  }

  /**
   * Returns the Wise bank details needed to fund a transfer via BANK_TRANSFER payIn.
   * These are embedded in the borderless account balances response.
   */
  async getWiseBankDetails(currency: string): Promise<{
    currency: string; type: string; name: string;
    iban?: string; sortCode?: string; accountNumber?: string;
    routingNumber?: string; swiftCode?: string; address?: any;
  }> {
    const c = this.assertCurrency(currency);
    const profile = await this.getProfile();
    const rows = await this.request<any[]>(`/borderless-accounts?profileId=${profile.id}`);
    const account = Array.isArray(rows) ? rows[0] : null;
    if (!account) throw new BadRequestException('No Wise borderless account found');

    const balance = (account.balances ?? []).find((b: any) => b.currency === c);
    const bd = balance?.bankDetails;
    if (!bd) throw new BadRequestException(`No bank details available for ${c} on this Wise account`);

    return {
      currency: c,
      type: bd.iban ? 'iban' : 'sort_code',
      name: bd.accountHolderName ?? '',
      iban: bd.iban,
      sortCode: bd.bankCode?.replace(/-/g, ''),
      accountNumber: bd.accountNumber,
      routingNumber: bd.bankCode,
      swiftCode: bd.swift,
      address: bd.bankAddress,
    };
  }
}
