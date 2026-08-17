import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRedis } from '@nestjs-modules/ioredis';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Redis from 'ioredis';
import { TokenUsage } from '../entities/entities';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | ChatContentPart[];
}

export interface ChatContentPart {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string; detail?: 'auto' | 'low' | 'high' };
}

export interface ChatCompletionOptions {
  deployment?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  frequencyPenalty?: number;
  presencePenalty?: number;
  stop?: string[];
  responseFormat?: { type: 'text' | 'json_object' };
  cacheTtlSeconds?: number;
  cacheKey?: string;
  timeoutMs?: number;
}

export interface ChatCompletionResult {
  content: string;
  tokensUsed: number;
  deployment: string;
  finishReason: string | null;
  cached?: boolean;
}

export interface EmbeddingOptions {
  deployment?: string;
}

export interface EmbeddingResult {
  embedding: number[];
  tokensUsed: number;
  deployment: string;
}

export interface RagContext {
  content: string;
  source: string;
  score?: number;
  metadata?: Record<string, unknown>;
}

export interface DocumentExtractionResult {
  text: string;
  pages: number;
  metadata: Record<string, unknown>;
  confidence: number;
}

export interface PromptTemplate {
  id: string;
  name: string;
  systemPrompt: string;
  userPromptTemplate: string;
  deployment?: string;
  temperature?: number;
  maxTokens?: number;
  version: number;
}

export interface TokenUsageRecord {
  timestamp: Date;
  service: string;
  deployment: string;
  tokensUsed: number;
  cachedTokens: number;
}

const RETRYABLE_STATUSES = new Set([429, 500, 502, 503]);
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1_000;
const DEFAULT_TIMEOUT_MS = 30_000;

@Injectable()
export class AzureOpenAIClient {
  private readonly logger = new Logger(AzureOpenAIClient.name);
  private readonly endpoint: string;
  private readonly apiKey: string;
  private readonly apiVersion: string;
  private readonly defaultDeployment: string;
  private readonly miniDeployment: string;
  private readonly embeddingDeployment: string;
  private readonly dalleDeployment: string;
  private readonly prompts = new Map<string, PromptTemplate>();
  private readonly tokenUsage: TokenUsageRecord[] = [];
  private readonly TOKEN_USAGE_KEY = 'ai:token_usage';
  private readonly CACHE_PREFIX = 'ai:cache:';
  private readonly COST_PER_1K_TOKENS: Record<string, { input: number; output: number }> = {
    'gpt-4o': { input: 0.0025, output: 0.01 },
    'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
    'text-embedding-3-small': { input: 0.00002, output: 0 },
    'text-embedding-3-large': { input: 0.00013, output: 0 },
    'gpt-4o-vision': { input: 0.0025, output: 0.01 },
  };

  constructor(
    private readonly config: ConfigService,
    @InjectRedis() private readonly redis: Redis,
    @InjectRepository(TokenUsage) private readonly tokenUsageRepo: Repository<TokenUsage>,
  ) {
    this.endpoint = this.config.get('AZURE_OPENAI_ENDPOINT', '');
    this.apiKey = this.config.get('AZURE_OPENAI_API_KEY', '');
    this.apiVersion = this.config.get('AZURE_OPENAI_API_VERSION', '2024-12-01-preview');
    this.defaultDeployment = this.config.get<string>(
      'AZURE_OPENAI_DEPLOYMENT_GPT4O',
      this.config.get<string>('AZURE_OPENAI_DEPLOYMENT', 'gpt-4o'),
    );
    this.miniDeployment = this.config.get('AZURE_OPENAI_DEPLOYMENT_GPT4O_MINI', 'gpt-4o-mini');
    this.embeddingDeployment = this.config.get('AZURE_OPENAI_DEPLOYMENT_EMBEDDING', 'text-embedding-3-small');
    this.dalleDeployment = this.config.get('AZURE_OPENAI_DEPLOYMENT_DALLE', 'dall-e-3');
  }

