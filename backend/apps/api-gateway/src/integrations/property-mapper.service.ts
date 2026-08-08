import { Injectable, Logger } from '@nestjs/common';
import { Property } from '../common/entities/entities';
import { PropertyMapping } from './adapters/base.adapter';

@Injectable()
export class PropertyMapperService {
  private readonly logger = new Logger(PropertyMapperService.name);

  mapToGeneric(property: Property): PropertyMapping {
    return {
      externalId: property.externalRef,
      title: this.buildTitle(property),
      description: property.aiDescription ?? property.description ?? '',
      propertyType: property.propertyType,
      listingType: property.listingType,
      price: Number(property.price),
      currency: property.currency,
      bedrooms: property.bedrooms,
      bathrooms: Math.floor(property.bathrooms),
      address: {
        line1: property.addressLine1,
        line2: property.addressLine2,
        city: property.city,
        postcode: property.postcode,
        country: property.countryCode,
      },
      features: property.features ?? [],
      images: [],
      floorPlanUrl: property.metadata?.floorPlanUrl as string | undefined,
      epcRating: property.epcRating,
      sqm: property.sqm,
      yearBuilt: property.yearBuilt,
      latitude: (property.geoPoint as any)?.coordinates?.[1],
      longitude: (property.geoPoint as any)?.coordinates?.[0],
      virtualTourUrl: property.virtualTourUrl,
    };
  }

  mapToRightmove(property: Property): Record<string, any> {
    return {
      '@_xmlns:xsi': 'http://www.w3.org/2001/XMLSchema-instance',
      '@_xmlns:xsd': 'http://www.w3.org/2001/XMLSchema',
      branchId: property.metadata?.rightmoveBranchId ?? '',
      property: {
        '@_id': property.externalRef,
        publishingStatus: property.status === 'published' ? 'Live' : 'Draft',
        address: {
          line1: property.addressLine1,
          line2: property.addressLine2,
          town: property.city,
          postcode: property.postcode,
          country: this.mapCountryCode(property.countryCode),
          latitude: (property.geoPoint as any)?.coordinates?.[1],
          longitude: (property.geoPoint as any)?.coordinates?.[0],
        },
        propertyType: this.mapPropertyTypeRightmove(property.propertyType),
        letType: property.listingType === 'let' ? 'Lettings' : 'Residential',
        price: Number(property.price),
        description: this.sanitizeDescription(property.aiDescription ?? property.description ?? ''),
        bedrooms: property.bedrooms,
        bathrooms: Math.floor(property.bathrooms),
        receptionRooms: property.metadata?.receptionRooms ?? (property.bedrooms > 0 ? 1 : 0),
        squareFeet: property.sqm ? Math.round(property.sqm * 10.7639) : undefined,
        features: {
          feature: property.features ?? [],
        },
        images: {
          image: (property.metadata?.images as any[])?.map((img, i) => ({
            '@_url': img.url,
            '@_caption': img.caption ?? '',
            '@_order': (i + 1).toString(),
          })) ?? [],
        },
        floorplan: property.metadata?.floorPlanUrl
          ? { '@_url': property.metadata.floorPlanUrl }
          : undefined,
        epc: {
          rating: property.epcRating ?? '',
        },
        virtualTour: property.virtualTourUrl
          ? { '@_url': property.virtualTourUrl }
          : undefined,
      },
    };
  }

  mapToZoopla(property: Property): Record<string, any> {
    return {
      listing: {
        listing_id: property.externalRef,
        status: property.status === 'published' ? 'active' : 'inactive',
        agent_reference: property.metadata?.zooplaAgentRef ?? '',
        address: {
          address_line_1: property.addressLine1,
          address_line_2: property.addressLine2,
          town: property.city,
          postcode: property.postcode,
          country: this.mapCountryCodeZoopla(property.countryCode),
          latitude: (property.geoPoint as any)?.coordinates?.[1],
          longitude: (property.geoPoint as any)?.coordinates?.[0],
        },
        property_type: this.mapPropertyTypeZoopla(property.propertyType),
        listing_type: property.listingType === 'let' ? 'to_rent' : 'for_sale',
        price: Number(property.price),
        currency: property.currency,
        description: this.sanitizeDescription(property.aiDescription ?? property.description ?? ''),
        num_bedrooms: property.bedrooms,
        num_bathrooms: Math.floor(property.bathrooms),
        num_reception_rooms: property.metadata?.receptionRooms ?? 1,
        square_footage: property.sqm ? Math.round(property.sqm * 10.7639) : undefined,
        features: property.features ?? [],
        images: {
          image: (property.metadata?.images as any[])?.map((img, i) => ({
            url: img.url,
            caption: img.caption ?? '',
            ordering: i + 1,
          })) ?? [],
        },
        floor_plan: property.metadata?.floorPlanUrl
          ? { url: property.metadata.floorPlanUrl }
          : undefined,
        epc: {
          rating: property.epcRating ?? '',
        },
        virtual_tour: property.virtualTourUrl
          ? { url: property.virtualTourUrl }
          : undefined,
      },
    };
  }

