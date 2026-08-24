import { Controller, Get, Post, Body, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { AgencyId } from '../../common/decorators/agency-id.decorator';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { PortalScraperAdapter } from './portal-scraper.adapter';
import { ContractorVerificationScraper } from './contractor-verification.scraper';
import { MarketDataCollector } from './market-data.collector';
import { AgencyWebsiteConnector } from './agency-website.connector';
import {
  PortalSearchDto, ScrapePortalDto, ScreenshotListingDto,
  VerifyRegistrationDto, VerifyCardDto, VerifyCertificateDto, VerifyMemberDto, VerifyTrustMarkDto, VerifyAllDto,
  PostcodeQueryDto, AddressQueryDto, UrlQueryDto,
  ScrapeAgencyDto, ScrapeAgencyListingsDto,
} from './dto/playwright.dto';

@ApiTags('Playwright Automation')
@Controller('playwright')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PlaywrightController {
  constructor(
    private readonly portalScraper: PortalScraperAdapter,
    private readonly contractorScraper: ContractorVerificationScraper,
    private readonly marketData: MarketDataCollector,
    private readonly agencyConnector: AgencyWebsiteConnector,
  ) {}

  // ── Portal Scraping ────────────────────────────────────────
  @Post('portal/search')
  @Roles('admin','super_admin')
  @ApiOperation({ summary: 'Search property portals' })
  async searchPortals(@Body() dto: PortalSearchDto, @AgencyId() aid?: string) {
    return this.portalScraper.searchAllPortals(dto.postcode, { ...dto, agencyId: aid });
  }

  @Post('portal/rightmove')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Scrape Rightmove listings' })
  async scrapeRightmove(@Body() dto: ScrapePortalDto) {
    return this.portalScraper.scrapeRightmove(dto.postcode, dto as any);
  }

  @Post('portal/zoopla')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Scrape Zoopla listings' })
  async scrapeZoopla(@Body() dto: ScrapePortalDto) {
    return this.portalScraper.scrapeZoopla(dto.postcode, dto as any);
  }

  @Post('portal/import-url')
  @Roles('admin','super_admin')
  @ApiOperation({ summary: 'Import a single listing from a portal URL' })
  async importFromUrl(@Body() dto: { url: string }) {
    return this.portalScraper.importFromUrl(dto.url);
  }

  @Post('portal/screenshot')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Screenshot a property listing' })
  async screenshotListing(@Body() dto: ScreenshotListingDto) {
    const screenshot = await this.portalScraper.screenshotListing(dto.url);
    return { screenshot };
  }

  // ── Contractor Verification ────────────────────────────────
  @Post('verify/gas-safe')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Verify Gas Safe registration via web scraping' })
  async verifyGasSafe(@Body() dto: VerifyRegistrationDto) {
    return this.contractorScraper.verifyGasSafe(dto.registrationNumber);
  }

  @Post('verify/cscs')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Verify CSCS card via web scraping' })
  async verifyCSCS(@Body() dto: VerifyCardDto) {
    return this.contractorScraper.verifyCSCS(dto.cardNumber);
  }

  @Post('verify/niceic')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Verify NICEIC certificate via web scraping' })
  async verifyNICEIC(@Body() dto: VerifyCertificateDto) {
    return this.contractorScraper.verifyNICEIC(dto.certificateNumber);
  }

  @Post('verify/checkatrade')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Verify Checkatrade membership via web scraping' })
  async verifyCheckatrade(@Body() dto: VerifyMemberDto) {
    return this.contractorScraper.verifyCheckatrade(dto.memberId);
  }

  @Post('verify/trustmark')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Verify TrustMark registration via web scraping' })
  async verifyTrustMark(@Body() dto: VerifyTrustMarkDto) {
    return this.contractorScraper.verifyTrustMark(dto.trustMarkId);
  }

  @Post('verify/all')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Verify all contractor credentials via web scraping' })
  async verifyAll(@Body() dto: VerifyAllDto) {
    return this.contractorScraper.verifyAll(dto.contractorId, dto);
  }

  // ── Market Data ────────────────────────────────────────────
  @Post('market/schools')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get school ratings from Ofsted' })
  async getSchools(@Body() dto: PostcodeQueryDto) {
    return this.marketData.getSchoolRatings(dto.postcode);
  }

  @Post('market/crime')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get crime statistics from Police.uk' })
  async getCrime(@Body() dto: PostcodeQueryDto) {
    return this.marketData.getCrimeStats(dto.postcode);
  }

  @Post('market/flood')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get flood risk from Environment Agency' })
  async getFlood(@Body() dto: PostcodeQueryDto) {
    return this.marketData.getFloodRisk(dto.postcode);
  }

  @Post('market/council-tax')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get council tax band' })
  async getCouncilTax(@Body() dto: AddressQueryDto) {
    return this.marketData.getCouncilTaxBand(dto.address);
  }

  @Post('market/sold-prices')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get sold prices from Land Registry' })
  async getSoldPrices(@Body() dto: PostcodeQueryDto) {
    return this.marketData.getSoldPrices(dto.postcode);
  }

  @Post('market/broadband')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get broadband speed data' })
  async getBroadband(@Body() dto: PostcodeQueryDto) {
    return this.marketData.getBroadbandSpeed(dto.postcode);
  }

  @Post('market/area-report')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Get comprehensive area report' })
  async getAreaReport(@Body() dto: PostcodeQueryDto) {
    return this.marketData.getAreaReport(dto.postcode);
  }

  // ── Agency Website Scraping ────────────────────────────────
  @Post('agency/detect')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Auto-detect agency website platform' })
  async detectAgencyPlatform(@Body() dto: UrlQueryDto) {
    const platform = await this.agencyConnector.detectPlatform(dto.url);
    return { platform, url: dto.url };
  }

  @Post('agency/scrape')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Scrape agency website for listings, info, and branches' })
  async scrapeAgency(@Body() dto: ScrapeAgencyDto) {
    return this.agencyConnector.scrapeAgency({
      url: dto.url,
      name: dto.name,
      platform: dto.platform as any,
      scrapeListings: dto.scrapeListings ?? true,
      scrapeContact: dto.scrapeContact ?? true,
      scrapeBranches: dto.scrapeBranches ?? false,
    });
  }

  @Post('agency/listings')
  @Roles('agent','property_manager','admin','super_admin')
  @ApiOperation({ summary: 'Scrape only listings from agency website' })
  async scrapeAgencyListings(@Body() dto: ScrapeAgencyListingsDto) {
    return this.agencyConnector.scrapeAgency({
      url: dto.url,
      platform: dto.platform as any,
      scrapeListings: true,
      scrapeContact: false,
      scrapeBranches: false,
    });
  }
}
