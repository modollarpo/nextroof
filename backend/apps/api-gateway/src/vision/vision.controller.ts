import { Controller, Get, Post, Body, Param, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { VisionService } from './vision.service';

@Controller('vision')
@UseGuards(JwtAuthGuard, RolesGuard)
export class VisionController {
  constructor(private readonly svc: VisionService) {}

  @Post('property/:propertyId/analyse')
  @Roles('agent','property_manager','admin','super_admin')
  analyse(@Param('propertyId') id: string, @Body() body: { images: any[] }, @Req() req: any) {
    return this.svc.analyseProperty(id, body.images, req.user.agencyId, req.user.id);
  }

  @Get('property/:propertyId/latest')
  latest(@Param('propertyId') id: string) { return this.svc.getLatestAnalysis(id); }

  @Get('analysis/:analysisId')
  get(@Param('analysisId') id: string) { return this.svc.getAnalysis(id); }
}
