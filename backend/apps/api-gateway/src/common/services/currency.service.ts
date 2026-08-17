import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import axios from 'axios';

// Currencies NextRoof operates in
export const SUPPORTED_CURRENCIES = ['GBP', 'USD', 'EUR', 'NGN', 'GHS', 'KES', 'ZAR', 'AED'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export interface ExchangeRates {
  base: string;
  timestamp: number;
  rates: Record<string, number>;
}

export interface ConvertResult {
  from: string;
  to: string;
  amount: number;
  converted: number;
  rate: number;
  timestamp: number;
}

@Injectable()
export class CurrencyService {
  private readonly logger = new Logger(CurrencyService.name);
  private readonly appId: string;
  private readonly baseUrl = 'https://openexchangerates.org/api';
  private readonly RATES_TTL = 3600; // 1 hour cache

  constructor(
    private readonly config: ConfigService,
    @InjectRedis() private readonly redis: Redis,
  ) {
    this.appId = this.config.get<string>('OPEN_EXCHANGE_RATES_APP_ID', '');
    if (!this.appId) {
      this.logger.warn('OPEN_EXCHANGE_RATES_APP_ID not set — currency conversion will use fallback rates');
    }
  }

  /**
   * Fetch latest exchange rates from OER (base: USD).
   * Results cached in Redis for 1 hour.
   */
  async getRates(): Promise<ExchangeRates> {
    const cacheKey = 'currency:rates:latest';
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      const { data } = await axios.get<ExchangeRates>(`${this.baseUrl}/latest.json`, {
        params: {
          app_id: this.appId,
          symbols: SUPPORTED_CURRENCIES.join(','),
          show_alternative: false,
        },
        timeout: 8000,
      });

      await this.redis.setex(cacheKey, this.RATES_TTL, JSON.stringify(data));
      this.logger.log(`Exchange rates refreshed (base: ${data.base}, ts: ${data.timestamp})`);
      return data;
    } catch (err: any) {
      this.logger.error(`OER rates fetch failed: ${err.message}. Using fallback rates.`);
      return this.getFallbackRates();
    }
  }

  /**
   * Convert an amount between two currencies.
   */
  async convert(amount: number, from: string, to: string): Promise<ConvertResult> {
    if (from === to) return { from, to, amount, converted: amount, rate: 1, timestamp: Date.now() };

    const rates = await this.getRates();
    const fromRate = rates.rates[from.toUpperCase()];
    const toRate   = rates.rates[to.toUpperCase()];

    if (!fromRate || !toRate) {
      throw new Error(`Unsupported currency pair: ${from} → ${to}`);
    }

    // OER rates are USD-based: convert via USD as the pivot
    const amountInUsd = amount / fromRate;
    const converted   = parseFloat((amountInUsd * toRate).toFixed(2));
    const rate        = parseFloat((toRate / fromRate).toFixed(6));

    return { from: from.toUpperCase(), to: to.toUpperCase(), amount, converted, rate, timestamp: rates.timestamp };
  }

  /**
   * Convert a price into all supported currencies at once.
   * Useful for the property listing multi-currency display.
   */
  async convertToAll(amount: number, from: string): Promise<Record<string, number>> {
    const cacheKey = `currency:convertAll:${from}:${amount}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    const rates = await this.getRates();
    const fromRate = rates.rates[from.toUpperCase()] ?? 1;
    const amountInUsd = amount / fromRate;

    const result: Record<string, number> = {};
    for (const currency of SUPPORTED_CURRENCIES) {
      const toRate = rates.rates[currency] ?? 1;
      result[currency] = parseFloat((amountInUsd * toRate).toFixed(2));
    }

    await this.redis.setex(cacheKey, 1800, JSON.stringify(result)); // 30-min cache
    return result;
  }

  /**
   * Get rates for a specific list of target currencies.
   */
  async getRatesFor(base: string, targets: string[]): Promise<Record<string, number>> {
    const rates = await this.getRates();
    const baseRate = rates.rates[base.toUpperCase()] ?? 1;
    const result: Record<string, number> = {};
    for (const target of targets) {
      const targetRate = rates.rates[target.toUpperCase()];
      if (targetRate) result[target] = parseFloat((targetRate / baseRate).toFixed(6));
    }
    return result;
  }

  /**
   * Static fallback rates (USD base) in case the API is unavailable.
   * Updated periodically — not for high-precision FX use.
   */
  private getFallbackRates(): ExchangeRates {
    return {
      base: 'USD',
      timestamp: Math.floor(Date.now() / 1000),
      rates: {
        GBP: 0.79,
        USD: 1.00,
        EUR: 0.92,
        NGN: 1590.00,
        GHS: 15.40,
        KES: 129.50,
        ZAR: 18.20,
        AED: 3.67,
      },
    };
  }
}
