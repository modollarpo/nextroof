import {
  Injectable, Logger, NotFoundException,
  BadRequestException, InternalServerErrorException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import axios from 'axios';
import { User } from '../common/entities/entities';
import { AccountVerification } from './account-verification.entity';
import { ObUsageService } from '../ob-usage/ob-usage.service';
import { meteredRates, REGIONAL_PLANS } from '../billing/billing.service';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { trueLayerAuthBase, trueLayerApiBase, trueLayerRedirectUri } from '../common/utils/truelayer.util';

export interface TransactionRecord {
  id:          string;
  amount:      number;
  currency:    string;
  description: string;
  category?:   string;
  date:        string;
  type:        'credit' | 'debit';
}

export interface IncomeCategory {
  source:   string;
  monthly:  number;
  currency: string;
  verified: boolean;
}

@Injectable()
export class OpenBankingService {
  private readonly logger = new Logger(OpenBankingService.name);

  private get apiBase(): string {
    return this.config.get('API_URL', 'https://api.nextroof.co.uk').replace(/\/+$/, '');
  }

  constructor(
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(AccountVerification) private verifications: Repository<AccountVerification>,
    @InjectRedis()          private redis:  Redis,
    private config:         ConfigService,
    private kafka:          KafkaProducerService,
    private usage:          ObUsageService,
  ) {}

  // ── 1. Get consent / OAuth URL ────────────────────────────
  async initiateConnection(userId: string, provider: string, regionCode?: string): Promise<{ authUrl: string }> {
    const redirectUri = `${this.config.get('APP_URL', 'https://app.nextroof.co.uk')}/dashboard/open-banking/callback`;
    const state       = randomBytes(24).toString('hex');

    await this.redis.setex(
      `ob:state:${state}`,
      600,
      JSON.stringify({ userId, provider, regionCode: regionCode ?? null }),
    );

    let authUrl: string;

    switch (provider) {
      case 'truelayer': {
        const clientId = this.config.getOrThrow('TRUELAYER_CLIENT_ID');
        const params   = new URLSearchParams({
          response_type: 'code',
          client_id:     clientId,
          scope:         'info accounts balance transactions',
          redirect_uri:  trueLayerRedirectUri(this.config),
          providers:     'uk-ob-all uk-oauth-all',
          state,
        });
        authUrl = `${trueLayerAuthBase(this.config)}/?${params}`;
        break;
      }

      case 'plaid': {
        const clientId = this.config.getOrThrow('PLAID_CLIENT_ID');
        const secret   = this.config.getOrThrow('PLAID_SECRET');
        const baseUrl  = this.config.get('PLAID_ENV', 'sandbox') === 'production'
          ? 'https://production.plaid.com' : 'https://sandbox.plaid.com';

        const res = await axios.post(`${baseUrl}/link/token/create`, {
          client_id: clientId, secret, client_name: 'NextRoof',
          user: { client_user_id: userId },
          products: ['transactions', 'income_verification', 'auth', 'identity'],
          country_codes: this.plaidCountryCodes(regionCode),
          redirect_uri: `${this.apiBase}/api/v1/open-banking/callback`,
          language: 'en',
        });
        authUrl = `https://cdn.plaid.com/link/v2/stable/link.html?token=${res.data.link_token}&state=${state}`;
        break;
      }

      case 'mono': {
        const publicKey = this.config.getOrThrow('MONO_PUBLIC_KEY');
        authUrl = `https://connect.mono.co/?key=${publicKey}&scope=accounts,transactions`
                + `&redirect_url=${encodeURIComponent(`${this.apiBase}/api/v1/open-banking/callback`)}`
                + `&reference=${userId}&state=${state}`;
        break;
      }

      case 'stitch': {
        const clientId = this.config.getOrThrow('STITCH_CLIENT_ID');
        const params   = new URLSearchParams({
          client_id:     clientId,
          redirect_uri:  `${this.apiBase}/api/v1/open-banking/callback`,
          scope:         'openid accounts transactions balances',
          response_type: 'code',
          state,
        });
        authUrl = `https://secure.stitch.money/connect/authorize?${params}`;
        break;
      }

      default:
        throw new BadRequestException(`Unsupported provider: ${provider}. Supported: truelayer, plaid, mono, stitch`);
    }

    return { authUrl };
  }

  // ── 2. Handle OAuth callback → store tokens → analyse ────
  async isArrearsFlowState(state: string): Promise<boolean> {
    const raw = await this.redis.get(`ob:state:${state}`);
    if (!raw) return false;
    const data = JSON.parse(raw);
    return data?.flow === 'arrears';
  }

  async handleCallback(code: string, state: string): Promise<void> {
    const stateRaw = await this.redis.get(`ob:state:${state}`);
    if (!stateRaw) throw new BadRequestException('Invalid or expired OAuth state');
    const { userId, provider, regionCode } = JSON.parse(stateRaw);
    await this.redis.del(`ob:state:${state}`);

    const { accessToken, accountId } = await this.exchangeCode(provider, code);

    // Store connection
    await this.redis.setex(
      `ob:connection:${userId}`,
      7 * 86400,  // 7 days
      JSON.stringify({ provider, accessToken, accountId, regionCode: regionCode ?? null, connectedAt: new Date().toISOString() }),
    );

    // Generate the passport in-process (no stream consumer is wired for this topic).
    try {
      await this.analyseAndGeneratePassport(userId);
    } catch (err) {
      this.logger.error(`Open Banking analysis failed for user=${userId}:`, err);
    }
    this.logger.log(`Open Banking connected: user=${userId} provider=${provider}`);
  }

  // ── 3. Analyse transactions → generate passport ──────────
  async analyseAndGeneratePassport(userId: string): Promise<void> {
    const connRaw = await this.redis.get(`ob:connection:${userId}`);
    if (!connRaw) return;
    const { provider, accessToken, accountId } = JSON.parse(connRaw);

    const now  = new Date();
    const from = new Date(now.getFullYear(), now.getMonth() - 6, 1);

    let transactions: TransactionRecord[] = [];

    try {
      transactions = await this.fetchTransactions(provider, accessToken, accountId, from, now);
    } catch (err) {
      this.logger.warn(`Transaction fetch failed for user=${userId}: ${err}`);
      await this.savePassport(userId, this.buildFailedPassport(userId));
      return;
    }

    const passport = this.computePassport(userId, transactions, provider, accountId);
    await this.savePassport(userId, passport);
    if (passport.status === 'complete') {
      const rates = meteredRates(passport.currency ?? 'GBP', 'incomeVerification');
      await this.usage.log({
        userId,
        provider,
        product: 'income',
        reference: passport.passportCode,
        currency: passport.currency ?? 'GBP',
        costApplied: rates.cost,
        priceApplied: rates.price,
        metadata: { passportId: passport.id, monthsAnalysed: passport.monthsAnalysed },
      });
    }
    await this.kafka.emit('open-banking.passport.ready', { userId, passportCode: passport.passportCode });
  }

  // ── 4. Retrieve stored passport ──────────────────────────
  async getPassport(userId: string) {
    const raw = await this.redis.get(`ob:passport:${userId}`);
    if (!raw) return null;
    const passport = JSON.parse(raw);
    if (passport.status === 'analysing') return passport;
    return passport;
  }

  // ── 5. Refresh (re-fetch + re-analyse) ───────────────────
  async refreshPassport(userId: string): Promise<void> {
    const connRaw = await this.redis.get(`ob:connection:${userId}`);
    if (!connRaw) throw new NotFoundException('No bank connection found. Please reconnect.');
    await this.savePassport(userId, { ...JSON.parse(await this.redis.get(`ob:passport:${userId}`) ?? '{}'), status: 'analysing' });
    await this.analyseAndGeneratePassport(userId);
  }

  // ── 6. Share passport with agent/landlord ────────────────
  async sharePassport(userId: string, recipientEmail: string): Promise<{ shareToken: string }> {
    const passport = await this.getPassport(userId);
    if (!passport || passport.status !== 'complete') {
      throw new BadRequestException('Passport not ready. Complete the bank connection first.');
    }

    const shareToken = randomBytes(16).toString('hex');
    const shareData  = {
      passportCode:       passport.passportCode,
      monthlyIncome:      passport.netMonthlyIncome,
      affordableRent:     passport.affordableRent,
      creditUtilisation:  passport.creditUtilisation,
      currency:           passport.currency,
      generatedAt:        passport.generatedAt,
      expiresAt:          passport.expiresAt,
      sharedWith:         recipientEmail,
      sharedAt:           new Date().toISOString(),
    };

    await this.redis.setex(`ob:share:${shareToken}`, 7 * 86400, JSON.stringify(shareData));
    await this.kafka.emit('open-banking.passport.shared', { userId, recipientEmail, shareToken });

    return { shareToken };
  }

  // ── 7. Verify a shared passport (public) ─────────────────
  async verifySharedPassport(shareToken: string) {
    const raw = await this.redis.get(`ob:share:${shareToken}`);
    if (!raw) throw new NotFoundException('Share link not found or has expired');
    return JSON.parse(raw);
  }

  // ── 8. Plaid Auth + Identity — verify a connected account ─
  async verifyAccount(userId: string): Promise<any> {
    const connRaw = await this.redis.get(`ob:connection:${userId}`);
    if (!connRaw) throw new NotFoundException('No bank connection found. Please connect your bank first.');
    const { provider, accessToken } = JSON.parse(connRaw);

    if (provider !== 'plaid') {
      throw new BadRequestException('Live account verification is currently only supported for Plaid connections');
    }

    const baseUrl = this.plaidBaseUrl();
    const creds   = {
      client_id:    this.config.getOrThrow('PLAID_CLIENT_ID'),
      secret:       this.config.getOrThrow('PLAID_SECRET'),
      access_token: accessToken,
    };

    const [authRes, identityRes] = await Promise.all([
      axios.post(`${baseUrl}/auth/get`, creds),
      axios.post(`${baseUrl}/identity/get`, creds),
    ]);

    const bacs    = authRes.data?.numbers?.bacs?.[0];
    const intl    = authRes.data?.numbers?.international?.[0];
    const ach     = authRes.data?.numbers?.ach?.[0];
    const acct    = authRes.data?.accounts?.[0];
    const owners  = identityRes.data?.accounts?.[0]?.owners ?? [];
    const name    = owners[0]?.names?.[0] ?? acct?.name ?? 'Unverified';
    const emails  = (owners[0]?.emails ?? []).map((e: any) => e.data).filter(Boolean);
    const currency = acct?.balances?.iso_currency_code ?? (bacs ? 'GBP' : ach ? 'USD' : 'GBP');
    const numbers  = {
      bacs: bacs ? { account: bacs.account, sort_code: bacs.sort_code } : null,
      iban: intl?.iban ?? null,
      ach:  ach  ? { account: ach.account, routing: ach.routing } : null,
    };

    const result = {
      verified: true,
      provider: 'plaid',
      accountHolderName: name,
      sortCode: numbers.bacs?.sort_code ?? (ach ? ach.routing : null),
      accountNumber: numbers.bacs?.account ?? ach?.account ?? null,
      iban: numbers.iban,
      accountType: ach ? 'ach' : (intl ? 'sepa' : 'bacs'),
      numbers,
      mask: acct?.mask ?? null,
      emails,
      institutionId: acct?.institution_id ?? null,
      currency,
      verifiedAt: new Date().toISOString(),
    };

    await this.verifications.save({
      userId,
      provider: 'plaid',
      accountHolderName: name,
      sortCode: result.sortCode,
      accountNumber: result.accountNumber,
      iban: result.iban,
      mask: result.mask,
      emails,
      verified: true,
      raw: { numbers, auth: authRes.data, identity: identityRes.data },
    } as any);

    const rates = meteredRates(currency, 'authIdentity');
    await this.usage.log({
      userId,
      provider: 'plaid',
      product: 'auth_identity',
      reference: acct?.account_id ?? undefined,
      currency,
      costApplied: rates.cost,
      priceApplied: rates.price,
    });

    await this.kafka.emit('open-banking.account.verified', { userId, provider: 'plaid', mask: result.mask });
    return result;
  }

  // ── 9. Retrieve stored account verification ───────────────
  async getVerifiedAccount(userId: string) {
    const rows = await this.verifications.find({
      where: { userId },
      order: { verifiedAt: 'DESC' },
      take: 1,
    });
    return rows[0] ?? null;
  }

  private plaidBaseUrl(): string {
    return this.config.get('PLAID_ENV', 'sandbox') === 'production'
      ? 'https://production.plaid.com' : 'https://sandbox.plaid.com';
  }

  /** Country codes presented to Plaid Link, derived from the agency region/currency. */
  private plaidCountryCodes(regionCode?: string): string[] {
    const region = (regionCode ?? '').toUpperCase();
    const currency = (REGIONAL_PLANS as any)[region]?.currency ?? 'GBP';
    switch (currency) {
      case 'USD': return ['US'];
      case 'EUR':
        return ['DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'PT', 'IE', 'FI', 'AT'];
      default:    return ['GB'];
    }
  }

  // ── Private: exchange code per provider ──────────────────
  private async exchangeCode(provider: string, code: string): Promise<{ accessToken: string; accountId: string }> {
    switch (provider) {
      case 'truelayer': {
        const res = await axios.post(`${trueLayerAuthBase(this.config)}/connect/token`, {
          grant_type:    'authorization_code',
          client_id:     this.config.getOrThrow('TRUELAYER_CLIENT_ID'),
          client_secret: this.config.getOrThrow('TRUELAYER_CLIENT_SECRET'),
          code,
          redirect_uri:  trueLayerRedirectUri(this.config),
        });
        return { accessToken: res.data.access_token, accountId: '' };
      }

      case 'plaid': {
        const baseUrl = this.config.get('PLAID_ENV', 'sandbox') === 'production'
          ? 'https://production.plaid.com' : 'https://sandbox.plaid.com';
        const res = await axios.post(`${baseUrl}/item/public_token/exchange`, {
          client_id: this.config.getOrThrow('PLAID_CLIENT_ID'),
          secret:    this.config.getOrThrow('PLAID_SECRET'),
          public_token: code,
        });
        const accs = await axios.post(`${baseUrl}/accounts/get`, {
          client_id:    this.config.getOrThrow('PLAID_CLIENT_ID'),
          secret:       this.config.getOrThrow('PLAID_SECRET'),
          access_token: res.data.access_token,
        });
        return { accessToken: res.data.access_token, accountId: accs.data.accounts?.[0]?.account_id ?? '' };
      }

      case 'mono': {
        const res = await axios.post('https://api.withmono.com/account/auth', { code }, {
          headers: { 'mono-sec-key': this.config.getOrThrow('MONO_SECRET_KEY') },
        });
        return { accessToken: res.data.token, accountId: res.data.id ?? '' };
      }

      case 'stitch': {
        const params = new URLSearchParams({
          grant_type:    'authorization_code',
          code,
          redirect_uri:  `${this.apiBase}/api/v1/open-banking/callback`,
          client_id:     this.config.getOrThrow('STITCH_CLIENT_ID'),
          client_secret: this.config.getOrThrow('STITCH_CLIENT_SECRET'),
        });
        const res = await axios.post('https://secure.stitch.money/connect/token', params.toString(), {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });
        return { accessToken: res.data.access_token, accountId: '' };
      }

      default:
        throw new BadRequestException(`Cannot exchange code for provider: ${provider}`);
    }
  }

  // ── Private: fetch transactions per provider ──────────────
  private async fetchTransactions(
    provider: string, accessToken: string, accountId: string, from: Date, to: Date,
  ): Promise<TransactionRecord[]> {
    switch (provider) {
      case 'truelayer': {
        // Get all accounts first
        const tlApi = trueLayerApiBase(this.config);
        const accsRes = await axios.get(`${tlApi}/data/v1/accounts`, {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const accounts: any[] = accsRes.data.results ?? [];
        const all: TransactionRecord[] = [];

        for (const acc of accounts.slice(0, 3)) {
          const txRes = await axios.get(
            `${tlApi}/data/v1/accounts/${acc.account_id}/transactions`
            + `?from=${from.toISOString().slice(0, 10)}&to=${to.toISOString().slice(0, 10)}`,
            { headers: { Authorization: `Bearer ${accessToken}` } },
          );
          const mapped: TransactionRecord[] = (txRes.data.results ?? []).map((t: any) => ({
            id:          t.transaction_id,
            amount:      Math.abs(t.amount),
            currency:    t.currency ?? 'GBP',
            description: t.description ?? '',
            category:    t.transaction_category,
            date:        t.timestamp,
            type:        t.amount > 0 ? 'credit' : 'debit',
          }));
          all.push(...mapped);
        }
        return all;
      }

      case 'plaid': {
        const baseUrl = this.config.get('PLAID_ENV', 'sandbox') === 'production'
          ? 'https://production.plaid.com' : 'https://sandbox.plaid.com';
        const res = await axios.post(`${baseUrl}/transactions/get`, {
          client_id:    this.config.get('PLAID_CLIENT_ID'),
          secret:       this.config.get('PLAID_SECRET'),
          access_token: accessToken,
          start_date:   from.toISOString().slice(0, 10),
          end_date:     to.toISOString().slice(0, 10),
          count:        500,
        });
        return (res.data.transactions ?? []).map((t: any) => ({
          id:          t.transaction_id,
          amount:      Math.abs(t.amount),
          currency:    t.iso_currency_code ?? 'GBP',
          description: t.name ?? '',
          category:    t.category?.[0],
          date:        t.date,
          type:        t.amount < 0 ? 'credit' : 'debit',
        }));
      }

      case 'mono': {
        const res = await axios.get(`https://api.withmono.com/accounts/${accountId}/transactions`, {
          headers: { 'mono-sec-key': this.config.get('MONO_SECRET_KEY') },
          params: { start: from.toISOString().slice(0, 10), end: to.toISOString().slice(0, 10), paginate: false },
        });
        return (res.data.data ?? []).map((t: any) => ({
          id:          t._id,
          amount:      Math.abs(t.amount) / 100,
          currency:    'NGN',
          description: t.narration ?? '',
          date:        t.date,
          type:        t.type === 'credit' ? 'credit' : 'debit',
        }));
      }

      default:
        return [];
    }
  }

  // ── Private: compute affordability metrics ────────────────
  private computePassport(
    userId: string,
    transactions: TransactionRecord[],
    provider: string,
    accountId: string,
  ) {
    const credits = transactions.filter(t => t.type === 'credit');
    const debits  = transactions.filter(t => t.type === 'debit');
    const currency = transactions[0]?.currency ?? 'GBP';

    const monthsAnalysed = 6;

    // Total income
    const totalCredit = credits.reduce((s, t) => s + t.amount, 0);
    const monthlyIncome = totalCredit / monthsAnalysed;

    // Filter salary-like credits (regular, large)
    const salaryCredits = credits.filter(t =>
      t.amount > 500 && (
        t.description.match(/salary|payroll|wages|employer|BACS|payment/i) ||
        t.category?.match(/payroll|income/i)
      ),
    );
    const salaryCreditTotal = salaryCredits.reduce((s, t) => s + t.amount, 0);
    const monthlySalary = salaryCreditTotal / monthsAnalysed;

    // Rental income
    const rentalCredits = credits.filter(t =>
      t.description.match(/rent|tenancy|letting/i),
    );
    const monthlyRental = rentalCredits.reduce((s, t) => s + t.amount, 0) / monthsAnalysed;

    // Other income
    const monthlyOther = Math.max(0, monthlyIncome - monthlySalary - monthlyRental);

    // Outgoings
    const totalDebit    = debits.reduce((s, t) => s + t.amount, 0);
    const monthlyOutgoings = totalDebit / monthsAnalysed;

    // Estimated net (after tax — rough 20% for employment income)
    const netMonthlyIncome = monthlyIncome * 0.80;
    const disposable       = Math.max(0, netMonthlyIncome - monthlyOutgoings);

    // Affordability: 35% of net income for rent, 4x income for mortgage
    const affordableRent     = Math.round(netMonthlyIncome * 0.35);
    const affordableMortgage = Math.round(netMonthlyIncome * 12 * 4);

    // Credit utilisation: % of month's income going to credit repayments
    const creditRepayments = debits
      .filter(t => t.description.match(/loan|credit card|repay|finance|overdraft/i))
      .reduce((s, t) => s + t.amount, 0) / monthsAnalysed;
    const creditUtilisation = netMonthlyIncome > 0
      ? Math.min(100, Math.round((creditRepayments / netMonthlyIncome) * 100)) : 0;

    // Income breakdown
    const incomeCategories: IncomeCategory[] = [
      ...(monthlySalary > 0 ? [{ source: 'employment_salary', monthly: Math.round(monthlySalary), currency, verified: true }] : []),
      ...(monthlyRental > 0 ? [{ source: 'rental_income',     monthly: Math.round(monthlyRental), currency, verified: true }] : []),
      ...(monthlyOther  > 0 ? [{ source: 'other_income',      monthly: Math.round(monthlyOther),  currency, verified: false }] : []),
    ];

    // Passport code: deterministic hash for this user + generation date
    const passportCode = createHash('sha256')
      .update(`${userId}:${new Date().toISOString().slice(0, 10)}:nextroof`)
      .digest('hex')
      .slice(0, 12)
      .toUpperCase();

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 90);

    return {
      id:              `obp-${randomBytes(8).toString('hex')}`,
      userId,
      status:          'complete' as const,
      generatedAt:     new Date().toISOString(),
      expiresAt:       expiresAt.toISOString(),
      bankName:        this.providerDisplayName(provider),
      accountLast4:    accountId ? accountId.slice(-4) : '••••',
      monthsAnalysed,
      monthlyIncome:   Math.round(monthlyIncome),
      netMonthlyIncome: Math.round(netMonthlyIncome),
      monthlyOutgoings: Math.round(monthlyOutgoings),
      disposable:       Math.round(disposable),
      affordableRent,
      affordableMortgage,
      creditUtilisation,
      incomeCategories,
      passportCode,
      currency,
    };
  }

  private buildFailedPassport(userId: string) {
    return {
      userId,
      status: 'error' as const,
      generatedAt: new Date().toISOString(),
      error: 'Unable to fetch transaction data. Please try reconnecting your bank.',
    };
  }

  private async savePassport(userId: string, passport: any): Promise<void> {
    const ttl = 90 * 86400; // 90 days
    await this.redis.setex(`ob:passport:${userId}`, ttl, JSON.stringify(passport));
  }

  private providerDisplayName(provider: string): string {
    const names: Record<string, string> = {
      truelayer: 'TrueLayer (UK)',
      plaid:     'Plaid',
      mono:      'Mono (Nigeria)',
      stitch:    'Stitch (South Africa)',
    };
    return names[provider] ?? provider;
  }
}
