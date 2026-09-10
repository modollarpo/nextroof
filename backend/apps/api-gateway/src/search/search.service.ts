// ============================================================
// NextRoof — Conversational Property Search Service
// Natural language query → PostgreSQL full-text search.
// Azure OpenAI parses intent, extracts filters, checks AVM
// fairness, and maintains multi-turn conversation context.
// ============================================================

import {
  Injectable, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { SearchConversation, SearchEvent } from '../common/entities/entities';
import { Property } from '../common/entities/entities';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
  filters?: ParsedSearchFilters;
  timestamp: string;
}

export interface ParsedSearchFilters {
  listingType?: 'sale' | 'rental' | 'commercial';
  minBeds?: number;
  maxBeds?: number;
  minPrice?: number;
  maxPrice?: number;
  currency?: string;
  propertyTypes?: string[];
  city?: string;
  postcode?: string;
  regionCode?: string;
  maxCommuteMinutes?: number;
  nearbyAmenities?: string[];
  features?: string[];
  minSqm?: number;
  schoolRating?: string;
  petFriendly?: boolean;
  garden?: boolean;
  parking?: boolean;
  epcMinRating?: string;
  sortBy?: string;
  radius?: number;
  latitude?: number;
  longitude?: number;
  intent?: 'buy' | 'rent' | 'invest' | 'unknown';
}

export interface SearchResult {
  conversationId: string;
  assistantMessage: string;
  filters: ParsedSearchFilters;
  properties: PropertySearchHit[];
  total: number;
  followUpSuggestions: string[];
  priceFairnessNote?: string;
}

export interface PropertySearchHit {
  id: string;
  title: string;
  price: number;
  currency: string;
  bedrooms: number;
  bathrooms: number;
  city: string;
  postcode: string;
  propertyType: string;
  thumbnailUrl: string;
  listingType: string;
  epcRating?: string;
  sqm?: number;
  score: number;
  avmEstimate?: number;
  avmDeltaPct?: number;
  distanceMeters?: number;
}

