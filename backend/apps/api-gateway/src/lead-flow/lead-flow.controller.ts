import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, ParseUUIDPipe, HttpCode, DefaultValuePipe, ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { LeadFlowService } from './lead-flow.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import {
  CreateLeadFlowRuleDto, UpdateLeadFlowRuleDto, TriggerLeadFlowDto,
  UpdateSlaConfigDto, FilterLeadFlowExecutionsDto, FilterLeadFlowAssignmentsDto,
} from './dto';

@ApiTags('Lead Flow') @ApiBearerAuth()
@Controller('lead-flow') @UseGuards(JwtAuthGuard, RolesGuard)
export class LeadFlowController {
  constructor(private readonly service: LeadFlowService) {}

  @Post('rules') @Roles('agent','property_manager', 'admin', 'super_admin')
  createRule(@Body() dto: CreateLeadFlowRuleDto, @AgencyId() aid: string) {
    return this.service.createRule(dto, aid);
  }

  @Get('rules') @Roles('agent','property_manager', 'admin', 'super_admin')
  getRules(@AgencyId() aid: string) {
    return this.service.getRules(aid);
  }

  @Patch('rules/:id') @Roles('agent','property_manager', 'admin', 'super_admin')
  updateRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLeadFlowRuleDto,
    @AgencyId() aid: string,
  ) {
    return this.service.updateRule(id, dto, aid);
  }

  @Patch('rules/:id/toggle') @Roles('agent','property_manager', 'admin', 'super_admin')
  toggleRule(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) {
    return this.service.toggleRule(id, aid);
  }

  @Delete('rules/:id') @Roles('admin', 'super_admin')
  deleteRule(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) {
    return this.service.deleteRule(id, aid);
  }

  @Post('trigger') @HttpCode(202) @Roles('agent','property_manager', 'admin', 'super_admin')
  triggerFlow(@Body() dto: TriggerLeadFlowDto, @AgencyId() aid: string) {
    return this.service.triggerFlow(dto, aid);
  }

  @Get('assignments') @Roles('agent','property_manager', 'admin', 'super_admin')
  getAssignments(@AgencyId() aid: string, @Query() filters: FilterLeadFlowAssignmentsDto) {
    return this.service.getAssignments(aid, filters);
  }

  @Patch('assignments/:id/accept') @Roles('agent','property_manager', 'admin', 'super_admin')
  acceptAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('sub') agentId: string,
  ) {
    return this.service.acceptAssignment(id, agentId);
  }

  @Post('assignments/:id/escalate') @Roles('admin', 'super_admin')
  escalateAssignment(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.escalateAssignment(id);
  }

  @Get('sla') @Roles('agent','property_manager', 'admin', 'super_admin')
  getSlaConfig(@AgencyId() aid: string) {
    return this.service.getSlaConfig(aid);
  }

  @Patch('sla') @Roles('admin', 'super_admin')
  updateSlaConfig(@Body() dto: UpdateSlaConfigDto, @AgencyId() aid: string) {
    return this.service.updateSlaConfig(aid, dto);
  }

  @Get('analytics') @Roles('agent','property_manager', 'admin', 'super_admin')
  getAnalytics(
    @AgencyId() aid: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.service.getFlowAnalytics(aid, { from: dateFrom, to: dateTo });
  }
}
