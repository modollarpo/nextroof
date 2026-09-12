import { Injectable, Logger } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';

export interface TranslateRequest {
  texts: string[];
  to: string;
  from?: string;
}

@Injectable()
export class I18nService {
  private readonly logger = new Logger(I18nService.name);
  private readonly key: string;
  private readonly region: string;
  private readonly endpoint: string;
  private readonly CACHE_TTL = 86400 * 30; // 30 days — translations change rarely, saves quota

  constructor(
    @InjectRedis() private redis: Redis,
    private config: ConfigService,
  ) {
    this.key = config.get('AZURE_TRANSLATOR_KEY', '');
    this.region = config.get('AZURE_TRANSLATOR_REGION', '');
    this.endpoint = (config.get('AZURE_TRANSLATOR_ENDPOINT', 'https://api.cognitive.microsofttranslator.com') ?? '').replace(/\/+$/, '');
  }

  async translate(req: TranslateRequest): Promise<{ translations: string[] }> {
    const texts = (req.texts ?? []).map(t => String(t).trim()).filter(Boolean);
    if (!texts.length) return { translations: [] };

    const to = (req.to ?? '').toLowerCase().trim();
    if (!to) return { translations: texts };

    const hash = this.cacheKey(texts, to, req.from);
    const cached = await this.redis.get(hash);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed)) return { translations: parsed };
    }

    const translations = await this.callTranslator(texts, to, req.from);
    await this.redis.setex(hash, this.CACHE_TTL, JSON.stringify(translations));
    return { translations };
  }

  private cacheKey(texts: string[], to: string, from?: string): string {
    const digest = createHash('sha1').update(`${from ?? 'auto'}|${to}|${texts.join('|||')}`).digest('hex');
    return `i18n:tr:${to}:${digest}`;
  }

  private async callTranslator(texts: string[], to: string, from?: string): Promise<string[]> {
    if (!this.key) throw new Error('AZURE_TRANSLATOR_KEY not configured');

    const url = `${this.endpoint}/translate?api-version=3.0&to=${encodeURIComponent(to)}${from ? `&from=${encodeURIComponent(from)}` : ''}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Ocp-Apim-Subscription-Key': this.key,
    };
    if (this.region) headers['Ocp-Apim-Subscription-Region'] = this.region;

    // Azure Translator accepts max 100 elements per request
    const results: string[] = [];
    for (let i = 0; i < texts.length; i += 100) {
      const chunk = texts.slice(i, i + 100).map(text => ({ text }));
      const resp = await fetch(url, { method: 'POST', headers, body: JSON.stringify(chunk) });
      if (!resp.ok) {
        const errText = await resp.text();
        this.logger.error(`Translator API ${resp.status}: ${errText.slice(0, 300)}`);
        throw new Error(`Translator request failed (${resp.status})`);
      }
      const body = (await resp.json()) as Array<{ translations?: Array<{ text: string }> }>;
      for (const item of body) {
        results.push(item.translations?.[0]?.text ?? '');
      }
    }
    return results;
  }
}