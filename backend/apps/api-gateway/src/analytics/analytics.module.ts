import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';
import { Property, Tenancy, MaintenanceRequest } from '../common/entities/entities';
import { Transaction } from '../payments/payments.entities';
import { CurrencyService } from '../common/services/currency.service';
import { MarketIntelligenceService } from '../common/services/market-intelligence.service';
import { ValuationSharedModule } from '@nextroof/valuation-shared';
import { DiasporaModule } from '../diaspora/diaspora.module';

@Module({
  imports: [
    ValuationSharedModule,
    DiasporaModule,
    ConfigModule,
    TypeOrmModule.forFeature([Property, Tenancy, Transaction, MaintenanceRequest]),
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, CurrencyService, MarketIntelligenceService],
  exports: [AnalyticsService, CurrencyService, MarketIntelligenceService],
})
export class AnalyticsModule {}
