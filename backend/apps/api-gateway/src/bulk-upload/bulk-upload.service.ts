import { Injectable, Logger, BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { Readable } from 'stream';
import * as csv from 'csv-parser';
import { ConfigService } from '@nestjs/config';
import { PropertiesService } from '../properties/properties.service';
import { VALID_PROPERTY_TYPES } from '../common/constants/property-types';

const OLD_TO_NEW: Record<string, string> = {
  detached: 'house', 'semi-detached': 'house', terraced: 'townhouse',
  cottage: 'cottage', maisonette: 'maisonette',
};
const VALID_LISTING_TYPES = ['rent', 'sale'];

const HEADER_MAPPINGS: Record<string, string> = {
  'bedrooms': 'bedrooms', 'beds': 'bedrooms', 'bed': 'bedrooms', 'number_of_bedrooms': 'bedrooms',
  'bathrooms': 'bathrooms', 'baths': 'bathrooms', 'bath': 'bathrooms',
  'property_type': 'propertyType', 'type': 'propertyType', 'prop_type': 'propertyType',
  'address_line_1': 'addressLine1', 'address1': 'addressLine1', 'address_line1': 'addressLine1', 'address': 'addressLine1',
  'address_line_2': 'addressLine2', 'address2': 'addressLine2',
  'city': 'city', 'town': 'city', 'locality': 'city',
  'county': 'county',
  'postcode': 'postcode', 'post_code': 'postcode', 'postal_code': 'postcode', 'zip': 'postcode',
  'price': 'price', 'rent': 'price', 'asking_price': 'price', 'monthly_rent': 'price',
  'listing_type': 'listingType', 'type_of_listing': 'listingType', 'listing': 'listingType',
  'description': 'description', 'desc': 'description',
  'features': 'features', 'amenities': 'features',
  'photos': 'photos', 'images': 'photos', 'photo_urls': 'photos',
  'receptions': 'receptions', 'reception_rooms': 'receptions',
  'country': 'country',
};

export interface ParsedProperty {
  addressLine1: string;
  addressLine2?: string;
  city: string;
  county?: string;
  postcode: string;
  country: string;
  propertyType: string;
  bedrooms: number;
  bathrooms: number;
  receptions?: number;
  price: number;
  listingType: string;
  description?: string;
  features: string[];
  photos: string[];
  errors: string[];
  warnings?: string[];
  valid: boolean;
  lineNumber: number;
}

export interface ImportResult {
  total: number;
  imported: number;
  failed: number;
  errors: ParsedProperty[];
  importedIds: string[];
}

@Injectable()
export class BulkUploadService {
  private readonly logger = new Logger(BulkUploadService.name);

  constructor(
    @Inject(PropertiesService) private readonly propertiesService: PropertiesService,
    private readonly config: ConfigService,
  ) {}

  // ── Parse CSV Buffer ───────────────────────────────────────
  async parseCSV(buffer: Buffer): Promise<ParsedProperty[]> {
    const results: ParsedProperty[] = [];
    let lineNumber = 0;

    return new Promise((resolve, reject) => {
      const stream = Readable.from(buffer.toString());
      stream
        .pipe(csv({
          mapHeaders: ({ header }) => this.normaliseHeader(header),
          mapValues: ({ value }) => value?.trim(),
        }))
        .on('data', (row) => {
          lineNumber++;
          results.push(this.mapRowToProperty(row, lineNumber));
        })
        .on('end', () => resolve(results))
        .on('error', (err) => reject(new BadRequestException(`CSV parse error: ${err.message}`)));
    });
  }

  // ── Parse Excel Buffer ─────────────────────────────────────
  async parseExcel(buffer: Buffer): Promise<ParsedProperty[]> {
    try {
      const XLSX = await import('xlsx');
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });

      return data.map((row: any[], i) => {
        const headers = data[0];
        const rowObj: Record<string, any> = {};
        row.forEach((cell, j) => {
          rowObj[headers[j]] = cell;
        });
        const normalised: Record<string, string> = {};
        for (const [key, value] of Object.entries(rowObj)) {
          normalised[this.normaliseHeader(String(key))] = String(value || '');
        }
        return this.mapRowToProperty(normalised, i + 1);
      });
    } catch (error) {
      throw new BadRequestException(`Excel parse error: ${error.message}`);
    }
  }

  // ── Validate and Map Row ───────────────────────────────────
  private mapRowToProperty(row: Record<string, string>, lineNumber: number): ParsedProperty {
    const errors: string[] = [];

    // Required field validation
    if (!row.addressLine1?.trim()) errors.push('Address is required');
    if (!row.postcode?.trim()) errors.push('Postcode is required');
    if (!row.price || isNaN(parseFloat(row.price)) || parseFloat(row.price) <= 0) {
      errors.push('Valid price is required');
    }
    if (!row.bedrooms || isNaN(parseInt(row.bedrooms)) || parseInt(row.bedrooms) < 0) {
      errors.push('Valid bedroom count is required');
    }

    // Property type validation (map old values to new unified types)
    const rawType = row.propertyType?.toLowerCase().trim() || '';
    const propertyType = OLD_TO_NEW[rawType] || rawType || 'flat';
    if (row.propertyType && !VALID_PROPERTY_TYPES.includes(propertyType)) {
      errors.push(`Invalid property type: ${row.propertyType}. Valid types: ${VALID_PROPERTY_TYPES.join(', ')}`);
    }

    // Listing type validation
    const listingType = row.listingType?.toLowerCase().trim() || 'rent';
    if (row.listingType && !VALID_LISTING_TYPES.includes(listingType)) {
      errors.push(`Invalid listing type: ${row.listingType}. Valid types: ${VALID_LISTING_TYPES.join(', ')}`);
    }

    // Bathroom validation
    const bathrooms = parseInt(row.bathrooms) || 1;
    if (row.bathrooms && (isNaN(bathrooms) || bathrooms < 0)) {
      errors.push('Invalid bathroom count');
    }

    return {
      addressLine1: row.addressLine1?.trim() || '',
      addressLine2: row.addressLine2?.trim(),
      city: row.city?.trim() || '',
      county: row.county?.trim(),
      postcode: row.postcode?.trim().toUpperCase() || '',
      country: row.country?.trim().toUpperCase() || 'GB',
      propertyType,
      bedrooms: parseInt(row.bedrooms) || 1,
      bathrooms,
      receptions: parseInt(row.receptions) || undefined,
      price: parseFloat(row.price) || 0,
      listingType,
      description: row.description?.trim(),
      features: row.features ? row.features.split(',').map(f => f.trim()).filter(Boolean) : [],
      photos: row.photos ? row.photos.split(',').map(p => p.trim()).filter(Boolean) : [],
      errors,
      valid: errors.length === 0,
      lineNumber,
    };
  }

  // ── Bulk Import ─────────────────────────────────────────────
  async bulkImport(agencyId: string, properties: any[]): Promise<{ imported: number; failed: number; errors: string[] }> {
    let imported = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const p of properties) {
      const addressLine1 = p.address ?? p.addressLine1 ?? p.line1;
      const postcode = p.postcode;
      const price = p.price;
      const bedrooms = p.bedrooms;

      if (!addressLine1?.toString().trim()) {
        failed++;
        errors.push(`Missing address for a property row`);
        continue;
      }
      if (!postcode?.toString().trim()) {
        failed++;
        errors.push(`Missing postcode for "${addressLine1}"`);
        continue;
      }
      if (price === undefined || price === null || isNaN(parseFloat(price)) || parseFloat(price) <= 0) {
        failed++;
        errors.push(`Invalid price for "${addressLine1}"`);
        continue;
      }
      if (bedrooms === undefined || bedrooms === null || isNaN(parseInt(bedrooms)) || parseInt(bedrooms) < 0) {
        failed++;
        errors.push(`Invalid bedroom count for "${addressLine1}"`);
        continue;
      }

      const rawListingType = (p.listingType || 'sale').toString().toLowerCase();
      const listingType: 'lettings' | 'rental' | 'rent' | 'sale' | 'commercial' =
        rawListingType === 'rent' || rawListingType === 'rental' || rawListingType === 'lettings'
          ? 'rental'
          : rawListingType === 'commercial'
            ? 'commercial'
            : 'sale';
      const countryCode = (p.country || 'GB').toString().toUpperCase().slice(0, 2) || 'GB';
      const currency = countryCode === 'US' ? 'USD' : countryCode === 'IE' ? 'EUR' : 'GBP';

      const dto = {
        listingType,
        propertyType: p.propertyType,
        bedrooms: parseInt(bedrooms),
        bathrooms: p.bathrooms !== undefined ? parseInt(p.bathrooms) : 1,
        price: parseFloat(price),
        currency,
        addressLine1: addressLine1.toString().trim(),
        addressLine2: p.addressLine2,
        city: p.city || '',
        postcode: postcode.toString().trim().toUpperCase(),
        countryCode,
        lat: p.lat || 0,
        lon: p.lon || 0,
        agentId: agencyId,
        regionCode: countryCode,
        description: p.description,
        features: p.features,
        photos: p.photos,
        status: 'draft',
      };

      // Geocode if lat/lng not provided
      if (!dto.lat || !dto.lon) {
        try {
          const fullAddress = [dto.addressLine1, dto.city, dto.postcode, dto.countryCode].filter(Boolean).join(', ');
          const geoUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(fullAddress)}&limit=1&countrycodes=gb,ng,gh,ke,za,us`;
          const geoRes = await fetch(geoUrl, { headers: { 'User-Agent': 'NextRoof/1.0' } });
          const geoData = await geoRes.json() as Array<{ lat: string; lon: string }>;
          if (geoData.length) {
            dto.lat = parseFloat(geoData[0].lat);
            dto.lon = parseFloat(geoData[0].lon);
          }
        } catch { /* geocoding failed, keep 0,0 */ }
      }

      try {
        await this.propertiesService.createProperty(dto, agencyId);
        imported++;
      } catch (err: any) {
        failed++;
        errors.push(`Failed to import "${addressLine1}": ${err?.message ?? 'unknown error'}`);
        this.logger.error(`Bulk import failed for "${addressLine1}": ${err.stack}`);
      }
    }

    return { imported, failed, errors };
  }

  // ── Normalise Header ───────────────────────────────────────
  private normaliseHeader(header: string): string {
    const normalised = header.toLowerCase().trim().replace(/[\s-]+/g, '_');
    return HEADER_MAPPINGS[normalised] || normalised;
  }

  // ── Generate CSV Template ──────────────────────────────────
  getTemplate(): string {
    return [
      'address_line_1,address_line_2,city,county,postcode,country,property_type,bedrooms,bathrooms,receptions,price,listing_type,description,features,photos',
      '123 Example Street,Apt 4,London,Greater London,SW1A 1AA,GB,flat,2,1,1,1500,rent,"Spacious 2 bed flat in central London","parking,garden,ensuite","https://example.com/photo1.jpg,https://example.com/photo2.jpg"',
      '456 Oak Road,Manchester,Greater Manchester,M1 1AA,GB,semi-detached,3,2,1,250000,sale,"Family home with large garden","garage,driveway,fireplace","https://example.com/photo3.jpg"',
    ].join('\n');
  }
}
