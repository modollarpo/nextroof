import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { WorkflowBuilderService } from './workflow-builder.service';

describe('WorkflowBuilderService', () => {
  let service: WorkflowBuilderService;
  let mockQuery: jest.Mock;

  const mockTemplate = {
    id: 'tpl-1',
    agency_id: 'agency-1',
    name: 'New Tenant Onboarding',
    description: 'Welcome new tenants',
    category: 'onboarding',
    trigger_type: 'event',
    trigger_config: { event: 'tenancy.created' },
    steps: [
      { actionType: 'email', to: 'tenant', subject: 'Welcome' },
      { actionType: 'notification', message: 'Check-in scheduled' },
    ],
    is_active: true,
    version: 1,
    created_at: new Date('2025-01-01'),
  };

  const mockInstance = {
    id: 'inst-1',
    agency_id: 'agency-1',
    template_id: 'tpl-1',
    triggered_by: 'user-1',
    trigger_entity_type: 'tenancy',
    trigger_entity_id: 'tenancy-1',
    status: 'running',
    current_step: 0,
    started_at: new Date(),
  };

  beforeEach(async () => {
    mockQuery = jest.fn().mockResolvedValue([]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkflowBuilderService,
        { provide: DataSource, useValue: { query: mockQuery } },
      ],
    }).compile();

    service = module.get<WorkflowBuilderService>(WorkflowBuilderService);
  });

  describe('createTemplate', () => {
    it('should insert a template and return it', async () => {
      const dto = {
        name: 'New Tenant Onboarding',
        description: 'Welcome new tenants',
        category: 'onboarding',
        triggerType: 'event',
        triggerConfig: { event: 'tenancy.created' },
        steps: [{ actionType: 'email', to: 'tenant', subject: 'Welcome' }],
      };
      mockQuery.mockResolvedValue([mockTemplate]);

      const result = await service.createTemplate('agency-1', dto);

      expect(result).toEqual(mockTemplate);
      expect(mockQuery).toHaveBeenCalledTimes(1);
      const [sql, params] = mockQuery.mock.calls[0];
      expect(sql).toContain('INSERT INTO kiki.workflow_templates');
      expect(params[0]).toBe('agency-1');
      expect(params[1]).toBe('New Tenant Onboarding');
    });
  });

  describe('listTemplates', () => {
    it('should return paginated templates', async () => {
      const rows = [mockTemplate, { ...mockTemplate, id: 'tpl-2' }];
      mockQuery.mockResolvedValueOnce(rows);
      mockQuery.mockResolvedValueOnce([{ count: '2' }]);

      const result = await service.listTemplates('agency-1', { page: 1, limit: 20 });

      expect(result.results).toHaveLength(2);
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
    });

    it('should apply category filter when provided', async () => {
      mockQuery.mockResolvedValueOnce([]);
      mockQuery.mockResolvedValueOnce([{ count: '0' }]);

      await service.listTemplates('agency-1', { page: 1, limit: 20, category: 'onboarding' });

      const [sql] = mockQuery.mock.calls[0];
      expect(sql).toContain('AND category');
    });

    it('should apply isActive filter when provided', async () => {
      mockQuery.mockResolvedValueOnce([]);
      mockQuery.mockResolvedValueOnce([{ count: '0' }]);

      await service.listTemplates('agency-1', { page: 1, limit: 20, isActive: true });

      const [sql] = mockQuery.mock.calls[0];
      expect(sql).toContain('AND is_active');
    });

    it('should propagate database errors', async () => {
      mockQuery.mockRejectedValueOnce(new Error('DB down'));

      await expect(
        service.listTemplates('agency-1', { page: 1, limit: 20 }),
      ).rejects.toThrow('DB down');
    });
  });

  describe('triggerWorkflow', () => {
    it('should throw NotFoundException when template not found', async () => {
      mockQuery.mockResolvedValueOnce([]);

      await expect(
        service.triggerWorkflow('agency-1', 'tpl-1', { triggeredBy: 'user-1' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when template is not active', async () => {
      mockQuery.mockResolvedValueOnce([{ ...mockTemplate, is_active: false }]);

      await expect(
        service.triggerWorkflow('agency-1', 'tpl-1', { triggeredBy: 'user-1' }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should create instance and return it', async () => {
      mockQuery.mockResolvedValueOnce([mockTemplate]);
      mockQuery.mockResolvedValueOnce([mockInstance]);

      const result = await service.triggerWorkflow('agency-1', 'tpl-1', {
        triggeredBy: 'user-1',
        triggerEntityType: 'tenancy',
        triggerEntityId: 'tenancy-1',
        contextData: { key: 'value' },
      });

      expect(result).toEqual(mockInstance);
      expect(mockQuery.mock.calls[0][0]).toContain('SELECT * FROM kiki.workflow_templates');
      expect(mockQuery.mock.calls[1][0]).toContain('INSERT INTO kiki.workflow_instances');
    });
  });

  describe('getTemplateStats', () => {
    it('should return aggregate stats and categories', async () => {
      const aggregate = {
        total_templates: 10,
        active_templates: 7,
        inactive_templates: 3,
        total_runs: 50,
        avg_completion_time_seconds: 12.5,
      };
      const categories = [
        { category: 'onboarding', count: 5 },
        { category: 'maintenance', count: 3 },
      ];
      mockQuery.mockResolvedValueOnce([aggregate]);
      mockQuery.mockResolvedValueOnce(categories);

      const result = await service.getTemplateStats('agency-1');

      expect(result).toEqual({ ...aggregate, categories });
    });

    it('should propagate database errors', async () => {
      mockQuery.mockRejectedValueOnce(new Error('DB down'));

      await expect(
        service.getTemplateStats('agency-1'),
      ).rejects.toThrow('DB down');
    });
  });
});
