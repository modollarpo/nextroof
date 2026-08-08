import { Controller, Get, Post, Body, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { VerificationService } from './verification.service';

@ApiTags('Verification')
@Controller('verification')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VerificationController {
  constructor(private readonly verificationService: VerificationService) {}

  @Get('aml/:agentId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Check AML requirements for agent' })
  @ApiQuery({ name: 'country', required: false, schema: { default: 'GB' } })
  async verifyAML(
    @Param('agentId') agentId: string,
    @Query('country') country: string = 'GB',
  ) {
    return this.verificationService.verifyAML(agentId, country);
  }

  @Get('professional/:agentId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Check professional membership' })
  @ApiQuery({ name: 'country', required: false, schema: { default: 'GB' } })
  async verifyProfessional(
    @Param('agentId') agentId: string,
    @Query('country') country: string = 'GB',
  ) {
    return this.verificationService.verifyProfessionalMembership(agentId, country);
  }

  @Post('identity/:agentId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Submit identity documents for verification' })
  async verifyIdentity(
    @Param('agentId') agentId: string,
    @Body() documents: { type: string; url: string }[],
  ) {
    return this.verificationService.verifyIdentity(agentId, documents);
  }

  @Get('trust-score/:agentId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Calculate agent trust score' })
  async getTrustScore(@Param('agentId') agentId: string) {
    return this.verificationService.calculateTrustScore(agentId);
  }

  @Get('partner/:partnerId')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Verify partner credentials' })
  @ApiQuery({ name: 'type', required: true })
  async verifyPartner(
    @Param('partnerId') partnerId: string,
    @Query('type') type: string,
  ) {
    return this.verificationService.verifyPartner(partnerId, type);
  }
}
