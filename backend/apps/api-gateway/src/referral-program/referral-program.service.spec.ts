import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { ReferralProgramService } from './referral-program.service';

describe('ReferralProgramService', () => {
  let service: ReferralProgramService;
  let mockQuery: jest.Mock;
  let mockQueryRunner: any;

  const mockReferralCode = {
    id: 'rc-1',
    agency_id: 'agency-1',
    referrer_id: 'referrer-1',
    code: 'a1b2c3d4',
    referrer_type: 'tenant',
    commission_percent: '10.00',
    commission_flat: null,
    max_uses: 10,
    use_count: 0,
    status: 'active',
    expires_at: null,
    created_at: new Date('2025-01-01'),
  };

  beforeEach(async () => {
    mockQuery = jest.fn();
    mockQueryRunner = {
      connect: jest.fn(),
      startTransaction: jest.fn(),
      query: jest.fn(),
      commitTransaction: jest.fn(),
      rollbackTransaction: jest.fn(),
      release: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReferralProgramService,
        {
          provide: DataSource,
          useValue: {
            query: mockQuery,
            createQueryRunner: jest.fn().mockReturnValue(mockQueryRunner),
          },
        },
      ],
    }).compile();

    service = module.get<ReferralProgramService>(ReferralProgramService);
  });

  describe('generateCode', () => {
    it('should insert a referral code and return it', async () => {
      const dto = {
        referrerType: 'tenant',
        commissionPercent: 10,
        maxUses: 10,
      };
      mockQuery.mockResolvedValue([mockReferralCode]);

      const result = await service.generateCode('agency-1', 'referrer-1', dto);

      expect(result).toEqual(mockReferralCode);
      expect(mockQuery).toHaveBeenCalledTimes(1);
      const [sql, params] = mockQuery.mock.calls[0];
      expect(sql).toContain('INSERT INTO kiki.referral_codes');
      expect(params[0]).toBe('agency-1');
      expect(params[1]).toBe('referrer-1');
      expect(params[4]).toBe(10);
    });
  });

  describe('listCodes', () => {
    it('should return paginated codes', async () => {
      const rows = [mockReferralCode, { ...mockReferralCode, id: 'rc-2' }];
      mockQuery.mockResolvedValueOnce(rows);
      mockQuery.mockResolvedValueOnce([{ count: '2' }]);

      const result = await service.listCodes('agency-1', { page: 1, limit: 20 });

      expect(result.results).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(mockQuery).toHaveBeenCalledTimes(2);
    });

    it('should apply status filter when provided', async () => {
      mockQuery.mockResolvedValueOnce([]);
      mockQuery.mockResolvedValueOnce([{ count: '0' }]);

      await service.listCodes('agency-1', { page: 1, limit: 20, status: 'active' });

      const [sql] = mockQuery.mock.calls[0];
      expect(sql).toContain('AND rc.status');
    });

    it('should propagate database errors', async () => {
      mockQuery.mockRejectedValueOnce(new Error('DB down'));

      await expect(
        service.listCodes('agency-1', { page: 1, limit: 20 }),
      ).rejects.toThrow('DB down');
    });
  });

  describe('recordEarning', () => {
    const dto = { amount: 100, referredTenancyId: 'tenancy-1', type: 'tenancy_complete' };

    it('should throw NotFoundException when code does not exist', async () => {
      mockQuery.mockResolvedValueOnce([]);

      await expect(
        service.recordEarning('agency-1', 'bad-code', dto),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when code is not active', async () => {
      mockQuery.mockResolvedValueOnce([{ ...mockReferralCode, status: 'inactive' }]);

      await expect(
        service.recordEarning('agency-1', mockReferralCode.code, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when code has expired', async () => {
      mockQuery.mockResolvedValueOnce([{
        ...mockReferralCode,
        expires_at: new Date('2020-01-01').toISOString(),
      }]);

      await expect(
        service.recordEarning('agency-1', mockReferralCode.code, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when code has reached max uses', async () => {
      mockQuery.mockResolvedValueOnce([{
        ...mockReferralCode,
        max_uses: 5,
        use_count: 5,
      }]);

      await expect(
        service.recordEarning('agency-1', mockReferralCode.code, dto),
      ).rejects.toThrow(BadRequestException);
    });

    it('should insert earning and update use_count within a transaction', async () => {
      const mockEarning = { id: 'e-1', agency_id: 'agency-1', amount: 100 };
      mockQuery.mockResolvedValueOnce([mockReferralCode]);
      mockQueryRunner.query.mockResolvedValueOnce([mockEarning]);
      mockQueryRunner.query.mockResolvedValueOnce(undefined);

      const result = await service.recordEarning('agency-1', mockReferralCode.code, dto);

      expect(result).toEqual(mockEarning);
      expect(mockQueryRunner.query).toHaveBeenCalledTimes(2);
      expect(mockQueryRunner.query.mock.calls[0][0]).toContain('INSERT INTO kiki.referral_earnings');
      expect(mockQueryRunner.query.mock.calls[1][0]).toContain('UPDATE kiki.referral_codes');
      expect(mockQueryRunner.startTransaction).toHaveBeenCalled();
      expect(mockQueryRunner.commitTransaction).toHaveBeenCalled();
      expect(mockQueryRunner.release).toHaveBeenCalled();
    });
  });

  describe('deleteCode', () => {
    it('should delete and return deleted', async () => {
      mockQuery.mockResolvedValue([{ id: 'rc-1' }]);

      await expect(
        service.deleteCode('rc-1', 'agency-1'),
      ).resolves.toEqual({ deleted: true });
    });

    it('should throw NotFoundException when code not found', async () => {
      mockQuery.mockResolvedValue([]);

      await expect(
        service.deleteCode('rc-1', 'agency-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getStats', () => {
    it('should return combined code and earning stats', async () => {
      mockQuery.mockResolvedValueOnce([{ total_codes: 5, active_codes: 3 }]);
      mockQuery.mockResolvedValueOnce([{
        pending_earnings: '200.00',
        paid_earnings: '500.00',
        total_earnings: '700.00',
      }]);

      const result = await service.getStats('agency-1');

      expect(result).toEqual({
        total_codes: 5,
        active_codes: 3,
        pending_earnings: '200.00',
        paid_earnings: '500.00',
        total_earnings: '700.00',
      });
    });

    it('should propagate database errors', async () => {
      mockQuery.mockRejectedValueOnce(new Error('DB down'));

      await expect(
        service.getStats('agency-1'),
      ).rejects.toThrow('DB down');
    });
  });
});
