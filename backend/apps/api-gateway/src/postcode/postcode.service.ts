import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { Redis } from 'ioredis';
import { InjectRedis } from '@nestjs-modules/ioredis';

export interface AddressResult {
  uprn?: string;
  line1: string;
  line2?: string;
  line3?: string;
  town: string;
  county?: string;
  postcode: string;
  country: string;
  latitude?: number;
  longitude?: number;
  organisation?: string;
  department?: string;
}

export interface PropertyDetails {
  uprn: string;
  address: string;
  propertyType: string;
  bedrooms?: number;
  bathrooms?: number;
  receptions?: number;
  squareFootage?: number;
  yearBuilt?: string;
  epcRating?: string;
  councilTaxBand?: string;
  latitude?: number;
  longitude?: number;
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

@Injectable()
export class PostcodeService {
  private readonly logger = new Logger(PostcodeService.name);
  private readonly IDEAL_POSTCODES_KEY = process.env.IDEAL_POSTCODES_API_KEY;
  private readonly OS_API_KEY = process.env.OS_DATA_API_KEY;

  constructor(
    private readonly http: HttpService,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  // ── UK Postcode Lookup ─────────────────────────────────────
  async lookupUK(postcode: string): Promise<AddressResult[]> {
    const normalised = this.normalisePostcode(postcode);
    const cacheKey = `postcode:uk:${normalised}`;

    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      // Try Ideal Postcodes API first
      if (this.IDEAL_POSTCODES_KEY) {
        const results = await this.lookupIdealPostcodes(normalised);
        if (results.length > 0) {
          await this.redis.set(cacheKey, JSON.stringify(results), 'EX', 86400);
          return results;
        }
      }

      // Fallback to postcodes.io (free, no key required)
      const results = await this.lookupPostcodesIO(normalised);
      await this.redis.set(cacheKey, JSON.stringify(results), 'EX', 86400);
      return results;
    } catch (error) {
      this.logger.error(`Postcode lookup failed for ${normalised}: ${error.message}`);
      return [];
    }
  }

  private async lookupIdealPostcodes(postcode: string): Promise<AddressResult[]> {
    const r = await firstValueFrom(
      this.http.get(`https://api.ideal-postcodes.co.uk/postcodes/${encodeURIComponent(postcode)}`, {
        headers: { Authorization: `api ${this.IDEAL_POSTCODES_KEY}` },
      }),
    );

    return (r.data?.result ?? []).map((item: any) => ({
      uprn: item?.result?.uprn?.toString(),
      line1: item?.result?.line_1 || '',
      line2: item?.result?.line_2,
      line3: item?.result?.line_3,
      town: item?.result?.town || '',
      county: item?.result?.county,
      postcode: item?.result?.postcode || postcode,
      country: 'GB',
      latitude: parseFloat(item?.result?.latitude),
      longitude: parseFloat(item?.result?.longitude),
    }));
  }

  private async lookupPostcodesIO(postcode: string): Promise<AddressResult[]> {
    const fetchKind = async (kind: 'postcodes' | 'outcodes') => {
      const r = await firstValueFrom(
        this.http.get(`https://api.postcodes.io/${kind}/${encodeURIComponent(postcode)}`),
      );
      return r.data?.result ?? null;
    };

    // Full postcodes resolve via /postcodes; bare outcodes (e.g. "SE1") only
    // resolve via /outcodes — fall back so district-level imports still geocode.
    let data: any = null;
    try {
      data = await fetchKind('postcodes');
    } catch {
      try {
        data = await fetchKind('outcodes');
      } catch {
        return [];
      }
    }
    if (!data) return [];

    return [{
      line1: '',
      town: data.admin_district || '',
      county: data.admin_county,
      postcode: data.postcode || postcode,
      country: 'GB',
      latitude: data.latitude,
      longitude: data.longitude,
    }];
  }

  // ── UPRN Lookup (UK Unique Property Reference Number) ──────
  async lookupByUPRN(uprn: string): Promise<PropertyDetails | null> {
    const cacheKey = `postcode:uprn:${uprn}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      // Try Ordnance Survey Places API
      if (this.OS_API_KEY) {
        const r = await firstValueFrom(
          this.http.get(`https://api.os.uk/search/places/v1/uprn?query=${uprn}&key=${this.OS_API_KEY}`),
        );

        const item = r.data?.results?.[0];
        if (item) {
          const details: PropertyDetails = {
            uprn,
            address: item.DPA?.ADDRESS || '',
            propertyType: this.mapOSPropertyType(item.DPA?.CLASSIFICATION_CODE),
            bedrooms: item.DPA?.BLPU?.ADDRESSABLE_OBJECT_FLAG === 'Y' ? undefined : undefined,
            latitude: parseFloat(item.DPA?.LATITUDE),
            longitude: parseFloat(item.DPA?.LONGITUDE),
          };
          await this.redis.set(cacheKey, JSON.stringify(details), 'EX', 86400);
          return details;
        }
      }

