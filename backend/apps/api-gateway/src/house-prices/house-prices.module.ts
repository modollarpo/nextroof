import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HousePricesController } from './house-prices.controller';
import { HousePricesService } from './house-prices.service';
import { DataSource } from 'typeorm';

@Module({
  imports: [],
  controllers: [HousePricesController],
  providers: [HousePricesService],
})
export class HousePricesModule {}
