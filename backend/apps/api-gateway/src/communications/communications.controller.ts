import { Controller, Post, Get, Body, UseGuards, HttpCode } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { CommunicationsService, Channel, TemplateKey } from './communications.service';
import { PropertyMatchAlertDto } from './dto/communications.dto';

@ApiTags('Communications') @ApiBearerAuth()
@Controller('communications') @UseGuards(JwtAuthGuard, RolesGuard)
export class CommunicationsController {
  constructor(private readonly comms: CommunicationsService) {}

  @Post('send') @Roles('agent','property_manager','admin','super_admin')
  send(@Body() body: { to: string; channel: Channel; template: TemplateKey; variables: Record<string,string> }, @AgencyId() agencyId: string) {
    return this.comms.send({ ...body, agencyId });
  }

  @Post('property-match') @Roles('agent','property_manager','admin','super_admin') @HttpCode(204)
  propertyMatch(@Body() body: PropertyMatchAlertDto, @AgencyId() agencyId: string) {
    return this.comms.sendPropertyMatchAlert({ ...body, agencyId });
  }

  @Post('opt-out') @HttpCode(204)
  optOut(@Body('channel') channel: Channel, @CurrentUser('sub') uid: string) {
    return this.comms.optOut(uid, channel);
  }

  @Get('stats') @Roles('admin','super_admin','agent')
  stats(@AgencyId() agencyId: string) { return this.comms.getDeliveryStats(agencyId); }
}
