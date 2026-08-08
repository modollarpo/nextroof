import {
  Controller, Get, Post, Patch, Body, Param, Query,
  UseGuards, HttpCode, DefaultValuePipe, ParseIntPipe, ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { DeveloperService } from './developer.service';
import { CreateProjectDto, UpdateProjectDto, CreateUnitDto, AddToPipelineDto } from './dto/developer.dto';

@ApiTags('Developer') @ApiBearerAuth()
@Controller('developer') @UseGuards(JwtAuthGuard, RolesGuard)
export class DeveloperController {
  constructor(private readonly svc: DeveloperService) {}

  // ── Projects ──────────────────────────────────────────────
  @Get('projects')
  @Roles('developer','agent','admin','super_admin')
  listProjects(
    @AgencyId() agencyId: string,
    @Query('status') status: string,
    @Query('page',  new DefaultValuePipe(1),  ParseIntPipe) page:  number,
    @Query('limit', new DefaultValuePipe(20), ParseIntPipe) limit: number,
  ) { return this.svc.listProjects(agencyId, { status, page, limit }); }

  @Get('projects/:id')
  @Roles('developer','agent','admin','super_admin')
  getProject(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getProject(id, agencyId);
  }

  @Post('projects')
  @Roles('developer','admin','super_admin')
  createProject(
    @Body() dto: CreateProjectDto,
    @AgencyId() agencyId: string,
    @CurrentUser('sub') uid: string,
  ) { return this.svc.createProject(dto, agencyId, uid); }

  @Patch('projects/:id')
  @Roles('developer','admin','super_admin')
  updateProject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
    @AgencyId() agencyId: string,
  ) { return this.svc.updateProject(id, dto, agencyId); }

  // ── Units ─────────────────────────────────────────────────
  @Get('projects/:projectId/units')
  @Roles('developer','agent','admin','super_admin')
  listUnits(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @AgencyId() agencyId: string,
    @Query('status') status: string,
  ) { return this.svc.listUnits(projectId, agencyId, { status }); }

  @Post('projects/:projectId/units')
  @Roles('developer','admin','super_admin')
  createUnit(
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body() dto: CreateUnitDto,
    @AgencyId() agencyId: string,
  ) { return this.svc.createUnit(projectId, dto, agencyId); }

  @Patch('units/:id/status')
  @Roles('developer','agent','admin','super_admin')
  updateUnitStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('status') status: string,
    @Body('buyerId') buyerId: string,
    @AgencyId() agencyId: string,
  ) { return this.svc.updateUnitStatus(id, status, agencyId, buyerId); }

  // ── Sales pipeline ────────────────────────────────────────
  @Get('pipeline')
  @Roles('developer','agent','admin','super_admin')
  getPipeline(
    @AgencyId() agencyId: string,
    @Query('projectId') projectId: string,
  ) { return this.svc.getSalesPipeline(agencyId, projectId); }

  @Post('pipeline')
  @Roles('developer','agent','admin','super_admin')
  addToPipeline(@Body() dto: AddToPipelineDto, @AgencyId() agencyId: string) {
    return this.svc.addToPipeline(dto, agencyId);
  }

  @Patch('pipeline/:id/stage')
  @Roles('developer','agent','admin','super_admin')
  advanceStage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body('stage') stage: string,
    @AgencyId() agencyId: string,
  ) { return this.svc.advancePipelineStage(id, stage, agencyId); }
}
