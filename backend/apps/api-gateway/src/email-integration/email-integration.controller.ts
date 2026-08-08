import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { EmailIntegrationService } from './email-integration.service';
import {
  ConnectEmailDto, SendEmailDto, CreateEmailTemplateDto,
  UpdateEmailTemplateDto, FilterEmailsDto, SyncEmailDto,
} from './dto';

@ApiTags('Email Integration') @ApiBearerAuth()
@Controller('email') @UseGuards(JwtAuthGuard, RolesGuard)
export class EmailIntegrationController {
  constructor(private readonly emailService: EmailIntegrationService) {}

  @Post('connect')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  connect(
    @CurrentUser('sub') userId: string,
    @AgencyId() agencyId: string,
    @Body() dto: ConnectEmailDto,
  ) {
    return this.emailService.connectEmail(userId, agencyId, dto);
  }

  @Delete('connections/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @HttpCode(204)
  disconnect(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.emailService.disconnectEmail(id, userId);
  }

  @Get('connections')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  getConnections(@CurrentUser('sub') userId: string, @AgencyId() agencyId: string) {
    return this.emailService.getConnections(userId, agencyId);
  }

  @Post('sync')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  sync(@AgencyId() agencyId: string, @Body() dto: SyncEmailDto) {
    return this.emailService.syncEmails(dto.connectionId, agencyId);
  }

  @Post('send')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  send(
    @CurrentUser('sub') userId: string,
    @AgencyId() agencyId: string,
    @Body() dto: SendEmailDto,
  ) {
    return this.emailService.sendEmail(dto, userId, agencyId);
  }

  @Get('threads')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiQuery({ name: 'leadId', required: false })
  @ApiQuery({ name: 'clientId', required: false })
  @ApiQuery({ name: 'propertyId', required: false })
  @ApiQuery({ name: 'category', required: false })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  getThreads(
    @AgencyId() agencyId: string,
    @Query('leadId') leadId?: string,
    @Query('clientId') clientId?: string,
    @Query('propertyId') propertyId?: string,
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.emailService.getThreads(agencyId, {
      leadId, clientId, propertyId, category, search,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('threads/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  getThread(@Param('id') id: string) {
    return this.emailService.getThread(id);
  }

  @Get('messages')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  getEmails(@AgencyId() agencyId: string, @Query() filters: FilterEmailsDto) {
    return this.emailService.getEmails(agencyId, filters);
  }

  @Patch('messages/:id/read')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @HttpCode(204)
  markRead(@Param('id') id: string) {
    return this.emailService.markRead(id);
  }

  @Patch('messages/:id/star')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @HttpCode(204)
  markStarred(@Param('id') id: string) {
    return this.emailService.markStarred(id);
  }

  @Post('threads/:id/archive')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @HttpCode(204)
  archiveThread(@Param('id') id: string) {
    return this.emailService.archiveThread(id);
  }

  @Get('templates')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiQuery({ name: 'category', required: false })
  getTemplates(@AgencyId() agencyId: string, @Query('category') category?: string) {
    return this.emailService.getTemplates(agencyId, category);
  }

  @Post('templates')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  createTemplate(@AgencyId() agencyId: string, @Body() dto: CreateEmailTemplateDto) {
    return this.emailService.createTemplate(dto, agencyId);
  }

  @Patch('templates/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  updateTemplate(
    @Param('id') id: string,
    @AgencyId() agencyId: string,
    @Body() dto: UpdateEmailTemplateDto,
  ) {
    return this.emailService.updateTemplate(id, dto, agencyId);
  }

  @Delete('templates/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @HttpCode(204)
  deleteTemplate(@Param('id') id: string, @AgencyId() agencyId: string) {
    return this.emailService.deleteTemplate(id, agencyId);
  }

  @Post('templates/:id/render')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  renderTemplate(
    @Param('id') id: string,
    @Body('variables') variables: Record<string, string>,
  ) {
    return this.emailService.renderTemplate(id, variables);
  }

  @Get('stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiQuery({ name: 'dateFrom', required: false })
  @ApiQuery({ name: 'dateTo', required: false })
  getStats(
    @AgencyId() agencyId: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
  ) {
    return this.emailService.getEmailStats(agencyId, dateFrom, dateTo);
  }
}
