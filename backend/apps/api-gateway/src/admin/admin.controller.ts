import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, Res,
  UseGuards, ParseUUIDPipe, HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { AdminService } from './admin.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CreateAgencyDto, UpdateAgencyDto, InviteTeamMemberDto, BulkCreateAgentsDto, BulkRoleChangeDto, BulkStatusChangeDto, BulkDeleteDto, BulkPublishDto, BulkModerateDto, BulkSuspendDto } from './dto/admin.dto';

@ApiTags('Admin') @ApiBearerAuth()
@Controller('admin') @UseGuards(JwtAuthGuard, RolesGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  // ── Dashboard / Overview ──────────────────────────────────────
  @Get('dashboard')
  @Roles('admin', 'super_admin')
  dashboard() { return this.admin.getDashboard(); }

  @Get('stats')
  @Roles('admin', 'super_admin')
  stats() { return this.admin.getPlatformStats(); }

  // ── User Management ───────────────────────────────────────────
  @Get('users')
  @Roles('admin', 'super_admin')
  users(@Query() q: any) { return this.admin.getUsers(q); }

  @Get('users/:id')
  @Roles('admin', 'super_admin')
  userDetail(@Param('id', ParseUUIDPipe) id: string) { return this.admin.getUserDetail(id); }

  @Patch('users/:id/role')
  @Roles('super_admin')
  updateUserRole(@Param('id', ParseUUIDPipe) id: string, @Body('role') role: string) {
    return this.admin.updateUserRole(id, role);
  }

  @Patch('users/:id/status')
  @Roles('admin', 'super_admin')
  updateUserStatus(@Param('id', ParseUUIDPipe) id: string, @Body('status') status: string) {
    return this.admin.updateUserStatus(id, status);
  }

  @Post('users/:id/reset-password')
  @Roles('admin', 'super_admin')
  resetPassword(@Param('id', ParseUUIDPipe) id: string, @Body('password') password: string) {
    return this.admin.resetUserPassword(id, password);
  }

  @Delete('users/:id')
  @Roles('super_admin')
  @HttpCode(204)
  deleteUser(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.deleteUser(id);
  }

  // ── Agency Management ─────────────────────────────────────────
  @Get('agencies')
  @Roles('admin', 'super_admin')
  agencies(@Query() q: any) { return this.admin.getAgencies(q); }

  @Get('agencies/:id')
  @Roles('admin', 'super_admin')
  agencyDetail(@Param('id', ParseUUIDPipe) id: string) { return this.admin.getAgencyDetail(id); }

  @Post('agencies')
  @Roles('super_admin')
  createAgency(@Body() dto: CreateAgencyDto) { return this.admin.createAgency(dto); }

  @Patch('agencies/:id')
  @Roles('admin', 'super_admin')
  updateAgency(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAgencyDto) {
    return this.admin.updateAgency(id, dto);
  }

  @Post('agencies/:id/suspend')
  @Roles('admin', 'super_admin')
  suspend(@Param('id', ParseUUIDPipe) id: string, @Body('reason') reason: string, @CurrentUser('sub') adminId: string) {
    return this.admin.suspendAgency(id, reason, adminId);
  }

  @Post('agencies/:id/unsuspend')
  @Roles('admin', 'super_admin')
  unsuspend(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.unsuspendAgency(id);
  }

  // ── Content Moderation ────────────────────────────────────────
  @Get('moderation')
  @Roles('admin', 'super_admin')
  moderation(@Query() q: any) { return this.admin.getModerationQueue(q); }

  @Patch('moderation/:id')
  @Roles('admin', 'super_admin')
  moderate(@Param('id', ParseUUIDPipe) id: string, @Body('action') action: string, @Body('reason') reason?: string) {
    return this.admin.moderateProperty(id, action, reason);
  }

  // ── Admin Property Management ─────────────────────────────────
  @Get('properties')
  @Roles('admin', 'super_admin')
  adminProperties(@Query() q: any) { return this.admin.getAdminProperties(q); }

  @Get('properties/:id')
  @Roles('admin', 'super_admin')
  adminPropertyDetail(@Param('id', ParseUUIDPipe) id: string) { return this.admin.getAdminPropertyDetail(id); }

  @Patch('properties/:id')
  @Roles('admin', 'super_admin')
  updateAdminProperty(@Param('id', ParseUUIDPipe) id: string, @Body() dto: Record<string, any>) {
    return this.admin.updateAdminProperty(id, dto);
  }

  @Delete('properties/:id')
  @Roles('super_admin')
  @HttpCode(204)
  deleteAdminProperty(@Param('id', ParseUUIDPipe) id: string) { return this.admin.deleteAdminProperty(id); }

  @Post('properties/:id/publish')
  @Roles('admin', 'super_admin')
  publishAdminProperty(@Param('id', ParseUUIDPipe) id: string) { return this.admin.publishAdminProperty(id); }

  @Post('properties/:id/unpublish')
  @Roles('admin', 'super_admin')
  unpublishAdminProperty(@Param('id', ParseUUIDPipe) id: string) { return this.admin.unpublishAdminProperty(id); }

  // ── System Health ─────────────────────────────────────────────
  @Get('health')
  @Roles('admin', 'super_admin')
  health() { return this.admin.getSystemHealth(); }

  // ── Security ──────────────────────────────────────────────────
  @Get('security')
  @Roles('admin', 'super_admin')
  security() { return this.admin.getSecurityOverview(); }

  // ── Audit Log ─────────────────────────────────────────────────
  @Get('audit-log')
  @Roles('admin', 'super_admin')
  auditLog(@Query() q: any) { return this.admin.getAuditLog(q); }

  // ── Billing / Revenue Overview ────────────────────────────────
  @Get('billing')
  @Roles('admin', 'super_admin', 'agent', 'property_manager')
  billing() { return this.admin.getBillingOverview(); }

  // ── Platform Config ───────────────────────────────────────────
  @Get('config')
  @Roles('admin', 'super_admin')
  config() { return this.admin.getPlatformConfig(); }

  @Patch('config')
  @Roles('super_admin')
  updateConfig(@Body() dto: Record<string, any>) { return this.admin.updatePlatformConfig(dto); }

  // ── Data Export ───────────────────────────────────────────────
  @Get('export/:entity')
  @Roles('admin', 'super_admin')
  async export(@Param('entity') entity: string, @Query() q: any, @Res() res: Response) {
    const data = await this.admin.exportData(entity, q);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${entity}-export-${Date.now()}.json"`);
    res.json(data);
  }

  // ── Team Management (legacy, kept for backward compat) ────────
  @Get('team')
  @Roles('admin', 'super_admin', 'agent')
  async getTeam(@AgencyId() agencyId: string, @Query('page') page = 1, @Query('limit') limit = 50) {
    return this.admin.getTeamMembers(agencyId, +page, +limit);
  }

  @Post('team/invite')
  @Roles('admin', 'super_admin')
  async inviteTeamMember(@AgencyId() agencyId: string, @Body() dto: InviteTeamMemberDto, @CurrentUser('sub') invitedBy: string) {
    return this.admin.inviteTeamMember(agencyId, { ...dto, invitedBy });
  }

  @Patch('team/:id/role')
  @Roles('admin', 'super_admin')
  async updateTeamRole(@AgencyId() agencyId: string, @Param('id') memberId: string, @Body('role') role: string) {
    return this.admin.updateTeamMemberRole(agencyId, memberId, role);
  }

  @Delete('team/:id')
  @Roles('admin', 'super_admin')
  @HttpCode(204)
  async removeTeamMember(@AgencyId() agencyId: string, @Param('id') memberId: string) {
    return this.admin.removeTeamMember(agencyId, memberId);
  }

  // ── Bulk Agent Creation ─────────────────────────────
  @Post('agents/bulk-create')
  @Roles('admin', 'super_admin')
  async bulkCreateAgents(@Body() dto: { agents: BulkCreateAgentsDto[] }, @CurrentUser('sub') invitedBy: string) {
    return this.admin.bulkCreateAgents(dto.agents.map(a => ({ name: a.name, email: a.email, region: a.region, website: a.website, firstName: a.firstName, lastName: a.lastName })), invitedBy);
  }

  // ── Bulk Operations ────────────────────────────────
  @Post('bulk/users/role')
  @Roles('super_admin')
  bulkChangeRoles(@Body() dto: BulkRoleChangeDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkChangeRoles(dto.ids, dto.role, adminId);
  }

  @Post('bulk/users/status')
  @Roles('admin', 'super_admin')
  bulkChangeStatus(@Body() dto: BulkStatusChangeDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkChangeStatus(dto.ids, dto.status, adminId);
  }

  @Post('bulk/users/delete')
  @Roles('super_admin')
  @HttpCode(200)
  bulkDeleteUsers(@Body() dto: BulkDeleteDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkDeleteUsers(dto.ids, adminId);
  }

  @Post('bulk/properties/publish')
  @Roles('admin', 'super_admin')
  bulkPublishProperties(@Body() dto: BulkPublishDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkPublishProperties(dto.ids, adminId);
  }

  @Post('bulk/properties/unpublish')
  @Roles('admin', 'super_admin')
  bulkUnpublishProperties(@Body() dto: BulkPublishDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkUnpublishProperties(dto.ids, adminId);
  }

  @Post('bulk/properties/delete')
  @Roles('super_admin')
  @HttpCode(200)
  bulkDeleteProperties(@Body() dto: BulkDeleteDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkDeleteProperties(dto.ids, adminId);
  }

  @Post('bulk/properties/moderate')
  @Roles('admin', 'super_admin')
  bulkModerateProperties(@Body() dto: BulkModerateDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkModerateProperties(dto.ids, dto.action, dto.reason, adminId);
  }

  @Post('bulk/agencies/suspend')
  @Roles('admin', 'super_admin')
  bulkSuspendAgencies(@Body() dto: BulkSuspendDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkSuspendAgencies(dto.ids, dto.reason, adminId);
  }

  @Post('bulk/agencies/unsuspend')
  @Roles('admin', 'super_admin')
  bulkUnsuspendAgencies(@Body() dto: BulkDeleteDto, @CurrentUser('sub') adminId: string) {
    return this.admin.bulkUnsuspendAgencies(dto.ids, adminId);
  }
}
