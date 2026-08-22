import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Public } from '../common/decorators/public.decorator';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { TradesService } from './trades.service';

@ApiTags('Trades')
@Controller('trades')
@UseGuards(JwtAuthGuard, RolesGuard)
export class TradesController {
  constructor(private readonly tradesService: TradesService) {}

  @Get('nearby')
  @Public()
  @ApiOperation({ summary: 'Find trusted local tradespeople near a property' })
  @ApiQuery({ name: 'lat', required: true })
  @ApiQuery({ name: 'lng', required: true })
  @ApiQuery({ name: 'trade', required: false })
  @ApiQuery({ name: 'radiusKm', required: false, schema: { default: 10 } })
  async findNearby(
    @Query('lat') lat: number,
    @Query('lng') lng: number,
    @Query('trade') trade?: string,
    @Query('radiusKm') radiusKm?: number,
  ) {
    return this.tradesService.findNearby(
      Number(lat), Number(lng),
      trade,
      radiusKm ? Number(radiusKm) : 10,
    );
  }
}
