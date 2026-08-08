import { Controller, Get, Post, Body, Param, Query, UseGuards, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { FeeManagementService } from './fee-management.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';

@ApiTags('Fee Management') @ApiBearerAuth()
@Controller('fees') @UseGuards(JwtAuthGuard, RolesGuard)
export class FeeAliasController {
  constructor(private readonly svc: FeeManagementService) {}

  @Get('structures')
  async getStructures(@AgencyId() agencyId: string) {
    const structures = await this.svc.getStructures(agencyId);
    return { structures };
  }

  @Post('structures')
  @Roles('admin', 'super_admin')
  createStructure(@AgencyId() agencyId: string, @Body() dto: any) {
    return this.svc.createStructure({
      agencyId,
      name: dto.name,
      description: dto.description,
      feeType: dto.type || 'management',
      calculationType: dto.type || 'percentage',
      baseRate: Number(dto.rate ?? 0),
      currency: dto.currency || 'GBP',
      frequency: dto.frequency || 'one-off',
      tiers: dto.tiers,
    });
  }

  @Get('agreements')
  async getAgreements(@AgencyId() agencyId: string, @Query('clientId') clientId?: string) {
    const agreements = await this.svc.getAgreements(agencyId, clientId);
    return { agreements };
  }

  @Post('agreements')
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  createAgreement(@AgencyId() agencyId: string, @Body() dto: any) {
    return this.svc.createAgreement({
      agencyId,
      clientId: dto.clientId,
      propertyId: dto.propertyId,
      tenancyId: dto.tenancyId,
      feeStructureId: dto.feeStructureId,
      agreedRate: Number(dto.agreedRate ?? dto.rate ?? 0),
      agreedAmount: Number(dto.agreedAmount ?? 0),
      currency: dto.currency || 'GBP',
      startDate: dto.startDate ? new Date(dto.startDate) : new Date(),
    });
  }

  @Get('invoices')
  async getInvoices(@AgencyId() agencyId: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50) {
    const { data, total } = await this.svc.getInvoices(agencyId, page, limit);
    return { invoices: data, total, page, limit };
  }

  @Get('stats')
  async getStats(@AgencyId() agencyId: string) {
    const [structures, agreements, invoices] = await Promise.all([
      this.svc.getStructures(agencyId),
      this.svc.getAgreements(agencyId),
      this.svc.getInvoices(agencyId, 1, 1000),
    ]);
    const totalInvoiced = invoices.data.reduce((s, i) => s + Number(i.total ?? i.amount ?? 0), 0);
    const outstanding = invoices.data.filter(i => i.status !== 'paid').reduce((s, i) => s + Number(i.total ?? i.amount ?? 0), 0);
    return {
      totalStructures: structures.length,
      activeAgreements: agreements.length,
      totalInvoiced,
      outstanding,
    };
  }
}
