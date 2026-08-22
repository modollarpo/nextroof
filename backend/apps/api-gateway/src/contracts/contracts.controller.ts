import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards, ParseUUIDPipe, Req, DefaultValuePipe, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ContractsService } from './contracts.service';
import { HandshakeService } from './handshake.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';

@ApiTags('Contracts') @ApiBearerAuth()
@Controller('contracts') @UseGuards(JwtAuthGuard, RolesGuard)
export class ContractsController {
  constructor(
    private readonly contracts: ContractsService,
    private readonly handshakes: HandshakeService,
  ) {}

  @Get('handshakes') @Roles('agent','property_manager','admin','super_admin','landlord','tenant','investor')
  listHandshakes(
    @AgencyId() aid: string,
    @Query('status') status?: string,
    @Query('limit', new DefaultValuePipe(40), ParseIntPipe) limit?: number,
  ) {
    return this.handshakes.list(aid, status, limit);
  }

  @Patch('handshakes/:id/:action') @Roles('agent','property_manager','admin','super_admin','landlord','tenant')
  respondHandshake(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('action') action: 'accept' | 'decline',
    @AgencyId() aid: string,
    @CurrentUser('sub') uid: string,
  ) {
    return this.handshakes.respond(id, action, aid, uid);
  }

  @Get()
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','investor')
  list(@AgencyId() aid: string, @Query() q: any) {
    return this.contracts.list(aid, q);
  }

  @Post() @Roles('agent','property_manager','admin','super_admin')
  create(@Body() dto: any, @AgencyId() aid: string, @CurrentUser('sub') uid: string) {
    return this.contracts.createContract({ ...dto, agencyId: aid }, uid);
  }

  @Get('templates')
  @Roles('agent','property_manager','admin','super_admin','landlord','tenant','investor')
  templates(@Query('type') type?: string, @Query('region') region?: string) {
    return this.contracts.listTemplates(type, region);
  }

  @Post(':id/resend-signature')
  @Roles('agent','property_manager','admin','super_admin')
  resendSignature(@Param('id', ParseUUIDPipe) id: string, @Body() dto: { partyId: string }, @CurrentUser('sub') uid: string) {
    return this.contracts.resendSignature(id, dto?.partyId ?? 'all', uid);
  }

  @Patch(':id/void')
  @Roles('agent','property_manager','admin','super_admin')
  voidContract(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) {
    return this.contracts.voidContract(id, uid);
  }

  @Get(':id')
  getOne(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) {
    return this.contracts.getContract(id, uid);
  }

  @Post(':id/sign')
  @Roles('agent','property_manager','admin','super_admin','tenant')
  sign(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string, @Req() req: any) {
    return this.contracts.signContract({
      contractId: id,
      userId: uid,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] || 'unknown',
    });
  }

  @Get(':id/download')
  download(@Param('id', ParseUUIDPipe) id: string, @CurrentUser('sub') uid: string) {
    return this.contracts.getDownloadUrl(id, uid);
  }

  @Get(':id/audit-trail') @Roles('agent','property_manager','admin','super_admin','investor')
  auditTrail(@Param('id', ParseUUIDPipe) id: string) {
    return this.contracts.getAuditTrail(id);
  }
}