  private async fetchWithRetry(url: string, options: RequestInit & { timeoutMs?: number }, retries = MAX_RETRIES): Promise<Response> {
    const timeout = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      try {
        const res = await fetch(url, { ...options, signal: controller.signal });
        clearTimeout(timeoutId);
        if (res.ok || !RETRYABLE_STATUSES.has(res.status) || attempt >= retries) {
          return res;
        }
        const delay = BASE_DELAY_MS * Math.pow(2, attempt) + Math.random() * 500;
        this.logger.warn(`Azure OpenAI retry ${attempt + 1}/${retries} after ${res.status} — waiting ${Math.round(delay)}ms`);
        await new Promise(r => setTimeout(r, delay));
      } catch (err) {
        clearTimeout(timeoutId);
        if (attempt >= retries) throw err;
        if (err instanceof Error && err.name === 'AbortError') {
          this.logger.warn(`Azure OpenAI timeout after ${timeout}ms, retry ${attempt + 1}/${retries}`);
          continue;
        }
        const delay = BASE_DELAY_MS * Math.pow(2, attempt) + Math.random() * 500;
        this.logger.warn(`Azure OpenAI error (${err}), retry ${attempt + 1}/${retries} in ${Math.round(delay)}ms`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
    throw new Error('fetchWithRetry exhausted');
  }

  async chatCompletion(
    messages: ChatMessage[],
    options: ChatCompletionOptions = {},
  ): Promise<ChatCompletionResult> {
    const deployment = options.deployment ?? this.defaultDeployment;

    if (!this.endpoint || !this.apiKey) {
      this.logger.warn('Azure OpenAI not configured — returning empty result');
      return { content: '', tokensUsed: 0, deployment, finishReason: null };
    }

    if (options.cacheKey && options.cacheTtlSeconds) {
      const cached = await this.getCachedResponse(options.cacheKey);
      if (cached) return { ...cached, cached: true };
    }

    const url = `${this.endpoint}/openai/deployments/${deployment}/chat/completions?api-version=${this.apiVersion}`;
    const body: Record<string, unknown> = {
      messages,
      max_completion_tokens: options.maxTokens ?? 4096,
    };
    if (options.temperature === 1) body.temperature = options.temperature;
    if (options.responseFormat) body.response_format = options.responseFormat;

    try {
      const res = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': this.apiKey },
        body: JSON.stringify(body),
        timeoutMs: options.timeoutMs,
      });

      if (!res.ok) {
        const err = await res.text();
        this.logger.error(`Azure OpenAI ${deployment} error ${res.status}: ${err}`);
        return { content: '', tokensUsed: 0, deployment, finishReason: null };
      }

      const data = await res.json();
      const choice = data.choices?.[0];
      const result: ChatCompletionResult = {
        content: choice?.message?.content ?? '',
        tokensUsed: data.usage?.total_tokens ?? 0,
        deployment,
        finishReason: choice?.finish_reason ?? null,
      };

      if (options.cacheKey && options.cacheTtlSeconds && result.content) {
        await this.cacheResponse(options.cacheKey, result, options.cacheTtlSeconds);
      }

      await this.trackTokenUsage(deployment, result.tokensUsed, 'chat');
      return result;
    } catch (err) {
      this.logger.error(`Azure OpenAI ${deployment} call failed after retries: ${err}`);
      return { content: '', tokensUsed: 0, deployment, finishReason: null };
    }
  }

  async chatCompletionWithMini(
    messages: ChatMessage[],
    options: Omit<ChatCompletionOptions, 'deployment'> = {},
  ): Promise<ChatCompletionResult> {
    return this.chatCompletion(messages, { ...options, deployment: this.miniDeployment });
  }

  async generateJson<T = unknown>(
    messages: ChatMessage[],
    options: ChatCompletionOptions = {},
  ): Promise<T | null> {
    const prompt = [
      ...messages,
      { role: 'user' as const, content: 'Reply with valid JSON only.' },
    ];
    const result = await this.chatCompletion(prompt, {
      ...options,
      responseFormat: { type: 'json_object' },
    });
    if (!result.content) return null;
    try {
      const cleaned = result.content
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      return JSON.parse(cleaned) as T;
    } catch {
      this.logger.warn('Failed to parse JSON from Azure OpenAI response');
      return null;
    }
  }

