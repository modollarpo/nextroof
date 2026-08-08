import { Controller, Get, Post, Put, Delete, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { WorkflowBuilderService } from './workflow-builder.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { AgencyId } from '../common/decorators/decorators';
import { CreateTemplateDto, UpdateTemplateDto, TriggerWorkflowDto } from './dto/workflow-builder.dto';

@ApiTags('Workflow Builder') @ApiBearerAuth()
@Controller('workflow-builder') @UseGuards(JwtAuthGuard, RolesGuard)
export class WorkflowBuilderController {
  constructor(private readonly svc: WorkflowBuilderService) {}

  // ── Templates ───────────────────────────────────────────────

  @Post('templates')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Create a workflow template' })
  createTemplate(
    @Body() dto: CreateTemplateDto,
    @AgencyId() agencyId: string,
  ) {
    return this.svc.createTemplate(agencyId, dto);
  }

  @Get('templates')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List workflow templates' })
  listTemplates(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listTemplates(agencyId, q);
  }

  @Get('templates/stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Workflow template statistics' })
  getTemplateStats(@AgencyId() agencyId: string) {
    return this.svc.getTemplateStats(agencyId);
  }

  @Get('templates/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get workflow template detail' })
  getTemplate(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getTemplate(id, agencyId);
  }

  @Put('templates/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Update a workflow template' })
  updateTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTemplateDto,
    @AgencyId() agencyId: string,
  ) {
    return this.svc.updateTemplate(id, agencyId, dto);
  }

  @Post('templates/:id/duplicate')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Duplicate a workflow template' })
  duplicateTemplate(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.duplicateTemplate(id, agencyId);
  }

  @Delete('templates/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a workflow template' })
  deleteTemplate(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.deleteTemplate(id, agencyId);
  }

  // ── Instances ───────────────────────────────────────────────

  @Post('instances/trigger')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Trigger a workflow instance' })
  triggerWorkflow(
    @Body() dto: TriggerWorkflowDto,
    @AgencyId() agencyId: string,
  ) {
    return this.svc.triggerWorkflow(agencyId, dto.templateId, dto);
  }

  @Get('instances')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'List workflow instances' })
  listInstances(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listInstances(agencyId, q);
  }

  @Get('instances/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get workflow instance detail' })
  getInstance(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getInstance(id, agencyId);
  }

  @Post('instances/:id/cancel')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Cancel a running workflow instance' })
  cancelInstance(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.cancelInstance(id, agencyId);
  }

  @Post('instances/:id/retry')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Retry a failed workflow instance' })
  retryInstance(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.retryInstance(id, agencyId);
  }

  @Get('instances/:id/logs')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Get execution logs for a workflow instance' })
  getInstanceLogs(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getInstanceLogs(id, agencyId);
  }
}
