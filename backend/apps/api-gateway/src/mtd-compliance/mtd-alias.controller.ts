import { Controller, Get, Post, Body, Param, Query, UseGuards, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { MtdComplianceService } from './mtd-compliance.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AgencyId } from '../common/decorators/agency-id.decorator';

@ApiTags('MTD Compliance') @ApiBearerAuth()
@Controller('mtd') @UseGuards(JwtAuthGuard, RolesGuard)
export class MtdAliasController {
  constructor(private readonly svc: MtdComplianceService) {}

  private mapReturn(r: any) {
    return {
      ...r,
      period: r.periodKey || (r.periodStart ? String(r.periodStart).slice(0, 10) : ''),
      type: 'VAT',
      totalSales: Number(r.totalSales ?? 0),
      dueDate: r.dueDate ? String(r.dueDate) : undefined,
    };
  }

  @Get('returns')
  async getReturns(@AgencyId() agencyId: string, @Query('page', new DefaultValuePipe(1), ParseIntPipe) page = 1, @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit = 50, @Query('status') status?: string) {
    const { data, total } = await this.svc.getVatReturns(agencyId, page, limit);
    const filtered = status ? data.filter(r => r.status === status) : data;
    return { returns: filtered.map(r => this.mapReturn(r)), total, page, limit };
  }

  @Get('returns/:id')
  async getReturn(@Param('id', ParseUUIDPipe) id: string) {
    return this.mapReturn(await this.svc.getVatReturn(id));
  }

  @Post('returns')
  createReturn(@AgencyId() agencyId: string, @Body() dto: any) {
    return this.svc.createVatReturn({ agencyId, ...dto });
  }

  @Get('income-estimates')
  getIncomeEstimates(@AgencyId() agencyId: string) {
    return this.svc.getIncomeTaxEstimates(agencyId);
  }

  @Get('stats')
  async getStats(@AgencyId() agencyId: string) {
    const { data } = await this.svc.getVatReturns(agencyId, 1, 1000);
    return {
      totalReturns: data.length,
      submitted: data.filter(r => r.status === 'submitted').length,
      pending: data.filter(r => r.status === 'draft' || r.status === 'in_progress').length,
      overdue: 0,
    };
  }

  @Get('deadlines')
  async getDeadlines(@AgencyId() agencyId: string) {
    const { data } = await this.svc.getVatReturns(agencyId, 1, 1000);
    const now = new Date();
    const deadlines = data
      .filter(r => r.dueDate && new Date(r.dueDate) >= now)
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
      .map(r => ({ id: r.id, type: 'VAT', period: r.periodKey, dueDate: String(r.dueDate), status: r.status }));
    return { deadlines };
  }
}
