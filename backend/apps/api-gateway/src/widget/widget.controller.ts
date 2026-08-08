import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { WidgetService } from './widget.service';

@Controller('widget')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WidgetController {
  constructor(private readonly widget: WidgetService) {}

  @Get(':agencyId/listings')
  @Public()
  async listings(
    @Param('agencyId') agencyId: string,
    @Query('limit') limit?: string,
    @Query('display') display?: string,
  ) {
    return this.widget.getListings(
      agencyId,
      limit ? parseInt(limit, 10) : 12,
      (display as 'grid' | 'list' | 'map') || 'grid',
    );
  }
}
