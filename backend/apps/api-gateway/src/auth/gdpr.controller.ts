// backend/src/auth/gdpr.controller.ts — GDPR Art.15/17/20
import {
  Controller, Post, Get, Body, Req, Res,
  UseGuards, HttpCode, HttpStatus, Logger,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsEmail } from 'class-validator';
import { Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { GdprService } from './gdpr.service';

class ErasureDto {
  @IsString() @IsNotEmpty() reason: string;
  @IsEmail() confirmEmail: string;
}

@ApiTags('GDPR')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('gdpr')
export class GdprController {
  private readonly log = new Logger(GdprController.name);
  constructor(private readonly gdpr: GdprService) {}

  /** Art.15 — Subject Access Request */
  @Get('export')
  @ApiOperation({ summary: 'Download all personal data (SAR)' })
  async sar(@Req() req: any, @Res() res: Response) {
    const data = await this.gdpr.exportUserData(req.user.sub);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition',
      `attachment; filename="nextroof-data-${Date.now()}.json"`);
    res.setHeader('Cache-Control', 'no-store, no-cache');
    this.log.log(`SAR exported for user ${req.user.sub}`);
    return res.status(200).send(JSON.stringify(data, null, 2));
  }

  /** Art.20 — Data Portability */
  @Get('portability')
  @ApiOperation({ summary: 'Portable data copy (Art.20)' })
  async portability(@Req() req: any, @Res() res: Response) {
    const data = await this.gdpr.exportPortableData(req.user.sub);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition',
      `attachment; filename="nextroof-portable-${Date.now()}.json"`);
    return res.status(200).send(JSON.stringify(data, null, 2));
  }

  /** Art.17 — Right to Erasure */
  @Post('erasure')
  @Roles('admin','super_admin')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Request account erasure (Art.17)',
    description: `
Initiates deletion of personal data. Some records are retained by law:
- Tenancy records: 6 years (UK Landlord & Tenant Act)
- Financial records: 7 years (HMRC)
- Anonymised audit logs: 3 years (fraud prevention)
Processing time: up to 30 days.`,
  })
  async requestErasure(@Req() req: any, @Body() dto: ErasureDto) {
    const { sub: userId, email } = req.user;
    if (dto.confirmEmail?.toLowerCase() !== email?.toLowerCase()) {
      return { success: false, message: 'Email confirmation does not match.' };
    }
    const blockers = await this.gdpr.checkErasureBlockers(userId);
    if (blockers.length) return { success: false, blocked: true, blockers };
    const requestId = await this.gdpr.queueErasure(userId, dto.reason);
    this.log.log(`Erasure queued: ${requestId}`);
    return {
      success: true, requestId,
      message: 'Request received. Data will be deleted within 30 days.',
      estimatedCompletion: new Date(Date.now() + 30*86400*1000).toISOString(),
    };
  }
}
