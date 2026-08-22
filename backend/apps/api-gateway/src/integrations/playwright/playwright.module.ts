import { Module, Global } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { PlaywrightPoolService } from './playwright-pool.service';
import { PortalScraperAdapter } from './portal-scraper.adapter';
import { ContractorVerificationScraper } from './contractor-verification.scraper';
import { MarketDataCollector } from './market-data.collector';
import { AgencyWebsiteConnector } from './agency-website.connector';
import { PlaywrightController } from './playwright.controller';

@Global()
@Module({
  imports: [ConfigModule, HttpModule.register({ timeout: 20000 })],
  controllers: [PlaywrightController],
  providers: [
    PlaywrightPoolService,
    PortalScraperAdapter,
    ContractorVerificationScraper,
    MarketDataCollector,
    AgencyWebsiteConnector,
  ],
  exports: [
    PlaywrightPoolService,
    PortalScraperAdapter,
    ContractorVerificationScraper,
    MarketDataCollector,
    AgencyWebsiteConnector,
  ],
})
export class PlaywrightModule {}
