import { Controller, Post, Body, HttpCode, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiBody } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Public } from '../common/decorators/decorators';
import { VerifiedIdService } from './verified-id.service';

@ApiTags('Verification · Entra Verified ID')
@Controller('verification/verified-id')
export class VerifiedIdController {
  constructor(private readonly svc: VerifiedIdService) {}

  @Post('presentation')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('agent', 'property_manager', 'admin', 'super_admin')
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Create an Entra Verified ID presentation (verification) request — returns deep-link/QR URL',
  })
  @ApiBody({
    schema: {
      properties: {
        purpose: { type: 'string', example: 'Verify your identity to NextRoof' },
        credentialType: { type: 'string', example: 'VerifiedIdentityCredential' },
        state: { type: 'string', description: 'Optional caller correlation token' },
      },
    },
  })
  createPresentation(@Body() body: { purpose?: string; credentialType?: string; state?: string }) {
    return this.svc.createPresentationRequest(body ?? {});
  }

  @Post('callback')
  @Public()
  @HttpCode(200)
  @ApiOperation({ summary: 'Entra Verified ID callback (called by Microsoft after user scans/presents)' })
  handleCallback(@Body() body: Record<string, any>) {
    return this.svc.handleCallback(body ?? {});
  }
}
