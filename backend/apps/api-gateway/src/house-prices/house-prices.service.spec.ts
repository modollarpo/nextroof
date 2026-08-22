import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { HousePricesService } from './house-prices.service';

describe('HousePricesService', () => {
  let service: HousePricesService;
  let dataSource: { query: jest.Mock };
  let redis: { get: jest.Mock; set: jest.Mock };

  const makeRow = (over: Record<string, any> = {}): any => ({
    transactionId: 'TX1',
    price: 500000,
    transferDate: new Date('2023-01-15'),
    postcode: 'SW1A 1AA',
    propertyType: 'F',
    tenure: 'L',
    paon: '10',
    saon: null,
    street: 'DOWNING STREET',
    locality: null,
    town: 'LONDON',
    district: null,
    county: null,
    recordStatus: 'A',
    ...over,
  });

  beforeEach(async () => {
    dataSource = { query: jest.fn().mockResolvedValue([]) };
    redis = { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue('OK') };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HousePricesService,
        { provide: DataSource, useValue: dataSource },
        { provide: 'default_IORedisModuleConnectionToken', useValue: redis },
      ],
    }).compile();

    service = module.get<HousePricesService>(HousePricesService);
  });

  describe('extractOutcode', () => {
    it('extracts the outcode from a full postcode', () => {
      expect((service as any).extractOutcode('SW1A 1AA')).toBe('SW1A');
      expect((service as any).extractOutcode('M1 2WD')).toBe('M1');
      expect((service as any).extractOutcode('EC1M 4AA')).toBe('EC1M');
    });
    it('returns null for invalid input', () => {
      expect((service as any).extractOutcode(null)).toBeNull();
      expect((service as any).extractOutcode('NOTAPOSTCODE')).toBeNull();
    });
  });

  describe('saleToRecord', () => {
    it('builds a readable address and pretty property type', () => {
      const record = (service as any).saleToRecord(makeRow({ propertyType: 'F' }));
      expect(record.address).toContain('DOWNING STREET');
      expect(record.address).toContain('10');
      expect(record.address).toContain('LONDON');
      expect(record.propertyType).toBe('Flat');
      expect(record.source).toBe('sale');
      expect(record.price).toBe(500000);
    });

    it('maps town-house / semi / detached codes', () => {
      expect((service as any).saleToRecord(makeRow({ propertyType: 'T' })).propertyType).toBe('Town House');
      expect((service as any).saleToRecord(makeRow({ propertyType: 'S' })).propertyType).toBe('Semi-Detached');
      expect((service as any).saleToRecord(makeRow({ propertyType: 'D' })).propertyType).toBe('Detached');
      expect((service as any).saleToRecord(makeRow({ propertyType: 'X' })).propertyType).toBeNull();
    });
  });

  describe('attachPreviousSale', () => {
    it('links a previous sale for the same address', () => {
      const current = (service as any).saleToRecord(makeRow({ transactionId: 'B', transferDate: new Date('2023-01-15'), price: 600000 }));
      const earlier = (service as any).saleToRecord(makeRow({ transactionId: 'A', transferDate: new Date('2018-01-15'), price: 400000 }));
      const result = (service as any).attachPreviousSale(current, [earlier, current]);
      expect(result.previousPrice).toBe(400000);
      expect(result.priceHistory).toHaveLength(2);
      expect(result.priceHistory[0].price).toBe(400000);
    });

    it('returns the record unchanged when no earlier sale exists', () => {
      const current = (service as any).saleToRecord(makeRow({ transactionId: 'B' }));
      const result = (service as any).attachPreviousSale(current, [current]);
      expect(result.previousPrice).toBeNull();
    });
  });

  describe('computeStats', () => {
    it('computes average, median and transaction count', () => {
      const rows = [
        (service as any).saleToRecord(makeRow({ price: 300000 })),
        (service as any).saleToRecord(makeRow({ price: 500000 })),
        (service as any).saleToRecord(makeRow({ price: 700000 })),
      ];
      const stats = (service as any).computeStats(rows);
      expect(stats.averagePrice).toBe(500000);
      expect(stats.medianPrice).toBe(500000);
      expect(stats.transactions).toBe(3);
    });

    it('returns null for an empty dataset', () => {
      expect((service as any).computeStats([])).toBeNull();
    });
  });

  describe('buildPriceBands', () => {
    it('splits prices into above/at/below median bands', () => {
      const prices = [100, 100, 100, 200, 50];
      const rows = prices.map((p) => (service as any).saleToRecord(makeRow({ price: p })));
      const bands = (service as any).buildPriceBands(rows);
      // median = 100, so above(>5%): [200], below(<-5%): [50], at: three 100s
      expect(bands.aboveAskingPercent).toBe(20);
      expect(bands.belowAskingPercent).toBe(20);
      expect(bands.atAskingPercent).toBe(60);
      expect(bands.sampleSize).toBe(5);
    });
  });

  describe('search (happy path)', () => {
    it('returns records, stats, priceHistory and priceBands from PPD', async () => {
      const rows: any[] = [
        makeRow({ transactionId: 'A', price: 400000, transferDate: new Date('2020-01-10'), paon: '1', street: 'HIGH ST', town: 'LONDON' }),
        makeRow({ transactionId: 'B', price: 600000, transferDate: new Date('2023-01-10'), paon: '2', street: 'HIGH ST', town: 'LONDON' }),
      ];
      jest.spyOn(service as any, 'geocode').mockResolvedValue({ latitude: 51.5, longitude: -0.1, postcode: 'SW1A 1AA' });
      jest.spyOn(service as any, 'getComparableSales').mockResolvedValue(rows);

      const result = await service.search('SW1A 1AA', 1, 1, 20);

      expect(result.query).toBe('SW1A 1AA');
      expect(result.records).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.stats).not.toBeNull();
      expect(result.stats!.transactions).toBe(2);
      expect(result.priceHistory.length).toBeGreaterThan(0);
      expect(result.priceBands.sampleSize).toBe(2);
    });

    it('returns an empty result for an empty query', async () => {
      const result = await service.search('', 1, 1, 20);
      expect(result.records).toHaveLength(0);
      expect(result.total).toBe(0);
      expect(result.stats).toBeNull();
    });
  });
});
