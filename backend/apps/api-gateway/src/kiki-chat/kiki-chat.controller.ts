import { Controller, Get, Post, Delete, Put, Param, Query, Body, UseGuards, ParseUUIDPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { KikiChatService } from './kiki-chat.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public, AgencyId, CurrentUser } from '../common/decorators/decorators';

@ApiTags('Kiki Chat') @ApiBearerAuth()
@Controller('kiki/chat') @UseGuards(JwtAuthGuard, RolesGuard)
export class KikiChatController {
  constructor(private readonly svc: KikiChatService) {}

  @Post()
  @Public()
  @ApiOperation({ summary: 'Public Kiki chat (no auth) used by the frontend widget' })
  chat(@Body() dto: { message: string; context?: Array<{ role: string; content: string }> }) {
    return this.svc.publicChat(dto.message, dto.context);
  }

  @Post('sessions')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Create a new chat session' })
  create(
    @Body() dto: { tenantId?: string; tenancyId?: string; role?: string },
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.svc.createSession(agencyId, userId, dto.tenantId, dto.tenancyId, dto.role);
  }

  @Get('sessions')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'List chat sessions' })
  listSessions(@AgencyId() agencyId: string, @Query() q: any) {
    return this.svc.listSessions(agencyId, q);
  }

  @Get('sessions/stats')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Chat session statistics' })
  getStats(@AgencyId() agencyId: string) {
    return this.svc.getStats(agencyId);
  }

  @Get('sessions/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get chat session detail' })
  getSession(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getSession(id, agencyId);
  }

  @Delete('sessions/:id')
  @Roles('agent','property_manager', 'admin', 'super_admin')
  @ApiOperation({ summary: 'Delete a chat session and its history' })
  deleteSession(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.deleteSession(id, agencyId);
  }

  @Put('sessions/:id/close')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Close a chat session' })
  closeSession(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.closeSession(id, agencyId);
  }

  @Put('sessions/:id/reopen')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Reopen a closed chat session' })
  reopenSession(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.reopenSession(id, agencyId);
  }

  @Post('sessions/:id/messages')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Send a message and get AI response' })
  sendMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: { message: string },
    @AgencyId() agencyId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.svc.sendMessage(id, agencyId, dto.message, userId);
  }

  @Get('sessions/:id/history')
  @Roles('agent','property_manager', 'admin', 'super_admin', 'landlord')
  @ApiOperation({ summary: 'Get message history for a session' })
  getHistory(@Param('id', ParseUUIDPipe) id: string, @AgencyId() agencyId: string) {
    return this.svc.getHistory(id, agencyId);
  }
}
