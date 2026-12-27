import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { DepositProtectionService } from './deposit-protection.service';
import { DpsClientService } from './dps/dps-client.service';

describe('DepositProtectionService', () => {
  let service: DepositProtectionService;
  let mockQuery: jest.Mock;
  let mockDpsClient: any;

  const mockTenancy = {
    id: 'tenancy-1',
    agency_id: 'agency-1',
    tenant_id: 'tenant-1',
    tenant_name: 'John Doe',
    email: 'john@example.com',
    address_line1: '123 High Street',
    city: 'London',
    postcode: 'SW1A 1AA',
    deposit_amount: '1500.00',
    rent_amount: '2000',
    rent_frequency: 'monthly',
    deposit_protected: false,
  };

  const mockProtection = {
    id: 'dp-1',
    agency_id: 'agency-1',
    tenancy_id: 'tenancy-1',
    tenant_id: 'tenant-1',
    tenant_name: 'John Doe',
    amount: '1500.00',
    scheme: 'dps',
    deposit_reference: 'DPS-1700000000000',
    certificate_url: 'https://sandbox.depositprotection.com/cert/1700000000000',
    status: 'protected',
    protected_at: new Date('2025-01-01'),
  };

  beforeEach(async () => {
    mockQuery = jest.fn();
    mockDpsClient = {
      isConfigured: false,
      defaultAgentId: '1234567',
      createTenancy: jest.fn(),
      markForBankTransfer: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DepositProtectionService,
        { provide: DataSource, useValue: { query: mockQuery } },
        { provide: DpsClientService, useValue: mockDpsClient },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultVal?: string) => defaultVal ?? 'sandbox'),
          },
        },
      ],
    }).compile();

    service = module.get<DepositProtectionService>(DepositProtectionService);
  });

  describe('protectDeposit', () => {
    it('should throw NotFoundException when tenancy not found', async () => {
      mockQuery.mockResolvedValueOnce([]);

      await expect(
        service.protectDeposit('agency-1', 'tenancy-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when deposit amount is missing', async () => {
      mockQuery.mockResolvedValueOnce([{ ...mockTenancy, deposit_amount: null }]);

      await expect(
        service.protectDeposit('agency-1', 'tenancy-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when deposit amount is zero', async () => {
      mockQuery.mockResolvedValueOnce([{ ...mockTenancy, deposit_amount: '0' }]);

      await expect(
        service.protectDeposit('agency-1', 'tenancy-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for unknown scheme', async () => {
      mockQuery.mockResolvedValueOnce([mockTenancy]);
      mockQuery.mockResolvedValueOnce([]);

      await expect(
        service.protectDeposit('agency-1', 'tenancy-1', 'unknown-scheme'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException if deposit already protected', async () => {
      mockQuery.mockResolvedValueOnce([mockTenancy]);
      mockQuery.mockResolvedValueOnce([{ id: 'existing-dp' }]);

      await expect(
        service.protectDeposit('agency-1', 'tenancy-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should protect deposit successfully', async () => {
      mockQuery.mockResolvedValueOnce([mockTenancy]);
      mockQuery.mockResolvedValueOnce([]);
      mockQuery.mockResolvedValueOnce([mockProtection]);
      mockQuery.mockResolvedValueOnce(undefined);

      const result = await service.protectDeposit('agency-1', 'tenancy-1');

      expect(result).toEqual(mockProtection);
      expect(mockQuery).toHaveBeenCalledTimes(4);
      expect(mockQuery.mock.calls[0][0]).toContain('SELECT tn.*');
      expect(mockQuery.mock.calls[2][0]).toContain('INSERT INTO compliance.deposit_protections');
      expect(mockQuery.mock.calls[3][0]).toContain('UPDATE tenancy.tenancies');
    });
    it('should protect deposit successfully with configured DPS', async () => {
      mockDpsClient.isConfigured = true;
      mockDpsClient.createTenancy.mockResolvedValueOnce({ depositId: '87654321' });

      mockQuery.mockResolvedValueOnce([mockTenancy]);
      mockQuery.mockResolvedValueOnce([]); // no existing
      mockQuery.mockResolvedValueOnce([{ ...mockProtection, depositReference: '87654321', status: 'awaiting_payment' }]);
      mockQuery.mockResolvedValueOnce(undefined);

      const result = await service.protectDeposit('agency-1', 'tenancy-1', 'dps');

      expect(mockDpsClient.createTenancy).toHaveBeenCalled();
      expect(result.depositReference).toBe('87654321');
      expect(result.status).toBe('awaiting_payment');
    });
  });

  describe('markForBankTransfer', () => {
    it('should throw NotFoundException if deposit not found', async () => {
      mockQuery.mockResolvedValueOnce([]);
      await expect(
        service.markForBankTransfer('agency-1', 'non-existent'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if deposit has no DPS reference', async () => {
      mockQuery.mockResolvedValueOnce([{ id: 'dp-1', depositReference: null }]);
      await expect(
        service.markForBankTransfer('agency-1', 'dp-1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should mark deposit for bank transfer successfully', async () => {
      mockQuery.mockResolvedValueOnce([{ id: 'dp-1', depositReference: '87654321' }]);
      mockDpsClient.markForBankTransfer.mockResolvedValueOnce({
        paymentReference: 'DP82770-38464',
        requestId: 'req-123',
      });
      mockQuery.mockResolvedValueOnce([{
        id: 'dp-1',
        status: 'awaiting_bank_transfer',
        paymentReference: 'DP82770-38464',
        allocationReference: 'BATCH-001',
      }]);

      const result = await service.markForBankTransfer('agency-1', 'dp-1', 'BATCH-001');

      expect(mockDpsClient.markForBankTransfer).toHaveBeenCalledWith({
        DepositId: '87654321',
        AllocationReference: 'BATCH-001',
      });
      expect(result.paymentReference).toBe('DP82770-38464');
      expect(result.status).toBe('awaiting_bank_transfer');
    });
  });

  describe('list', () => {
    it('should return paginated deposit protections', async () => {
      const rows = [mockProtection, { ...mockProtection, id: 'dp-2' }];
      mockQuery.mockResolvedValueOnce(rows);
      mockQuery.mockResolvedValueOnce([{ count: '2' }]);

      const result = await service.list('agency-1', { page: 1, limit: 20 });

      expect(result.results).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
    });

    it('should apply status filter when provided', async () => {
      mockQuery.mockResolvedValueOnce([]);
      mockQuery.mockResolvedValueOnce([{ count: '0' }]);

      await service.list('agency-1', { page: 1, limit: 20, status: 'protected' });

      const [sql] = mockQuery.mock.calls[0];
      expect(sql).toContain('AND d.status');
    });
  });

  describe('getStats', () => {
    it('should return aggregated stats', async () => {
      mockQuery.mockResolvedValueOnce([{
        total: 10,
        protected: 7,
        released: 2,
        disputed: 1,
        total_protected_amount: '10500.00',
        total_released_amount: '3000.00',
      }]);

      const result = await service.getStats('agency-1');

      expect(result).toEqual({
        total: 10,
        protected: 7,
        released: 2,
        disputed: 1,
        total_protected_amount: '10500.00',
        total_released_amount: '3000.00',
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
