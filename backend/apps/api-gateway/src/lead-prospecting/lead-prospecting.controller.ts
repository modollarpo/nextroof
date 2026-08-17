import {
  Controller, Get, Post, Patch, Body, Param, Query,
  UseGuards, ParseUUIDPipe, HttpCode, DefaultValuePipe, ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { LeadProspectingService } from './lead-prospecting.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import {
  CreateProspectingListDto, RunProspectingDto, UpdateOutreachStatusDto,
  FilterProspectingTargetsDto, SendOutreachDto, BulkSendOutreachDto,
  AnalyzeProspectingDto,
} from './dto';

@ApiTags('Lead Prospecting') @ApiBearerAuth()
@Controller('prospecting') @UseGuards(JwtAuthGuard, RolesGuard)
export class LeadProspectingController {
  constructor(private readonly service: LeadProspectingService) {}

  @Post('lists') @Roles('agent','property_manager', 'admin', 'super_admin')
  createList(@Body() dto: CreateProspectingListDto, @AgencyId() aid: string) {
    return this.service.createList(dto, aid);
  }

  @Get('lists') @Roles('agent','property_manager', 'admin', 'super_admin')
  getLists(
    @AgencyId() aid: string,
    @Query('status') status?: string,
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page?: number,
    @Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit?: number,
  ) {
    return this.service.getLists(aid, { status, page, limit });
  }

  @Get('lists/:id') @Roles('agent','property_manager', 'admin', 'super_admin')
  getList(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) {
    return this.service.getList(id, aid);
  }

  @Post('lists/:id/run') @HttpCode(202) @Roles('agent','property_manager', 'admin', 'super_admin')
  runProspecting(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RunProspectingDto,
    @AgencyId() aid: string,
  ) {
    return this.service.runProspecting(id, dto, aid);
  }

  @Patch('lists/:id/pause') @Roles('agent','property_manager', 'admin', 'super_admin')
  pauseList(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) {
    return this.service.pauseList(id, aid);
  }

  @Patch('lists/:id/resume') @Roles('agent','property_manager', 'admin', 'super_admin')
  resumeList(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) {
    return this.service.resumeList(id, aid);
  }

  @Get('lists/:id/targets') @Roles('agent','property_manager', 'admin', 'super_admin')
  getTargets(
    @Param('id', ParseUUIDPipe) id: string,
    @AgencyId() aid: string,
    @Query() filters: FilterProspectingTargetsDto,
  ) {
    return this.service.getTargets({ ...filters, listId: id }, aid);
  }

  @Post('targets/:id/outreach') @Roles('agent','property_manager', 'admin', 'super_admin')
  sendOutreach(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendOutreachDto,
    @AgencyId() aid: string,
  ) {
    return this.service.sendOutreach(id, dto, aid);
  }

  @Post('lists/:id/bulk-outreach') @Roles('agent','property_manager', 'admin', 'super_admin')
  bulkSendOutreach(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: BulkSendOutreachDto,
    @AgencyId() aid: string,
  ) {
    return this.service.bulkSendOutreach(id, dto, aid);
  }

  @Patch('targets/:id/status') @Roles('agent','property_manager', 'admin', 'super_admin')
  updateOutreachStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOutreachStatusDto,
    @AgencyId() aid: string,
  ) {
    return this.service.updateOutreachStatus({ ...dto, targetId: id }, aid);
  }

  @Post('analyze') @Roles('agent','property_manager', 'admin', 'super_admin')
  analyze(@Body() dto: AnalyzeProspectingDto, @AgencyId() aid: string) {
    return this.service.analyzeArea(dto, aid, aid);
  }

  @Get('lists/:id/analytics') @Roles('agent','property_manager', 'admin', 'super_admin')
  getAnalytics(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getOutreachAnalytics(id);
  }
}
