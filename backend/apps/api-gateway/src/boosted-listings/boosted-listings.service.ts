import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { DataSource } from 'typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { KafkaProducerService } from '../kafka/kafka-producer.service';

export const BOOST_PRICES: Record<string, { daily: number; weekly: number; monthly: number; currency: string }> = {
  GB: { daily: 9.99,  weekly: 49.99,  monthly: 149.99, currency: 'GBP' },
  NG: { daily: 4999,  weekly: 24999,  monthly: 74999,  currency: 'NGN' },
  GH: { daily: 59,    weekly: 299,    monthly: 899,    currency: 'GHS' },
  KE: { daily: 499,   weekly: 2499,   monthly: 7499,   currency: 'KES' },
  ZA: { daily: 149,   weekly: 749,    monthly: 2249,   currency: 'ZAR' },
  AE: { daily: 39,    weekly: 199,    monthly: 599,    currency: 'AED' },
};

@Injectable()
export class BoostedListingsService {
  private readonly logger = new Logger(BoostedListingsService.name);

  constructor(
    @InjectRedis()       private redis:      Redis,
    @InjectDataSource()  private dataSource: DataSource,
    private kafka: KafkaProducerService,
  ) {}

  async createBoost(params: {
    propertyId: string; agencyId: string; boostType: 'featured' | 'premium' | 'spotlight';
    duration:   'daily' | 'weekly' | 'monthly'; regionCode?: string;
  }): Promise<any> {
    const { propertyId, agencyId, boostType, duration, regionCode = 'GB' } = params;
    const prices = BOOST_PRICES[regionCode] ?? BOOST_PRICES.GB;
    const price  = prices[duration];
    const days   = duration === 'daily' ? 1 : duration === 'weekly' ? 7 : 30;
    const endDate = new Date(Date.now() + days * 86400000);

    const rows = await this.dataSource.query(
      `INSERT INTO properties.boosted_listings
         ("propertyId","agencyId","boostType","startDate","endDate","dailyBudget",status)
       VALUES ($1,$2,$3,NOW(),$4,$5,'active')
       RETURNING *`,
      [propertyId, agencyId, boostType, endDate, price / days],
    ).catch(() => []);

    if (!rows.length) throw new BadRequestException('Could not create boost');
    const boost = rows[0];

    // Cache for fast lookup during property search
    await this.redis.setex(
      `boost:property:${propertyId}`,
      days * 86400,
      JSON.stringify({ boostId: boost.id, boostType, endDate: endDate.toISOString() }),
    );

    await this.kafka.emit('listing.boost.created', {
      boostId: boost.id, propertyId, agencyId, boostType, duration, price, currency: prices.currency,
    });

    this.logger.log(`Boost created: property=${propertyId} type=${boostType} duration=${duration} price=${prices.currency}${price}`);
    return { ...boost, price, currency: prices.currency };
  }

  async trackImpression(propertyId: string): Promise<void> {
    await this.redis.incr(`boost:impressions:${propertyId}:${new Date().toISOString().slice(0,10)}`);
    await this.dataSource.query(
      `UPDATE properties.boosted_listings SET impressions = impressions + 1
       WHERE "propertyId" = $1 AND status = 'active' AND "endDate" > NOW()`,
      [propertyId],
    ).catch(() => {});
  }

  async trackClick(propertyId: string): Promise<void> {
    await this.redis.incr(`boost:clicks:${propertyId}:${new Date().toISOString().slice(0,10)}`);
    await this.dataSource.query(
      `UPDATE properties.boosted_listings SET clicks = clicks + 1, "totalSpend" = "totalSpend" + "dailyBudget" / 
         GREATEST(EXTRACT(EPOCH FROM ("endDate" - "startDate")) / 86400, 1)
       WHERE "propertyId" = $1 AND status = 'active' AND "endDate" > NOW()`,
      [propertyId],
    ).catch(() => {});
  }

  async getActiveBoosts(agencyId: string): Promise<any[]> {
    return this.dataSource.query(
      `SELECT bl.*, p."addressLine1", p.city, p."rentAmount", p.price
       FROM properties.boosted_listings bl
       JOIN properties.properties p ON p.id = bl."propertyId"
       WHERE bl."agencyId" = $1 AND bl.status = 'active' AND bl."endDate" > NOW()
       ORDER BY bl."startDate" DESC`,
      [agencyId],
    ).catch(() => []);
  }

  async cancelBoost(boostId: string, agencyId: string): Promise<void> {
    await this.dataSource.query(
      `UPDATE properties.boosted_listings SET status = 'cancelled', "updatedAt" = NOW()
       WHERE id = $1 AND "agencyId" = $2`,
      [boostId, agencyId],
    );
    await this.kafka.emit('listing.boost.cancelled', { boostId, agencyId });
  }

  async getBoostPrices(regionCode = 'GB'): Promise<any> {
    const prices = BOOST_PRICES[regionCode] ?? BOOST_PRICES.GB;
    return {
      regionCode,
      ...prices,
      boostTypes: [
        { type: 'featured',  label: 'Featured',  description: 'Highlighted in search results with "Featured" badge' },
        { type: 'premium',   label: 'Premium',   description: 'Top of search results, email blast to saved searchers' },
        { type: 'spotlight', label: 'Spotlight', description: 'Homepage placement, social media cross-post, priority support' },
      ],
      durations: [
        { key: 'daily',   label: '1 day',   price: prices.daily   },
        { key: 'weekly',  label: '7 days',  price: prices.weekly  },
        { key: 'monthly', label: '30 days', price: prices.monthly },
      ],
    };
  }

  async isPropertyBoosted(propertyId: string): Promise<boolean> {
    const cached = await this.redis.get(`boost:property:${propertyId}`);
    return !!cached;
  }
}
