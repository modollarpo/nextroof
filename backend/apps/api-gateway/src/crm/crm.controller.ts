import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe, HttpCode, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CrmService } from './crm.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import {
  CreateLeadDto, UpdateLeadDto, UpdateLeadStageDto,
  ScheduleViewingDto, UpdateViewingStatusDto,
  SubmitOfferDto, UpdateOfferStatusDto, RespondOfferDto,
  UpdateSaleProgressionDto, CreateCrmCommunicationDto,
} from './dto/crm.dto';

@ApiTags('CRM') @ApiBearerAuth()
@Controller('crm') @UseGuards(JwtAuthGuard, RolesGuard)
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get('dashboard') @Roles('agent','property_manager','admin','super_admin')
  dashboard(@AgencyId() aid: string, @Query('agentId') agentId?: string) { return this.crm.getDashboard(aid, agentId); }

  @Get('pipeline/stats') @Roles('agent','property_manager','admin','super_admin')
  pipelineStats(@AgencyId() aid: string, @Query('agentId') agentId?: string) { return this.crm.getPipelineStats(aid, agentId); }

  @Get('leads') @Roles('agent','property_manager','admin','super_admin')
  getLeads(@AgencyId() aid: string, @Query() q: any) { return this.crm.getLeads(aid, q); }

  @Post('leads') @Roles('agent','property_manager','admin','super_admin')
  createLead(@Body() dto: CreateLeadDto, @AgencyId() aid: string) { return this.crm.createLead(dto, aid); }

  @Get('leads/:id') @Roles('agent','property_manager','admin','super_admin')
  getLead(@Param('id', ParseUUIDPipe) id: string, @AgencyId() aid: string) { return this.crm.getLead(id, aid); }

  @Patch('leads/:id') @Roles('agent','property_manager','admin','super_admin')
  updateLead(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLeadDto, @AgencyId() aid: string) { return this.crm.updateLead(id, dto, aid); }

  @Patch('leads/:id/stage') @Roles('agent','property_manager','admin','super_admin')
  updateStage(@Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateLeadStageDto, @CurrentUser('sub') uid: string, @AgencyId() aid: string) {
    return this.crm.updateLeadStage(id, body.stage, uid, aid, body);
  }

  @Post('leads/:id/notes') @Roles('agent','property_manager','admin','super_admin')
  addLeadNote(@Param('id', ParseUUIDPipe) id: string, @Body('content') content: string, @AgencyId() aid: string) {
    return this.crm.addLeadNote(id, aid, content);
  }

  @Get('viewings')
  getViewings(@AgencyId() aid: string, @CurrentUser('sub') uid: string, @CurrentUser('role') role: string, @Query() q: any) {
    return this.crm.getViewings(aid, q, uid, role);
  }

  @Post('viewings')
  scheduleViewing(@Body() dto: ScheduleViewingDto, @AgencyId() aid: string, @CurrentUser('sub') uid: string, @CurrentUser('role') role: string) {
    return this.crm.scheduleViewing(dto, aid, uid, role);
  }

  @Patch('viewings/:id/status') @Roles('agent','property_manager','admin','super_admin')
  viewingStatus(@Param('id', ParseUUIDPipe) id: string, @Body() b: UpdateViewingStatusDto, @AgencyId() aid: string) {
    return this.crm.updateViewingStatus(id, b.status, b.notes, aid);
  }

  @Get('offers')
  getOffers(@AgencyId() aid: string, @CurrentUser('sub') uid: string, @CurrentUser('role') role: string, @Query() q: any) {
    return this.crm.getOffers(aid, uid, role, q);
  }

  @Post('offers') @Roles('agent','property_manager','admin','super_admin','tenant','landlord','buyer','investor')
  submitOffer(@Body() dto: SubmitOfferDto, @AgencyId() aid: string, @CurrentUser('sub') uid: string, @CurrentUser('role') role: string, @CurrentUser('currency') currency: string) {
    return this.crm.submitOffer(dto, aid, uid, role, currency);
  }

  @Patch('offers/:id/status') @Roles('agent','property_manager','admin','super_admin','landlord')
  async updateOfferStatus(@Param('id') id: string, @Body() dto: UpdateOfferStatusDto, @CurrentUser('sub') userId: string, @AgencyId() agencyId: string) {
    return this.crm.respondToOffer(id, dto.status, userId, agencyId, dto.counterAmount);
  }

  @Patch('offers/:id/respond') @Roles('agent','property_manager','admin','super_admin','landlord')
  respondOffer(@Param('id', ParseUUIDPipe) id: string, @Body() b: RespondOfferDto, @CurrentUser('sub') uid: string, @AgencyId() aid: string) {
    return this.crm.respondToOffer(id, b.response, uid, aid, b.counterAmount);
  }

  @Post('sale-progressions') @Roles('agent','property_manager','admin','super_admin')
  createProgression(@Body('offerId') offerId: string, @AgencyId() aid: string) { return this.crm.createSaleProgression(offerId, aid); }

  @Patch('sale-progressions/:id') @Roles('agent','property_manager','admin','super_admin')
  updateProgression(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateSaleProgressionDto, @AgencyId() aid: string) {
    return this.crm.updateSaleProgression({ saleId: id, ...dto }, aid);
  }

  @Post('communications') @Roles('agent','property_manager','admin','super_admin')
  createComm(@Body() dto: CreateCrmCommunicationDto, @CurrentUser('sub') uid: string, @AgencyId() aid: string) { return this.crm.createCommunication(dto, uid, aid); }

  @Get('communications/thread/:threadId') @Roles('agent','property_manager','admin','super_admin')
  getThread(@Param('threadId') tid: string, @AgencyId() aid: string) { return this.crm.getThreadMessages(tid, aid); }
}
