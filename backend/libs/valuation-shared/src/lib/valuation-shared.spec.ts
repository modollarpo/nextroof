/**
 * Unit tests for @nextroof/valuation-shared
 *
 * Run with:  npx jest libs/valuation-shared/src/lib/valuation-shared.spec.ts
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { HpiService } from './hpi.service';
import { RegisteredLeasesService, ParsedTerm } from './registered-leases.service';
import { Hpi } from './hpi.entity';

// ─── helpers ────────────────────────────────────────────────────────────────

function makeHpiRows(prices: number[]): Hpi[] {
  return prices.map((p, i) => ({
    id: `${i}`,
    region: 'SW1',
    date: new Date(`2024-${String(12 - i).padStart(2, '0')}-01`),
    average_price: p,
    index_value: 100 + i,
    percentage_change_year: 3.5,
    property_type: undefined,
  } as unknown as Hpi));
}

// ─── HpiService ─────────────────────────────────────────────────────────────

describe('HpiService', () => {
  let service: HpiService;
  const repoMock = { createQueryBuilder: jest.fn() };

  function mockQb(rows: Hpi[]) {
    const qb: any = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(rows),
      getRawOne: jest.fn().mockResolvedValue(rows[0] ?? null),
    };
    repoMock.createQueryBuilder.mockReturnValue(qb);
    return qb;
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        HpiService,
        { provide: getRepositoryToken(Hpi), useValue: repoMock },
      ],
    }).compile();
    service = module.get<HpiService>(HpiService);
  });

  it('is defined', () => expect(service).toBeDefined());

  it('returns null when fewer than 3 rows', async () => {
    mockQb(makeHpiRows([300_000, 295_000]));
    await expect(service.getTrendByPostcode('SW1')).resolves.toBeNull();
  });

  it('detects a rising monthly trend', async () => {
    const prices = [310_000, 308_000, 306_000, 300_000, 299_000, 298_000, 297_000, 296_000, 295_000, 294_000, 293_000, 292_000];
    mockQb(makeHpiRows(prices));
    const result = await service.getTrendByPostcode('SW1');
    expect(result!.monthlyChange).toBeGreaterThan(0);
  });

  it('detects a falling monthly trend', async () => {
    const prices = [280_000, 282_000, 284_000, 300_000, 302_000, 304_000, 306_000, 308_000, 310_000, 312_000, 314_000, 316_000];
    mockQb(makeHpiRows(prices));
    const result = await service.getTrendByPostcode('SW1');
    expect(result!.monthlyChange).toBeLessThan(0);
  });

  it('returns historical trend rows', async () => {
    mockQb(makeHpiRows([200_000, 205_000, 210_000]));
    const result = await service.getHistoricalTrend('SW1');
    expect(result).toHaveLength(3);
    expect(result[0]).toHaveProperty('date');
    expect(result[0]).toHaveProperty('averagePrice');
  });

  it('returns empty array on DB error in getHistoricalTrend', async () => {
    const qb: any = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockRejectedValue(new Error('DB down')),
    };
    repoMock.createQueryBuilder.mockReturnValue(qb);
    await expect(service.getHistoricalTrend('SW1')).resolves.toEqual([]);
  });
});

// ─── RegisteredLeasesService.parseTerm ──────────────────────────────────────

describe('RegisteredLeasesService.parseTerm', () => {
  let service: RegisteredLeasesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisteredLeasesService,
        { provide: 'DataSource', useValue: { query: jest.fn().mockResolvedValue([]) } },
        { provide: 'HttpService', useValue: {} },
        { provide: 'ConfigService', useValue: { get: jest.fn().mockReturnValue('') } },
      ],
    }).compile();
    service = module.get<RegisteredLeasesService>(RegisteredLeasesService);
  });

  it('parses "125 years from 1 January 1999"', () => {
    const r = service.parseTerm('125 years from 1 January 1999');
    expect(r.termYears).toBe(125);
    expect(r.termDays).toBeNull();
    expect(r.leaseStart).not.toBeNull();
    if (r.leaseStart && r.leaseEnd) {
      const delta = new Date(r.leaseEnd).getFullYear() - new Date(r.leaseStart).getFullYear();
      expect(delta).toBeCloseTo(125, 0);
    }
  });

  it('parses "99 years less 3 days from 25 December 2000"', () => {
    const r = service.parseTerm('99 years less 3 days from 25 December 2000');
    expect(r.termYears).toBe(99);
    expect(r.termDays).toBe(3);
  });

  it('parses long "999 years" term', () => {
    const r = service.parseTerm('999 years from 29 September 1850');
    expect(r.termYears).toBe(999);
    expect(r.leaseEnd).not.toBeNull();
  });

  it('returns nulls for empty string', () => {
    const r = service.parseTerm('');
    expect(r).toEqual({ termYears: null, termDays: null, leaseStart: null, leaseEnd: null });
  });

  it('returns nulls for unparseable text', () => {
    expect(service.parseTerm('Unknown term').termYears).toBeNull();
  });

  it('handles singular "year" spelling', () => {
    const r = service.parseTerm('1 year from 1 April 2023');
    expect(r.termYears).toBe(1);
  });
});

// ─── RICS Leasehold Decay Curve (pure function) ─────────────────────────────

function computeLeaseAdjustment(remainingYears: number): number {
  if (remainingYears <= 0)   return -0.95;
  if (remainingYears >= 125) return 0;
  if (remainingYears >= 80)  return -((125 - remainingYears) / 125) * 0.05;
  if (remainingYears >= 60)  return -0.05 - ((80 - remainingYears) / 20) * 0.30;
  if (remainingYears >= 40)  return -0.35 - ((60 - remainingYears) / 20) * 0.35;
  return -0.70 - ((40 - Math.max(0, remainingYears)) / 40) * 0.25;
}

describe('RICS leasehold decay curve', () => {
  it('0% for >= 125 years', () => {
    expect(computeLeaseAdjustment(125)).toBe(0);
    expect(computeLeaseAdjustment(999)).toBe(0);
  });

  it('-95% for expired/negative lease', () => {
    expect(computeLeaseAdjustment(0)).toBe(-0.95);
    expect(computeLeaseAdjustment(-10)).toBe(-0.95);
  });

  it('small discount (> -5%) for 80–125 years', () => {
    const v = computeLeaseAdjustment(100);
    expect(v).toBeLessThan(0);
    expect(v).toBeGreaterThan(-0.05);
  });

  it('-5% to -35% for 60–80 years', () => {
    const v = computeLeaseAdjustment(70);
    expect(v).toBeLessThanOrEqual(-0.05);
    expect(v).toBeGreaterThanOrEqual(-0.35);
  });

  it('-35% to -70% for 40–60 years', () => {
    const v = computeLeaseAdjustment(50);
    expect(v).toBeLessThanOrEqual(-0.35);
    expect(v).toBeGreaterThanOrEqual(-0.70);
  });

  it('-70% to -95% for < 40 years', () => {
    const v = computeLeaseAdjustment(20);
    expect(v).toBeLessThanOrEqual(-0.70);
    expect(v).toBeGreaterThanOrEqual(-0.95);
  });

  it('decay is monotonically increasing severity as years decrease', () => {
    const years = [125, 100, 80, 70, 60, 50, 40, 20, 10, 1, 0];
    const discounts = years.map(y => computeLeaseAdjustment(y));
    for (let i = 0; i < discounts.length - 1; i++) {
      expect(discounts[i]).toBeGreaterThanOrEqual(discounts[i + 1]);
    }
  });
});
