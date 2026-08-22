import { Injectable, Logger } from '@nestjs/common';
import { PropertiesService } from '../properties/properties.service';

@Injectable()
export class WidgetService {
  private readonly logger = new Logger(WidgetService.name);
  constructor(private readonly properties: PropertiesService) {}

  async getListings(
    agencyId: string,
    limit = 12,
    display: 'grid' | 'list' | 'map' = 'grid',
  ): Promise<any[]> {
    try {
      const result: any = await this.properties.search({
        agencyId,
        status: 'published',
        limit,
      } as any);

      const items: any[] = Array.isArray(result)
        ? result
        : (result?.properties ?? result?.results ?? []);

      return items
        .filter((i) => !agencyId || i.agencyId === agencyId)
        .slice(0, limit)
        .map((p) => ({
          id: p.id,
          title: p.title ?? [p.addressLine1, p.city].filter(Boolean).join(', '),
          address: [p.addressLine1, p.city, p.postcode].filter(Boolean).join(', '),
          price: p.price,
          listingType: p.listingType,
          bedrooms: p.bedrooms,
          bathrooms: p.bathrooms,
          propertyType: p.propertyType,
          imageUrl:
            p.thumbnailUrl ??
            p.imageUrl ??
            (Array.isArray(p.photos) ? p.photos[0] : undefined),
          url: `/properties/${p.id}`,
          display,
        }));
    } catch (e) {
      this.logger.warn(`Widget getListings error: ${e.message}`);
      return [];
    }
  }
}
