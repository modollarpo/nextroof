import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { OnEvent } from '@nestjs/event-emitter';
import { NotificationsService } from '../notifications/notifications.service';

interface MatchEvent {
  propertyId: string;
  postcode?: string;
  listingType?: string;
  price?: number;
  bedrooms?: number;
}

@Injectable()
export class SavedSearchNotifierService {
  private readonly logger = new Logger(SavedSearchNotifierService.name);

  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly notifications: NotificationsService,
  ) {}

  @OnEvent('portal.saved_search.match_check')
  async handleMatch(event: MatchEvent): Promise<void> {
    if (!event?.postcode) return;

    const postcode = (event.postcode || '').toUpperCase().replace(/\s+/g, '');
    const listingType = event.listingType ?? null;
    const price = event.price != null ? Number(event.price) : null;
    const beds = event.bedrooms != null ? Number(event.bedrooms) : null;

    let rows: Array<{ id: string; userId: string; filters: Record<string, any> }>;
    try {
      rows = await this.ds.query(
        `SELECT id, "userId", filters
         FROM portal.saved_searches
         WHERE "isActive" = true
           AND COALESCE("alertFrequency", 'instant') = 'instant'
           AND (filters->>'postcode' IS NULL OR NULLIF(filters->>'postcode','') IS NULL
                OR $1 LIKE REPLACE(UPPER(filters->>'postcode'), ' ', '') || '%')
           AND ($2 IS NULL OR filters->>'listingType' IS NULL OR NULLIF(filters->>'listingType','') IS NULL
                OR filters->>'listingType' = $2)
           AND ($3 IS NULL OR filters->>'minBeds' IS NULL OR NULLIF(filters->>'minBeds','') IS NULL
                OR (filters->>'minBeds')::int <= $3)
           AND ($3 IS NULL OR filters->>'maxBeds' IS NULL OR NULLIF(filters->>'maxBeds','') IS NULL
                OR (filters->>'maxBeds')::int >= $3)
           AND ($4 IS NULL OR filters->>'minPrice' IS NULL OR NULLIF(filters->>'minPrice','') IS NULL
                OR (filters->>'minPrice')::numeric <= $4)
           AND ($4 IS NULL OR filters->>'maxPrice' IS NULL OR NULLIF(filters->>'maxPrice','') IS NULL
                OR (filters->>'maxPrice')::numeric >= $4)`,
        [postcode, listingType, beds, price],
      );
    } catch (err) {
      this.logger.warn(`saved-search match query failed: ${(err as Error).message}`);
      return;
    }

    if (!rows.length) return;

    await Promise.allSettled(
      rows.map((row) =>
        this.notifications.send({
          userId: row.userId,
          type: 'saved_search_match',
          title: 'New property matches your saved search',
          body: `A ${event.listingType || 'property'} in ${event.postcode} at £${Number(
            event.price || 0,
          ).toLocaleString()} matches your saved search.`,
          data: {
            propertyId: event.propertyId,
            postcode: event.postcode,
            price: event.price,
            listingType: event.listingType,
          },
          channels: ['email', 'inapp'],
        }),
      ),
    );
  }
}
