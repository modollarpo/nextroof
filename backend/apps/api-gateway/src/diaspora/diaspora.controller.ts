import { Controller, Get, Post, Body, Param, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { DiasporaService } from './diaspora.service';

@Controller('diaspora')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DiasporaController {
  constructor(private readonly svc: DiasporaService) {}

  @Post('quote')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  quote(@Body() body: any, @Req() req: any) {
    return this.svc.getQuote(body.fromCurrency, body.toCurrency, body.sourceAmount, req.user.id);
  }

  @Post('transfer')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  initiate(@Body() body: any, @Req() req: any) {
    return this.svc.initiateTransfer(req.user.id, body.type, body.sourceCurrency, body.sourceAmount, body.destCurrency, body.destCountry, body.propertyId, body.tenancyId);
  }

  @Post('transfer/:intentId/submit')
  @Roles('agent','property_manager','admin','super_admin','landlord')
  submit(@Param('intentId') id: string, @Body() body: any, @Req() req: any) {
    return this.svc.submitTransfer(id, req.user.id, body);
  }
  @Get('rates')
  getLiveRates() {
    return this.svc.getLiveRates();
  }

}