  async embed(texts: string[], options: EmbeddingOptions = {}): Promise<EmbeddingResult[]> {
    const deployment = options.deployment ?? this.embeddingDeployment;

    if (!this.endpoint || !this.apiKey) {
      this.logger.warn('Azure OpenAI not configured — returning empty embedding');
      return [];
    }

    const url = `${this.endpoint}/openai/deployments/${deployment}/embeddings?api-version=${this.apiVersion}`;

    try {
      const res = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': this.apiKey },
        body: JSON.stringify({ input: texts, model: deployment }),
      });

      if (!res.ok) {
        const err = await res.text();
        this.logger.error(`Azure OpenAI embedding error ${res.status}: ${err}`);
        return [];
      }

      const data = await res.json();
      await this.trackTokenUsage(deployment, data.usage?.total_tokens ?? 0, 'embedding');
      return (data.data ?? []).map((item: { embedding: number[]; index: number }) => ({
        embedding: item.embedding,
        tokensUsed: data.usage?.total_tokens ?? 0,
        deployment,
      }));
    } catch (err) {
      this.logger.error(`Azure OpenAI embedding call failed after retries: ${err}`);
      return [];
    }
  }

  async vision(
    messages: ChatMessage[],
    options: ChatCompletionOptions = {},
  ): Promise<ChatCompletionResult> {
    return this.chatCompletion(messages, {
      ...options,
      deployment: options.deployment ?? this.defaultDeployment,
    });
  }

  async ragQuery(
    query: string,
    contexts: RagContext[],
    systemPrompt: string,
    options: ChatCompletionOptions = {},
  ): Promise<ChatCompletionResult> {
    const contextBlock = contexts
      .map((c, i) => `[Source ${i + 1}: ${c.source}]\n${c.content}`)
      .join('\n\n---\n\n');

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: `Context:\n${contextBlock}\n\n---\n\nQuestion: ${query}`,
      },
    ];

    return this.chatCompletion(messages, options);
  }

  async extractDocumentText(
    documentUrl: string,
    documentType: 'pdf' | 'image' | 'docx',
  ): Promise<DocumentExtractionResult> {
    const systemPrompt = `You are a document extraction assistant. Extract all text from the provided ${documentType} document.
Return JSON with: { "text": "...", "pages": number, "metadata": {}, "confidence": number (0-1) }`;

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Extract all text from this document:' },
          {
            type: 'image_url',
            image_url: { url: documentUrl, detail: 'high' },
          },
        ],
      },
    ];

    const result = await this.generateJson<DocumentExtractionResult>(messages);
    return result ?? { text: '', pages: 0, metadata: {}, confidence: 0 };
  }

  async parseLeaseDocument(documentUrl: string): Promise<{
    landlord: string;
    tenant: string;
    propertyAddress: string;
    rentAmount: number;
    rentFrequency: string;
    startDate: string;
    endDate: string;
    breakClause: string | null;
    noticePeriod: string | null;
    depositAmount: number;
    specialClauses: string[];
  } | null> {
    const systemPrompt = `You are a UK property lease parser. Extract key terms from the lease document.
Return JSON with: landlord, tenant, propertyAddress, rentAmount (number), rentFrequency, startDate, endDate, breakClause, noticePeriod, depositAmount, specialClauses (array).`;

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Parse this lease document:' },
          { type: 'image_url', image_url: { url: documentUrl, detail: 'high' } },
        ],
      },
    ];

    return this.generateJson(messages);
  }

  async verifyIdentityDocument(
    documentUrl: string,
    documentType: 'passport' | 'driving_licence' | 'national_id',
  ): Promise<{
    verified: boolean;
    name: string | null;
    dateOfBirth: string | null;
    documentNumber: string | null;
    expiryDate: string | null;
    confidence: number;
    flags: string[];
  } | null> {
    const systemPrompt = `You are an identity document verification assistant. Analyse the ${documentType} image.
Return JSON with: verified (boolean), name, dateOfBirth, documentNumber, expiryDate, confidence (0-1), flags (array of concerns like "expired", "tampered", "blurry").`;

    const messages: ChatMessage[] = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          { type: 'text', text: `Verify this ${documentType}:` },
          { type: 'image_url', image_url: { url: documentUrl, detail: 'high' } },
        ],
      },
    ];

    return this.generateJson(messages);
  }

  async generateImage(prompt: string, options: {
    deployment?: string;
    size?: '1024x1024' | '1792x1024' | '1024x1792' | '1536x1024' | '1024x1536';
    quality?: 'standard' | 'hd' | 'low' | 'medium' | 'high';
    n?: number;
  } = {}): Promise<{ url: string; revisedPrompt: string } | null> {
    const deployment = options.deployment ?? this.dalleDeployment;

    if (!this.endpoint || !this.apiKey) {
      this.logger.warn('Azure OpenAI not configured — skipping image generation');
      return null;
    }

    const url = `${this.endpoint}/openai/deployments/${deployment}/images/generations?api-version=${this.apiVersion}`;

    const sizeMap: Record<string, string> = {
      '1792x1024': '1536x1024',
      '1024x1792': '1024x1536',
    };
    const qualityMap: Record<string, string> = {
      standard: 'medium',
      hd: 'high',
    };
    const size = sizeMap[options.size ?? ''] ?? options.size ?? '1024x1024';
    const quality = qualityMap[options.quality ?? ''] ?? options.quality ?? 'medium';

    try {
      const res = await this.fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'api-key': this.apiKey },
        body: JSON.stringify({
          prompt,
          n: options.n ?? 1,
          size,
          quality,
        }),
      });

      if (!res.ok) {
        const err = await res.text();
        this.logger.error(`Image model ${deployment} error ${res.status}: ${err}`);
        return null;
      }

      const data = await res.json();
      const image = data.data?.[0];
      if (image?.url) {
        await this.trackTokenUsage(deployment, 1, 'image');
        return { url: image.url, revisedPrompt: image.revised_prompt ?? '' };
      }
      if (image?.b64_json) {
        await this.trackTokenUsage(deployment, 1, 'image');
        return { url: `data:image/png;base64,${image.b64_json}`, revisedPrompt: image.revised_prompt ?? '' };
      }
      return null;
    } catch (err) {
      this.logger.error(`Image generation failed after retries: ${err}`);
      return null;
    }
  }

  async generateVirtualStaging(
    imageUrl: string,
    style: 'modern' | 'luxury' | 'minimalist' | 'traditional' | 'scandinavian' = 'modern',
    roomType?: string,
  ): Promise<{ stagedUrl: string; description: string } | null> {
    const visionMessages: ChatMessage[] = [
      {
        role: 'system',
        content: 'You are a property styling AI. Analyse this room photo and describe it in detail: room type, dimensions (approximate), wall colours, flooring, window positions, lighting fixtures, existing furniture, and architectural features. Be specific and concise.',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: `Analyse this room for virtual staging (${style} style):` },
          { type: 'image_url', image_url: { url: imageUrl, detail: 'high' } },
        ],
      },
    ];

    const analysis = await this.vision(visionMessages, { maxTokens: 500 });
    const roomDescription = analysis.content || 'A bright room with neutral walls and hardwood flooring';

    const prompt = `Virtually stage this ${roomType || 'room'} for a ${style} home decor style.
Room description: ${roomDescription}

Requirements:
- Add appropriate ${style}-style furniture (sofa, coffee table, rug, lamps, artwork, curtains)
- Keep the EXACT same walls, flooring, windows, doors, and architecture
- Maintain the same lighting conditions and angles
- Make the room feel lived-in and welcoming
- Use a ${style} colour palette
- NO text, watermarks, or labels on the image
- Photorealistic quality, professional real estate photography style
- Wide angle lens effect to show the full room`;

    const result = await this.generateImage(prompt, {
      size: '1792x1024',
      quality: 'hd',
    });

    if (!result) return null;
    return { stagedUrl: result.url, description: roomDescription };
  }

  registerPrompt(template: PromptTemplate): void {
    this.prompts.set(template.id, template);
  }

  getPrompt(id: string): PromptTemplate | undefined {
    return this.prompts.get(id);
  }

  async usePrompt(
    promptId: string,
    variables: Record<string, string>,
    options: ChatCompletionOptions = {},
  ): Promise<ChatCompletionResult> {
    const template = this.prompts.get(promptId);
    if (!template) {
      this.logger.warn(`Prompt template ${promptId} not found`);
      return { content: '', tokensUsed: 0, deployment: '', finishReason: null };
    }

    let userContent = template.userPromptTemplate;
    for (const [key, value] of Object.entries(variables)) {
      userContent = userContent.replace(new RegExp(`{{${key}}}`, 'g'), value);
    }

    const messages: ChatMessage[] = [
      { role: 'system', content: template.systemPrompt },
      { role: 'user', content: userContent },
    ];

    return this.chatCompletion(messages, {
      deployment: template.deployment,
      temperature: template.temperature,
      maxTokens: template.maxTokens,
      ...options,
    });
  }

  private async getCachedResponse(key: string): Promise<ChatCompletionResult | null> {
    try {
      const data = await this.redis.get(`${this.CACHE_PREFIX}${key}`);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  private async cacheResponse(
    key: string,
    result: ChatCompletionResult,
    ttlSeconds: number,
  ): Promise<void> {
    try {
      await this.redis.setex(`${this.CACHE_PREFIX}${key}`, ttlSeconds, JSON.stringify(result));
    } catch (err) {
      this.logger.warn(`Failed to cache AI response: ${err}`);
    }
  }

  private async trackTokenUsage(
    deployment: string,
    tokensUsed: number,
    service: string,
  ): Promise<void> {
    this.tokenUsage.push({
      timestamp: new Date(),
      service,
      deployment,
      tokensUsed,
      cachedTokens: 0,
    });

    const costs = this.COST_PER_1K_TOKENS[deployment] ?? { input: 0.001, output: 0.001 };
    const costUsd = (tokensUsed / 1000) * costs.input;

    try {
      await this.tokenUsageRepo.save({
        service,
        deployment,
        tokensUsed,
        cachedTokens: 0,
        costUsd: Math.round(costUsd * 1000000) / 1000000,
      });
    } catch (err) {
      this.logger.warn(`Failed to persist token usage to DB: ${err}`);
    }

    try {
      await this.redis.lpush(
        this.TOKEN_USAGE_KEY,
        JSON.stringify({ deployment, tokensUsed, service, ts: Date.now() }),
      );
      await this.redis.ltrim(this.TOKEN_USAGE_KEY, 0, 9999);
    } catch { /* non-critical */ }
  }

  async getTokenUsageStats(): Promise<{
    totalTokens: number;
    totalCost: number;
    byDeployment: Record<string, { tokens: number; cost: number }>;
    byService: Record<string, { tokens: number; cost: number }>;
  }> {
    const records = await this.redis.lrange(this.TOKEN_USAGE_KEY, 0, -1);
    const stats = {
      totalTokens: 0,
      totalCost: 0,
      byDeployment: {} as Record<string, { tokens: number; cost: number }>,
      byService: {} as Record<string, { tokens: number; cost: number }>,
    };

    for (const record of records) {
      try {
        const r = JSON.parse(record);
        const costs = this.COST_PER_1K_TOKENS[r.deployment] ?? { input: 0.001, output: 0.001 };
        const cost = (r.tokensUsed / 1000) * costs.input;

        stats.totalTokens += r.tokensUsed;
        stats.totalCost += cost;

        if (!stats.byDeployment[r.deployment]) stats.byDeployment[r.deployment] = { tokens: 0, cost: 0 };
        stats.byDeployment[r.deployment].tokens += r.tokensUsed;
        stats.byDeployment[r.deployment].cost += cost;

        if (!stats.byService[r.service]) stats.byService[r.service] = { tokens: 0, cost: 0 };
        stats.byService[r.service].tokens += r.tokensUsed;
        stats.byService[r.service].cost += cost;
      } catch { /* skip malformed */ }
    }

    return stats;
  }

  isConfigured(): boolean {
    return Boolean(this.endpoint && this.apiKey);
  }
}