      // Fallback: return minimal details from UPRN
      return { uprn, address: '', propertyType: 'unknown' };
    } catch (error) {
      this.logger.error(`UPRN lookup failed for ${uprn}: ${error.message}`);
      return null;
    }
  }

  // ── Geocoding (Address → Coordinates) ──────────────────────
  async geocode(address: string): Promise<Coordinates | null> {
    try {
      const r = await firstValueFrom(
        this.http.get(`https://api.postcodes.io/postcodes/${encodeURIComponent(address)}`),
      );
      const data = r.data?.result;
      if (data) {
        return { latitude: data.latitude, longitude: data.longitude };
      }
    } catch (error) {
      this.logger.warn(`Postcodes.io geocode failed for ${address}: ${error.message}`);
    }
    return null;
  }

  // ── Reverse Geocode (Coordinates → Address) ────────────────
  async reverseGeocode(lat: number, lng: number): Promise<AddressResult | null> {
    try {
      const r = await firstValueFrom(
        this.http.get(`https://api.postcodes.io/postcodes/${lat},${lng}`),
      );
      const data = r.data?.result;
      if (data) {
        return {
          line1: data.admin_district || '',
          town: data.admin_district || '',
          county: data.admin_county || '',
          postcode: data.postcode,
          country: 'GB',
          latitude: data.latitude,
          longitude: data.longitude,
        };
      }
    } catch (error) {
      this.logger.warn(`Postcodes.io reverse geocode failed: ${error.message}`);
    }
    return null;
  }

  // ── OSRM Commute Time (free, no API key) ───────────────────
  async commuteTime(
    originLat: number,
    originLng: number,
    destLat: number,
    destLng: number,
    profile: 'driving' | 'walking' | 'cycling' = 'driving',
  ): Promise<{ durationSec: number; distanceMeters: number; durationText: string } | null> {
    const cacheKey = `commute:${profile}:${originLat},${originLng}:${destLat},${destLng}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    try {
      const osrmProfile = profile === 'cycling' ? 'bike' : profile;
      const url = `https://router.project-osrm.org/route/v1/${osrmProfile}/${originLng},${originLat};${destLng},${destLat}?overview=false`;
      const r = await firstValueFrom(this.http.get(url));
      const route = r.data?.routes?.[0];
      if (!route) return null;

      const result = {
        durationSec: Math.round(route.duration),
        distanceMeters: Math.round(route.distance),
        durationText: this.formatDuration(route.duration),
      };

      await this.redis.set(cacheKey, JSON.stringify(result), 'EX', 86400);
      return result;
    } catch (error) {
      this.logger.warn(`OSRM commute failed: ${error.message}`);
      return null;
    }
  }

  private formatDuration(seconds: number): string {
    const mins = Math.round(seconds / 60);
    if (mins < 60) return `${mins} min`;
    const hrs = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return remainMins > 0 ? `${hrs}h ${remainMins}m` : `${hrs}h`;
  }

  // ── International Postcode Lookup ──────────────────────────
  async lookupInternational(postcode: string, country: string): Promise<AddressResult[]> {
    const cacheKey = `postcode:${country}:${postcode}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) return JSON.parse(cached);

    let results: AddressResult[] = [];

    switch (country) {
      case 'NG':
        results = await this.lookupNigeria(postcode);
        break;
      case 'GH':
        results = await this.lookupGhana(postcode);
        break;
      case 'KE':
        results = await this.lookupKenya(postcode);
        break;
      case 'ZA':
        results = await this.lookupSouthAfrica(postcode);
        break;
      case 'AE':
        results = await this.lookupUAE(postcode);
        break;
      default:
        results = await this.lookupUK(postcode);
    }

    await this.redis.set(cacheKey, JSON.stringify(results), 'EX', 86400);
    return results;
  }

  private async lookupNigeria(postcode: string): Promise<AddressResult[]> {
    // NIPOST postcode database
    // Nigeria uses 6-digit postcodes
    return [{
      line1: '',
      town: '',
      postcode,
      country: 'NG',
    }];
  }

  private async lookupGhana(postcode: string): Promise<AddressResult[]> {
    return [{
      line1: '',
      town: '',
      postcode,
      country: 'GH',
    }];
  }

  private async lookupKenya(postcode: string): Promise<AddressResult[]> {
    return [{
      line1: '',
      town: '',
      postcode,
      country: 'KE',
    }];
  }

  private async lookupSouthAfrica(postcode: string): Promise<AddressResult[]> {
    // South African postal codes (4 digits)
    return [{
      line1: '',
      town: '',
      postcode,
      country: 'ZA',
    }];
  }

  private async lookupUAE(postcode: string): Promise<AddressResult[]> {
    // UAE uses P.O. Box format
    return [{
      line1: '',
      town: '',
      postcode,
      country: 'AE',
    }];
  }

  // ── Helpers ────────────────────────────────────────────────
  private normalisePostcode(postcode: string): string {
    return postcode.toUpperCase().replace(/\s+/g, '').replace(/^(.+)(.+)$/, '$1 $2').trim();
  }

  private mapOSPropertyType(code: string): string {
    const mapping: Record<string, string> = {
      'CD': 'detached',
      'CS': 'semi-detached',
      'CT': 'terraced',
      'CF': 'flat',
      'CB': 'bungalow',
    };
    return mapping[code] || 'house';
  }

  private getComponent(components: any[], type: string): string {
    return components?.find(c => c.types.includes(type))?.long_name || '';
  }
}