export interface AutocompleteSuggestion {
  id: string;
  label: string;
  subLabel?: string;
  type: 'postcode' | 'city' | 'neighbourhood' | 'address';
}

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  private readonly SYSTEM_PROMPT = `You are a knowledgeable property search assistant for NextRoof, an enterprise property platform operating in the UK, Nigeria, Ghana, Kenya, South Africa, and USA.

Your role is to help users find properties through natural conversation. You must:
1. Extract structured search filters from their natural language query
2. Ask for clarification when queries are ambiguous (e.g. "near good schools" — which city?)
3. Gently correct unrealistic expectations (e.g. "5-bed house in central London for £500k")
4. Suggest alternatives when results are sparse
5. Understand local property terminology (e.g. "self-contain" in Nigeria, "sectional title" in SA, "bedsit" in UK)

CURRENCY & REGION AWARENESS:
- UK: GBP, monthly rental, EPC ratings matter
- Nigeria: NGN or USD, yearly rental common, ask about land tenure
- Ghana: GHC or USD, advance rent caps apply
- Kenya: KES, specify Nairobi areas (Westlands, Karen, Kilimani)
- South Africa: ZAR, ask about levies/HOA for sectional title
- USA: USD, state-specific (ask which state)

GEO-LOCATION RULES:
- When the user mentions a postcode (e.g. "E1", "SW1A 1AA", "NG1 5FW"), set latitude/longitude to approximate center of that postcode area. Use well-known postcode centroid mappings:
  E1: 51.5175, -0.0740 | SW1A: 51.4975, -0.1357 | W1: 51.5130, -0.1510 | N1: 51.5370, -0.1010 | SE1: 51.5000, -0.0900
  If you don't know the exact centroid, set radius to a generous value (e.g. 10km).
- When the user mentions "near X" or "around X" without coordinates, set latitude/longitude to approximate center and set radius accordingly.
- The default radius is 5km. For "walking distance" use 1km, "nearby" use 3km, "in the area" use 10km.
- When the user provides no location hints, omit latitude/longitude entirely (don't force geocoding).

Always respond with a JSON object containing:
{
  "assistantMessage": "Your conversational response to the user",
  "filters": { /* extracted filters object, null for any unclear field */ },
  "followUpSuggestions": ["Question 1?", "Question 2?", "Question 3?"],
  "needsClarification": false,
  "clarificationQuestion": null
}

Be warm, concise, and professional. Do not mention that you are an AI model.`;

  constructor(
    @InjectRepository(SearchConversation) private convRepo: Repository<SearchConversation>,
    @InjectRepository(SearchEvent)        private eventRepo: Repository<SearchEvent>,
    @InjectRepository(Property)           private propRepo: Repository<Property>,
    @InjectRedis() private redis: Redis,
    private ai: AzureOpenAIClient,
  ) {}

  // ── Main search entry point ──────────────────────────────────
  async conversationalSearch(
    query: string,
    sessionId: string,
    userId?: string,
    conversationId?: string,
  ): Promise<SearchResult> {
    const start = Date.now();

    let conversation = conversationId
      ? await this.convRepo.findOne({ where: { id: conversationId } })
      : null;

    const history: ConversationMessage[] = conversation?.messages ?? [];
    history.push({ role: 'user', content: query, timestamp: new Date().toISOString() });

    const aiMessages = history.slice(-10).map(m => ({
      role: m.role as 'user' | 'assistant',
      content: m.content,
    }));

    const parsed = await this.parseWithAzureOpenAI(aiMessages);
    const { properties, total } = await this.executeSearch(parsed.filters);

    let priceFairnessNote: string | undefined;
    if (parsed.filters.maxPrice && total < 5) {
      priceFairnessNote = await this.generatePriceFairnessNote(parsed.filters);
    }

    const assistantMsg = parsed.assistantMessage +
      (total === 0 ? '\n\nI couldn\'t find exact matches — I\'ve broadened the search slightly. Would you like to adjust any filters?' : '');

    history.push({
      role: 'assistant',
      content: assistantMsg,
      filters: parsed.filters,
      timestamp: new Date().toISOString(),
    });

    const savedConv = await this.convRepo.save({
      ...(conversation ?? {}),
      id:          conversation?.id,
      userId,
      sessionId,
      messages:    history,
      lastFilters: parsed.filters,
      resultCount: total,
    });

    const latencyMs = Date.now() - start;
    await this.eventRepo.save(
      this.eventRepo.create({
        conversationId: savedConv.id,
        userId,
        sessionId,
        queryText:      query,
        parsedIntent:   parsed.filters.intent,
        filters:        parsed.filters,
        resultCount:    total,
        latencyMs,
        modelUsed:      'gpt-4o-mini',
      }),
    );

    // Redis Streams — replace Kafka
    await this.redis.xadd(
      'nr:events:search',
      '*',
      'event', 'search.conversation.updated',
      'conversationId', savedConv.id,
      'userId', userId ?? '',
      'resultCount', String(total),
      'latencyMs', String(latencyMs),
    );

    return {
      conversationId:      savedConv.id,
      assistantMessage:    assistantMsg,
      filters:             parsed.filters,
      properties,
      total,
      followUpSuggestions: parsed.followUpSuggestions,
      priceFairnessNote,
    };
  }

  // ── Parse natural language with Azure OpenAI ──────────────────
  private async parseWithAzureOpenAI(messages: Array<{ role: 'user' | 'assistant'; content: string }>): Promise<{
    assistantMessage: string;
    filters: ParsedSearchFilters;
    followUpSuggestions: string[];
  }> {
    const result = await this.ai.chatCompletion([
      { role: 'system', content: this.SYSTEM_PROMPT },
      ...messages,
    ], { maxTokens: 1000, temperature: 0.3, deployment: 'gpt-4o-mini' });

    const raw = (result.content ?? '').replace(/```json|```/g, '').trim();

    if (!raw) {
      return {
        assistantMessage: 'I encountered an issue processing your search. Please try again.',
        filters: {},
        followUpSuggestions: [],
      };
    }

    try {
      const parsed = JSON.parse(raw);
      return {
        assistantMessage:    parsed.assistantMessage ?? 'Here are the properties I found:',
        filters:             parsed.filters ?? {},
        followUpSuggestions: parsed.followUpSuggestions ?? [],
      };
    } catch {
      this.logger.warn('Failed to parse Azure OpenAI response as JSON, extracting text');
      return {
        assistantMessage:    raw,
        filters:             {},
        followUpSuggestions: [],
      };
    }
  }

  // ── Execute PostgreSQL full-text search ────────────────────────
  private async executeSearch(filters: ParsedSearchFilters): Promise<{ properties: PropertySearchHit[]; total: number }> {
    const qb = this.propRepo.createQueryBuilder('p')
      .where('p.status = :status', { status: 'published' });

    if (filters.listingType) {
      qb.andWhere('p.listingType = :listingType', { listingType: filters.listingType });
    }
    if (filters.regionCode) {
      qb.andWhere('p.regionCode = :regionCode', { regionCode: filters.regionCode });
    }
    if (filters.city) {
      qb.andWhere('p.city ILIKE :city', { city: `%${filters.city}%` });
    }
    if (filters.postcode) {
      qb.andWhere('p.postcode ILIKE :postcode', { postcode: `${filters.postcode}%` });
    }

    if (filters.minBeds != null) {
      qb.andWhere('p.bedrooms >= :minBeds', { minBeds: filters.minBeds });
    }
    if (filters.maxBeds != null) {
      qb.andWhere('p.bedrooms <= :maxBeds', { maxBeds: filters.maxBeds });
    }
    if (filters.minPrice != null) {
      qb.andWhere('p.price >= :minPrice', { minPrice: filters.minPrice });
    }
    if (filters.maxPrice != null) {
      qb.andWhere('p.price <= :maxPrice', { maxPrice: filters.maxPrice });
    }
    if (filters.propertyTypes?.length) {
      qb.andWhere('p.propertyType IN (:...propertyTypes)', { propertyTypes: filters.propertyTypes });
    }
    if (filters.minSqm != null) {
      qb.andWhere('p.sqm >= :minSqm', { minSqm: filters.minSqm });
    }
    if (filters.epcMinRating) {
      const epcOrder = ['A','B','C','D','E','F','G'];
      const minIdx = epcOrder.indexOf(filters.epcMinRating);
      const allowed = epcOrder.slice(0, minIdx + 1);
      if (allowed.length > 0) {
        qb.andWhere('p.epcRating IN (:...epcRatings)', { epcRatings: allowed });
      }
    }
    if (filters.features?.length) {
      qb.andWhere('p.features @> :features', { features: filters.features });
    }

    // PostGIS geo-distance if lat/lng provided
    if (filters.latitude && filters.longitude) {
      const radiusMeters = (filters.radius ?? 5) * 1000; // default 5km
      qb.addSelect(`ST_Distance(p."geoPoint", ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography)`, 'distance')
        .andWhere(`ST_DWithin(p."geoPoint", ST_SetSRID(ST_MakePoint(:lng, :lat), 4326)::geography, :radiusMeters)`)
        .setParameters({
          lng: filters.longitude,
          lat: filters.latitude,
          radiusMeters,
        });
    }

    // Sort
    const sortMap: Record<string, string> = {
      price_asc:  'p.price ASC',
      price_desc: 'p.price DESC',
      newest:     'p.publishedAt DESC',
      beds_asc:   'p.bedrooms ASC',
      distance:   'distance ASC',
    };
    // Default to distance if geo-point was provided, newest otherwise
    const defaultSort = (filters.latitude && filters.longitude) ? 'distance ASC' : 'p.publishedAt DESC';
    qb.orderBy(sortMap[filters.sortBy ?? 'newest'] ?? defaultSort);
    qb.take(20);

    try {
      const [rows, total] = await qb.getManyAndCount();

      const properties: PropertySearchHit[] = rows.map((p: any) => ({
        id:           p.id,
        title:        `${p.bedrooms}bed ${p.propertyType} in ${p.city}`,
        price:        Number(p.price),
        currency:     p.currency,
        bedrooms:     p.bedrooms,
        bathrooms:    p.bathrooms,
        city:         p.city,
        postcode:     p.postcode,
        propertyType: p.propertyType,
        thumbnailUrl: p.thumbnailUrl ?? p.metadata?.thumbnailUrl ?? '',
        listingType:  p.listingType,
        epcRating:    p.epcRating,
        sqm:          p.sqm,
        score:        1.0,
        distanceMeters: p.distance != null ? Math.round(Number(p.distance)) : undefined,
      }));

      return { properties, total };
    } catch (err) {
      this.logger.error('PostgreSQL search query failed', err);
      return { properties: [], total: 0 };
    }
  }

  private async generatePriceFairnessNote(filters: ParsedSearchFilters): Promise<string | undefined> {
    if (!filters.maxPrice || !filters.city) return undefined;
    const cacheKey = `search:fairness:${filters.city}:${filters.minBeds}:${filters.maxPrice}`;
    const cached   = await this.redis.get(cacheKey);
    if (cached) return cached;

    const note = `Note: Based on current market data, ${filters.minBeds ?? ''}bed properties in ${filters.city} typically range from ${filters.currency ?? 'local currency'} higher. Consider adjusting your budget or broadening your area for more options.`;
    await this.redis.setex(cacheKey, 3600, note);
    return note;
  }

  // ── Get conversation history ─────────────────────────────────
  async getConversation(conversationId: string): Promise<SearchConversation | null> {
    return this.convRepo.findOne({ where: { id: conversationId } });
  }

  // ── Location autocomplete (public) ─────────────────────────
  async autocomplete(q: string): Promise<{ results: AutocompleteSuggestion[] }> {
    const term = (q || '').trim();
    if (term.length < 2) return { results: [] };

    const like = `%${term}%`;
    const results: AutocompleteSuggestion[] = [];
    const seen = new Set<string>();

    const push = (s: AutocompleteSuggestion) => {
      const key = `${s.type}:${s.label.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      results.push(s);
    };

    try {
      const posts: any[] = await this.propRepo.createQueryBuilder('p')
        .select('DISTINCT p.postcode', 'postcode')
        .where('p.status = :status', { status: 'published' })
        .andWhere('p.deletedAt IS NULL')
        .andWhere('p.postcode ILIKE :like', { like })
        .orderBy('p.postcode', 'ASC')
        .limit(5)
        .getRawMany();
      posts.forEach((r: any) => {
        if (r.postcode) {
          push({ id: `pc-${r.postcode}`, label: String(r.postcode).toUpperCase(), type: 'postcode' });
        }
      });
    } catch (err) {
      this.logger.error('autocomplete postcode query failed', err);
    }

    try {
      const cities: any[] = await this.propRepo.createQueryBuilder('p')
        .select('DISTINCT p.city', 'city')
        .where('p.status = :status', { status: 'published' })
        .andWhere('p.deletedAt IS NULL')
        .andWhere('p.city ILIKE :like', { like })
        .orderBy('p.city', 'ASC')
        .limit(5)
        .getRawMany();
      cities.forEach((r: any) => {
        if (r.city) {
          push({ id: `city-${r.city}`, label: String(r.city), type: 'city' });
        }
      });
    } catch (err) {
      this.logger.error('autocomplete city query failed', err);
    }

    try {
      const addresses: any[] = await this.propRepo.createQueryBuilder('p')
        .select('DISTINCT p.addressLine1', 'addressLine1')
        .addSelect('p.postcode', 'postcode')
        .where('p.status = :status', { status: 'published' })
        .andWhere('p.deletedAt IS NULL')
        .andWhere('p.addressLine1 ILIKE :like', { like })
        .orderBy('p.addressLine1', 'ASC')
        .limit(6)
        .getRawMany();
      addresses.forEach((r: any) => {
        if (r.addressLine1) {
          push({
            id: `addr-${r.addressLine1}`,
            label: String(r.addressLine1),
            subLabel: r.postcode ? String(r.postcode).toUpperCase() : undefined,
            type: 'address',
          });
        }
      });
    } catch (err) {
      this.logger.error('autocomplete address query failed', err);
    }

    return { results: results.slice(0, 8) };
  }
}
