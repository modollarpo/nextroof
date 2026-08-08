import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { TaskManagementService } from './task-management.service';
import {
  CreateTaskDto, UpdateTaskDto, BulkUpdateTasksDto,
  FilterTasksDto, AddTaskCommentDto,
} from './dto';

@ApiTags('Task Management') @ApiBearerAuth()
@Controller('tasks') @UseGuards(JwtAuthGuard, RolesGuard)
export class TaskManagementController {
  constructor(private readonly taskService: TaskManagementService) {}

  @Post()
  @Roles('agent','property_manager', 'admin', 'super_admin')
  create(
    @CurrentUser('sub') userId: string,
    @AgencyId() agencyId: string,
    @Body() dto: CreateTaskDto,
  ) {
    return this.taskService.createTask(dto, userId, agencyId);
  }

  @Get()
  @Roles('agent','property_manager', 'admin', 'super_admin')
  list(@AgencyId() agencyId: string, @Query() filters: FilterTasksDto) {
    return this.taskService.getTasks(agencyId, filters);
  }

  @Get('my')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  myTasks(@CurrentUser('sub') userId: string, @AgencyId() agencyId: string) {
    return this.taskService.getMyTasks(userId, agencyId);
  }

  @Get('overdue')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  overdue(@AgencyId() agencyId: string) {
    return this.taskService.getOverdueTasks(agencyId);
  }

  @Get('stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiQuery({ name: 'agentId', required: false })
  stats(@AgencyId() agencyId: string, @Query('agentId') agentId?: string) {
    return this.taskService.getTaskStats(agencyId, agentId);
  }

  @Get('timeline')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiQuery({ name: 'dateFrom', required: true })
  @ApiQuery({ name: 'dateTo', required: true })
  timeline(
    @AgencyId() agencyId: string,
    @Query('dateFrom') dateFrom: string,
    @Query('dateTo') dateTo: string,
  ) {
    return this.taskService.getTaskTimeline(agencyId, dateFrom, dateTo);
  }

  @Get(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  getOne(@Param('id') id: string, @AgencyId() agencyId: string) {
    return this.taskService.getTask(id, agencyId);
  }

  @Patch(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  update(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @AgencyId() agencyId: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.taskService.updateTask(id, dto, userId, agencyId);
  }

  @Delete(':id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @HttpCode(204)
  delete(@Param('id') id: string, @AgencyId() agencyId: string) {
    return this.taskService.deleteTask(id, agencyId);
  }

  @Post(':id/complete')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  complete(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @AgencyId() agencyId: string,
  ) {
    return this.taskService.completeTask(id, userId, agencyId);
  }

  @Patch(':id/assign')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  reassign(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @AgencyId() agencyId: string,
    @Body('assignedTo') assignedTo: string,
  ) {
    return this.taskService.reassignTask(id, assignedTo, userId, agencyId);
  }

  @Post('bulk')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  bulkUpdate(
    @CurrentUser('sub') userId: string,
    @AgencyId() agencyId: string,
    @Body() dto: BulkUpdateTasksDto,
  ) {
    return this.taskService.bulkUpdateTasks(dto, userId, agencyId);
  }

  @Post(':id/comments')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  addComment(
    @Param('id') id: string,
    @CurrentUser('sub') userId: string,
    @Body() dto: AddTaskCommentDto,
  ) {
    return this.taskService.addComment(id, dto, userId);
  }

  @Get(':id/comments')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  listComments(@Param('id') id: string) {
    return this.taskService.getTaskComments(id);
  }
}
