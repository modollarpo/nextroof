import { Controller, Get, Post, Body, Param, Query, Headers, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AgencyId } from '../common/decorators/agency-id.decorator';
import { MortgageService } from './mortgage.service';
import { AffordabilityDto, RequestDipDto } from './dto/mortgage.dto';

@ApiTags('Mortgage') @ApiBearerAuth()
@Controller('mortgage') @UseGuards(JwtAuthGuard, RolesGuard)
export class MortgageController {
  constructor(
    private readonly svc: MortgageService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  // Public calculator. When the caller supplies a valid Bearer token it
  // is resolved so a verified Open Banking passport can be used.
  @Post('affordability') @Public()
  async affordability(
    @Body() dto: AffordabilityDto,
    @Headers('authorization') authorization?: string,
  ) {
    let userId: string | undefined;
    if (dto.useVerifiedIncome === 'true' || dto.useVerifiedIncome === 'verified') {
      const token = authorization?.replace(/^Bearer\s+/i, '');
      if (token) {
        try {
          const payload = await this.jwt.verifyAsync(token, { secret: this.config.getOrThrow('JWT_SECRET') });
          userId = payload.sub as string;
        } catch { /* anonymous caller — fall back to manual income */ }
      }
    }
    return this.svc.calculateAffordability({
      ...dto,
      userId,
      useVerifiedIncome: !!userId,
    });
  }

  @Get('products') @Public()
  products(@Query('propertyValue') pv: string, @Query('depositAmount') dep: string, @Query('termYears') term: string) {
    return this.svc.compareProducts({ propertyValue: +pv, depositAmount: +dep, termYears: term ? +term : 25 });
  }

  @Post('dip')
  @Roles('tenant','buyer','investor','agent','admin','super_admin')
  requestDip(@Body() dto: RequestDipDto, @CurrentUser('sub') uid: string, @AgencyId() agencyId: string) {
    return this.svc.requestDip(uid, agencyId, dto);
  }

  @Get('dip/:id')
  @Roles('tenant','buyer','investor','agent','admin','super_admin')
  getDip(@Param('id') id: string) { return this.svc.getDip(id); }
}