  mapToOnTheMarket(property: Property): Record<string, any> {
    return {
      property: {
        reference: property.externalRef,
        status: property.status === 'published' ? 'live' : 'draft',
        branch: property.metadata?.otmBranchId ?? '',
        address: {
          line1: property.addressLine1,
          line2: property.addressLine2,
          town: property.city,
          postcode: property.postcode,
          country: this.mapCountryCode(property.countryCode),
          latitude: (property.geoPoint as any)?.coordinates?.[1],
          longitude: (property.geoPoint as any)?.coordinates?.[0],
        },
        type: this.mapPropertyTypeOTM(property.propertyType),
        category: property.listingType === 'let' ? 'lettings' : 'residential',
        price: Number(property.price),
        currency: property.currency,
        description: this.sanitizeDescription(property.aiDescription ?? property.description ?? ''),
        bedrooms: property.bedrooms,
        bathrooms: Math.floor(property.bathrooms),
        receptions: property.metadata?.receptionRooms ?? 1,
        sqm: property.sqm,
        features: property.features ?? [],
        media: {
          photos: {
            photo: (property.metadata?.images as any[])?.map(img => ({
              url: img.url,
              caption: img.caption ?? '',
            })) ?? [],
          },
          floorplans: property.metadata?.floorPlanUrl
            ? { floorplan: [{ url: property.metadata.floorPlanUrl }] }
            : undefined,
          virtualTours: property.virtualTourUrl
            ? { virtualTour: [{ url: property.virtualTourUrl }] }
            : undefined,
        },
        epc: {
          current: property.epcRating ?? '',
        },
      },
    };
  }

  mapFromExternal(data: Record<string, any>, integrationId: string): Partial<Property> {
    const address = data.address ?? {};
    const geoPoint = data.latitude && data.longitude
      ? { type: 'Point', coordinates: [data.longitude, data.latitude] }
      : undefined;

    return {
      addressLine1: address.line1 ?? address.address_line_1 ?? '',
      addressLine2: address.line2 ?? address.address_line_2 ?? undefined,
      city: address.town ?? address.city ?? '',
      postcode: address.postcode ?? '',
      geoPoint,
      price: data.price ?? 0,
      bedrooms: data.bedrooms ?? data.num_bedrooms ?? 0,
      bathrooms: data.bathrooms ?? data.num_bathrooms ?? 0,
      description: data.description ?? '',
      features: data.features ?? [],
      epcRating: data.epc?.rating ?? data.epcRating ?? undefined,
      sqm: data.sqm ?? data.square_footage
        ? Math.round((data.square_footage ?? data.sqm) * (data.square_footage ? 0.0929 : 1))
        : undefined,
      metadata: {
        ...data.metadata,
        externalData: data,
        lastSyncedAt: new Date().toISOString(),
        syncedFrom: integrationId,
      },
    };
  }

  private buildTitle(property: Property): string {
    const parts: string[] = [];
    if (property.bedrooms > 0) {
      parts.push(`${property.bedrooms} bed`);
    }
    parts.push(property.propertyType);
    if (property.listingType === 'let') {
      parts.push('to let');
    } else {
      parts.push('for sale');
    }
    parts.push(`in ${property.city}`);
    return parts.join(' ');
  }

  private sanitizeDescription(text: string): string {
    return text
      .replace(/<[^>]*>/g, '')
      .replace(/\r\n/g, '\n')
      .substring(0, 4000);
  }

  private mapCountryCode(code: string): string {
    const map: Record<string, string> = { GB: 'United Kingdom', IE: 'Ireland', US: 'United States' };
    return map[code] ?? code;
  }

  private mapCountryCodeZoopla(code: string): string {
    const map: Record<string, string> = { GB: 'uk', IE: 'ie', US: 'us' };
    return map[code] ?? code.toLowerCase();
  }

  private mapPropertyTypeRightmove(type: string): string {
    const map: Record<string, string> = {
      house: 'Detached', semi_detached: 'Semi-Detached', terraced: 'Terraced',
      flat: 'Flat', apartment: 'Flat', bungalow: 'Bungalow', cottage: 'Cottage',
      maisonette: 'Maisonette', studio: 'Studio', end_terrace: 'End of Terrace',
    };
    return map[type.toLowerCase()] ?? type;
  }

  private mapPropertyTypeZoopla(type: string): string {
    const map: Record<string, string> = {
      house: 'detached_house', semi_detached: 'semi_detached_house',
      terraced: 'terraced_house', flat: 'flat', apartment: 'flat',
      bungalow: 'bungalow', cottage: 'cottage', studio: 'studio',
    };
    return map[type.toLowerCase()] ?? type;
  }

  private mapPropertyTypeOTM(type: string): string {
    const map: Record<string, string> = {
      house: 'house', semi_detached: 'semi-detached', terraced: 'terraced',
      flat: 'flat', apartment: 'flat', bungalow: 'bungalow', cottage: 'cottage',
      studio: 'studio', end_terrace: 'end-of-terrace',
    };
    return map[type.toLowerCase()] ?? type;
  }
}
