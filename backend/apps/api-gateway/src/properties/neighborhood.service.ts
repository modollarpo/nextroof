// ============================================================
// NextRoof — Neighborhood & EPC Intelligence Service
// Azure OpenAI for narrative synthesis
// OpenStreetMap Nominatim + Overpass API for POI data (free, no API key)
// UK EPC Open Data API for energy performance certificates
// Redis for aggressive caching (24h TTL on expensive lookups)
// ============================================================
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { Property } from '../common/entities/entities';
import { AzureOpenAIClient } from '../common/ai/azure-openai.client';

// ── POI Category Definitions (Overpass QL tags) ──────────────────────────────
const POI_CATEGORIES = {
  transport: [
    { tag: 'railway=station', label: 'Train Station' },
    { tag: 'railway=subway_entrance', label: 'Underground Station' },
    { tag: 'highway=bus_stop', label: 'Bus Stop' },
    { tag: 'amenity=bicycle_parking', label: 'Cycle Parking' },
  ],
  schools: [
    { tag: 'amenity=school', label: 'School' },
    { tag: 'amenity=university', label: 'University' },
    { tag: 'amenity=college', label: 'College' },
    { tag: 'amenity=kindergarten', label: 'Nursery / Kindergarten' },
  ],
  healthcare: [
    { tag: 'amenity=hospital', label: 'Hospital' },
    { tag: 'amenity=clinic', label: 'Clinic' },
    { tag: 'amenity=pharmacy', label: 'Pharmacy' },
    { tag: 'amenity=doctors', label: "GP / Doctor's Surgery" },
  ],
  shopping: [
    { tag: 'shop=supermarket', label: 'Supermarket' },
    { tag: 'shop=convenience', label: 'Convenience Store' },
    { tag: 'amenity=marketplace', label: 'Market' },
    { tag: 'shop=mall', label: 'Shopping Centre' },
  ],
  leisure: [
    { tag: 'leisure=park', label: 'Park' },
    { tag: 'leisure=fitness_centre', label: 'Gym / Fitness Centre' },
    { tag: 'amenity=restaurant', label: 'Restaurant' },
    { tag: 'amenity=cafe', label: 'Cafe' },
    { tag: 'amenity=pub', label: 'Pub' },
  ],
};

// ── EPC Rating Config ────────────────────────────────────────────────────────
const EPC_UPGRADES: Record<string, { upgrade: string; saving: string }> = {
  G: { upgrade: 'cavity wall insulation, loft insulation, and a modern boiler', saving: '£1,200–£1,800' },
  F: { upgrade: 'loft insulation and a new boiler', saving: '£800–£1,200' },
  E: { upgrade: 'improved heating controls and draught-proofing', saving: '£400–£700' },
  D: { upgrade: 'LED lighting and smart thermostat', saving: '£150–£350' },
  C: { upgrade: 'solar panels for renewable generation', saving: '£200–£400' },
  B: { upgrade: 'solar panels and battery storage', saving: '£100–£200' },
  A: { upgrade: 'your home is already very energy efficient', saving: '£0' },
};

export interface NearbyPlace {
  name: string;
  category: string;
  type: string;
  distanceMeters: number;
  distanceMiles: string;
  lat: number;
  lng: number;
}

export interface NeighborhoodResult {
  summary: string;
  walkScore: number;
  categories: {
    transport: NearbyPlace[];
    schools: NearbyPlace[];
    healthcare: NearbyPlace[];
    shopping: NearbyPlace[];
    leisure: NearbyPlace[];
  };
  generatedAt: string;
  cached: boolean;
}

export interface EpcInsightResult {
  currentRating: string;
  potentialRating: string;
  currentScore: number;
  potentialScore: number;
  insight: string;
  recommendations: string[];
  savingEstimate: string;
  heatingType: string;
  glazingType: string;
  co2Emissions?: string;
  validUntil?: string;
  lodgementDate?: string;
  cached: boolean;
}

@Injectable()
export class NeighborhoodService {
  private readonly logger = new Logger(NeighborhoodService.name);
  private readonly epcApiUrl = 'https://epc.opendatacommunities.org/api/v1';
  private readonly epcApiKey: string;
  private readonly epcApiEmail: string;
  private readonly overpassUrl = 'https://overpass-api.de/api/interpreter';

