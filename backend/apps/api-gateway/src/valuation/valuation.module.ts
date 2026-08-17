import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ValuationController } from './valuation.controller';
import { ValuationService } from './valuation.service';
import { ValuationSharedModule, Hpi } from '@nextroof/valuation-shared';
import { HttpModule } from '@nestjs/axios';
import { PreMarketService } from './pre-market.service';

@Module({
  imports: [
    ValuationSharedModule,
    TypeOrmModule.forFeature([Hpi]),
    HttpModule
  ],
  controllers: [ValuationController],
  providers: [ValuationService, PreMarketService],
  exports: [ValuationService, PreMarketService],
})
export class ValuationModule {}
