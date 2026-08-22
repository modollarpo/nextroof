import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { HousePricesService } from './house-prices.service';

@Controller('house-prices')
export class HousePricesController {
  constructor(private readonly svc: HousePricesService) {}

  @Get('search') @Public()
  search(
    @Query('q') q: string,
    @Query('radiusKm') radiusKm?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.svc.search(q || '', Number(radiusKm) || 2, Number(page) || 1, Number(limit) || 20);
  }
}