  constructor(
    @InjectRedis() private redis: Redis,
    @InjectRepository(Property) private propertyRepo: Repository<Property>,
    private ai: AzureOpenAIClient,
    private config: ConfigService,
  ) {
    this.epcApiKey   = config.get('EPC_API_KEY', '');
    this.epcApiEmail = config.get('EPC_API_EMAIL', '');
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PUBLIC: Get neighborhood insights for a property
  // ────────────────────────────────────────────────────────────────────────────
  async getNeighborhood(propertyId: string): Promise<NeighborhoodResult> {
    const cacheKey = `neighborhood:v2:${propertyId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return { ...JSON.parse(cached), cached: true };

    const property = await this.propertyRepo.findOne({ where: { id: propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const { lat, lng } = property as any;
    if (!lat || !lng) {
      // Fallback: geocode from address
      const geocoded = await this.geocodeAddress(
        [property.addressLine1, property.city, (property as any).postcode].filter(Boolean).join(', ')
      );
      if (!geocoded) {
        return this.buildFallbackNeighborhood();
      }
      (property as any).lat = geocoded.lat;
      (property as any).lng = geocoded.lng;
    }

    const pLat = (property as any).lat;
    const pLng = (property as any).lng;

    // Fetch POIs from all categories in parallel using Overpass API
    const [transport, schools, healthcare, shopping, leisure] = await Promise.all([
      this.fetchPois(pLat, pLng, 'transport', 1000),
      this.fetchPois(pLat, pLng, 'schools', 1500),
      this.fetchPois(pLat, pLng, 'healthcare', 2000),
      this.fetchPois(pLat, pLng, 'shopping', 1500),
      this.fetchPois(pLat, pLng, 'leisure', 1500),
    ]);

    // Calculate walk score (0-100) based on POI density
    const totalPois = transport.length + schools.length + healthcare.length + shopping.length + leisure.length;
    const walkScore = Math.min(100, Math.round(
      (transport.length * 12) + (schools.length * 8) + (healthcare.length * 10) +
      (shopping.length * 10) + (leisure.length * 6)
    ));

    // Build address context for AI
    const addressCtx = [property.addressLine1, property.city, (property as any).postcode].filter(Boolean).join(', ');

    // Synthesise a rich narrative using Azure OpenAI
    const summary = await this.synthesiseNarrative(addressCtx, { transport, schools, healthcare, shopping, leisure }, walkScore);

    const result: NeighborhoodResult = {
      summary,
      walkScore,
      categories: { transport, schools, healthcare, shopping, leisure },
      generatedAt: new Date().toISOString(),
      cached: false,
    };

    // Cache for 24 hours — POIs don't change frequently
    await this.redis.setex(cacheKey, 86400, JSON.stringify(result));
    return result;
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PUBLIC: Get EPC insights for a property
  // ────────────────────────────────────────────────────────────────────────────
  async getEpcInsights(propertyId: string): Promise<EpcInsightResult> {
    const cacheKey = `epc:v2:${propertyId}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return { ...JSON.parse(cached), cached: true };

    const property = await this.propertyRepo.findOne({ where: { id: propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const postcode = (property as any).postcode;
    const address = property.addressLine1;

    // Try to fetch from official UK EPC register
    let epcData: any = null;
    if (postcode && this.epcApiKey) {
      epcData = await this.fetchEpcData(postcode, address);
    }

    // Build the insight (using real data or smart fallback)
    const currentRating = epcData?.['current-energy-rating'] ?? (property as any).epcRating ?? 'D';
    const potentialRating = epcData?.['potential-energy-rating'] ?? this.getPotentialRating(currentRating);
    const currentScore = parseInt(epcData?.['current-energy-efficiency'] ?? '55', 10);
    const potentialScore = parseInt(epcData?.['potential-energy-efficiency'] ?? '69', 10);
    const co2 = epcData?.['co2-emissions-current'] ? `${epcData['co2-emissions-current']} tonnes/year` : undefined;
    const validUntil = epcData?.['lodgement-date']
      ? new Date(new Date(epcData['lodgement-date']).setFullYear(new Date(epcData['lodgement-date']).getFullYear() + 10)).toISOString().slice(0, 10)
      : undefined;

    // Generate Azure OpenAI narrative
    const insight = await this.synthesiseEpcInsight(
      [property.addressLine1, property.city, postcode].filter(Boolean).join(', '),
      currentRating, potentialRating, currentScore, potentialScore, epcData
    );

    const upgradeHint = EPC_UPGRADES[currentRating.toUpperCase()] ?? EPC_UPGRADES['D'];
    const recommendations = this.buildRecommendations(currentRating, potentialRating, epcData);

    const result: EpcInsightResult = {
      currentRating: currentRating.toUpperCase(),
      potentialRating: potentialRating.toUpperCase(),
      currentScore,
      potentialScore,
      insight,
      recommendations,
      savingEstimate: upgradeHint.saving,
      heatingType: epcData?.['main-fuel'] ?? epcData?.['hot-water-energy-source'] ?? 'Mains gas',
      glazingType: epcData?.['glazed-type'] ?? epcData?.['windows-description'] ?? 'Double glazed',
      co2Emissions: co2,
      validUntil,
      lodgementDate: epcData?.['lodgement-date'],
      cached: false,
    };

    // Cache for 7 days — EPC data rarely changes
    await this.redis.setex(cacheKey, 86400 * 7, JSON.stringify(result));
    return result;
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Overpass API query for POIs
  // ────────────────────────────────────────────────────────────────────────────
  private async fetchPois(lat: number, lng: number, category: keyof typeof POI_CATEGORIES, radiusM: number): Promise<NearbyPlace[]> {
    const tags = POI_CATEGORIES[category];
    const tagFilters = tags.map(t => `node[${t.tag}](around:${radiusM},${lat},${lng});`).join('\n');
    const query = `[out:json][timeout:15];\n(\n${tagFilters}\n);\nout body;`;

    try {
      const res = await fetch(this.overpassUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) return [];
      const data = await res.json() as any;

      return (data.elements ?? [])
        .filter((el: any) => el.lat && el.lon && (el.tags?.name))
        .map((el: any) => {
          const distM = this.haversineMeters(lat, lng, el.lat, el.lon);
          // Determine label
          let type = 'Point of Interest';
          for (const { tag, label } of tags) {
            const [key, val] = tag.split('=');
            if (el.tags?.[key] === val) { type = label; break; }
          }
          return {
            name: el.tags.name,
            category,
            type,
            distanceMeters: Math.round(distM),
            distanceMiles: (distM / 1609.34).toFixed(1),
            lat: el.lat,
            lng: el.lon,
          };
        })
        .sort((a: NearbyPlace, b: NearbyPlace) => a.distanceMeters - b.distanceMeters)
        .slice(0, 6); // Top 6 closest per category
    } catch (err) {
      this.logger.warn(`Overpass fetch failed for ${category}: ${err}`);
      return [];
    }
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Azure OpenAI — Neighborhood narrative synthesis
  // ────────────────────────────────────────────────────────────────────────────
  private async synthesiseNarrative(
    address: string,
    pois: { transport: NearbyPlace[]; schools: NearbyPlace[]; healthcare: NearbyPlace[]; shopping: NearbyPlace[]; leisure: NearbyPlace[] },
    walkScore: number,
  ): Promise<string> {
    try {
      const poiSummary = Object.entries(pois)
        .map(([cat, places]) => `${cat}: ${places.slice(0, 3).map(p => `${p.name} (${p.distanceMiles}mi)`).join(', ') || 'none found'}`)
        .join('\n');

      const result = await this.ai.chatCompletion([
        {
          role: 'system',
          content: `You are a professional UK property analyst. Write a concise, enthusiastic 2-3 sentence neighborhood summary for a property listing. Focus on the most impressive nearby amenities. Be specific about names and distances. Do not mention any ratings. Tone: premium estate agent.`,
        },
        {
          role: 'user',
          content: `Property: ${address}\nWalk Score: ${walkScore}/100\n\nNearby:\n${poiSummary}`,
        },
      ], { maxTokens: 180, temperature: 0.6, cacheTtlSeconds: 86400 });

      return result.content;
    } catch {
      return `This property is ideally located with excellent transport links, quality schools, and a wide range of local amenities within easy reach.`;
    }
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Azure OpenAI — EPC insight synthesis
  // ────────────────────────────────────────────────────────────────────────────
  private async synthesiseEpcInsight(
    address: string,
    current: string,
    potential: string,
    currentScore: number,
    potentialScore: number,
    epcData: any,
  ): Promise<string> {
    try {
      const upgradeHint = EPC_UPGRADES[current.toUpperCase()] ?? EPC_UPGRADES['D'];
      const context = epcData
        ? `Heating: ${epcData['main-fuel'] ?? 'gas'}, Walls: ${epcData['walls-description'] ?? 'unknown'}, Roof: ${epcData['roof-description'] ?? 'unknown'}`
        : `Based on typical ${current}-rated UK properties.`;

      const result = await this.ai.chatCompletion([
        {
          role: 'system',
          content: `You are a certified UK energy assessor. Write a concise, actionable 2-sentence EPC insight for a property buyer. Be specific about potential savings and improvements. Do not use bullet points. Tone: professional, helpful.`,
        },
        {
          role: 'user',
          content: `Property: ${address}\nCurrent EPC: ${current} (${currentScore}/100)\nPotential EPC: ${potential} (${potentialScore}/100)\nContext: ${context}\nEstimated saving from upgrades: ${upgradeHint.saving}/year`,
        },
      ], { maxTokens: 150, temperature: 0.4, cacheTtlSeconds: 86400 * 7 });

      return result.content;
    } catch {
      return `This property currently holds an EPC rating of ${current}. With targeted improvements such as ${EPC_UPGRADES[current.toUpperCase()]?.upgrade ?? 'insulation upgrades'}, it could reach a ${potential} rating, potentially saving ${EPC_UPGRADES[current.toUpperCase()]?.saving ?? 'hundreds'} per year on energy bills.`;
    }
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Fetch from UK EPC Open Data API
  // ────────────────────────────────────────────────────────────────────────────
  private async fetchEpcData(postcode: string, address: string): Promise<any> {
    try {
      const cleanPostcode = postcode.replace(/\s+/g, '+');
      const url = `${this.epcApiUrl}/domestic/search?postcode=${cleanPostcode}&size=5`;
      // EPC API uses HTTP Basic Auth: email (username) + API key (password)
      const credentials = Buffer.from(`${this.epcApiEmail}:${this.epcApiKey}`).toString('base64');
      const res = await fetch(url, {
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) return null;
      const data = await res.json() as any;
      const rows: any[] = data?.rows ?? [];

      // Find the best match by address similarity
      const normalizedAddress = address.toLowerCase().replace(/[^a-z0-9]/g, '');
      const match = rows.find(r =>
        r['address1']?.toLowerCase().replace(/[^a-z0-9]/g, '').includes(normalizedAddress.slice(0, 6))
      ) ?? rows[0]; // Fallback to first result

      return match ?? null;
    } catch (err) {
      this.logger.warn(`EPC API fetch failed: ${err}`);
      return null;
    }
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Geocode address using Nominatim
  // ────────────────────────────────────────────────────────────────────────────
  private async geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
    try {
      const encoded = encodeURIComponent(address);
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=1`, {
        headers: { 'User-Agent': this.config.get('OSM_USER_AGENT', 'NextRoof/1.0 (support@nextroof.co.uk)') },
        signal: AbortSignal.timeout(5000),
      });
      const data = await res.json() as any[];
      if (!data?.length) return null;
      return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
    } catch {
      return null;
    }
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Build EPC recommendations list
  // ────────────────────────────────────────────────────────────────────────────
  private buildRecommendations(current: string, potential: string, epcData: any): string[] {
    const recs = epcData?.recommendations ?? [];
    if (recs.length) {
      return recs.slice(0, 5).map((r: any) => r.improvement ?? r.recommendation ?? r);
    }
    // Smart fallback based on rating
    const fallbacks: Record<string, string[]> = {
      G: ['Install cavity wall insulation', 'Upgrade to modern condensing boiler', 'Add loft insulation (270mm)', 'Install double glazing throughout', 'Add programmable thermostat'],
      F: ['Add loft insulation (270mm)', 'Upgrade heating system', 'Install double glazing', 'Improve draught proofing'],
      E: ['Improve loft insulation', 'Install smart heating controls', 'Consider solar panels', 'Draught-proof windows and doors'],
      D: ['Install smart thermostat', 'Switch to LED lighting throughout', 'Consider solar PV panels', 'Improve hot water cylinder insulation'],
      C: ['Consider solar PV installation', 'Investigate heat pump eligibility', 'Install battery storage'],
      B: ['Install battery storage for solar', 'Consider EV charge point'],
      A: ['Your home is already very energy efficient — well done!'],
    };
    return fallbacks[current.toUpperCase()] ?? fallbacks['D'];
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Get potential EPC rating (one grade up)
  // ────────────────────────────────────────────────────────────────────────────
  private getPotentialRating(current: string): string {
    const ladder = ['G', 'F', 'E', 'D', 'C', 'B', 'A'];
    const idx = ladder.indexOf(current.toUpperCase());
    return idx < ladder.length - 1 ? ladder[idx + 1] : current.toUpperCase();
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Haversine distance in meters
  // ────────────────────────────────────────────────────────────────────────────
  private haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371000;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  // ────────────────────────────────────────────────────────────────────────────
  // PRIVATE: Fallback when no lat/lng available
  // ────────────────────────────────────────────────────────────────────────────
  private buildFallbackNeighborhood(): NeighborhoodResult {
    return {
      summary: 'Neighborhood details are currently being loaded. Please check back shortly.',
      walkScore: 0,
      categories: { transport: [], schools: [], healthcare: [], shopping: [], leisure: [] },
      generatedAt: new Date().toISOString(),
      cached: false,
    };
  }
}
