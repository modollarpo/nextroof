import { Module, Global, OnModuleInit } from '@nestjs/common';
import { ModuleRef } from '@nestjs/core';

import { TypeOrmModule } from '@nestjs/typeorm';

import { ScheduleModule } from '@nestjs/schedule';

import { AgencyIntegration, Property, Lead, Client } from '../common/entities/entities';

import { KafkaModule } from '../kafka/kafka.module';

import { BaseIntegrationAdapter } from './adapters/base.adapter';

import { IntegrationRegistryService } from './integration-registry.service';

import { IntegrationHealthService } from './integration-health.service';

import { SyncEngineService } from './sync-engine.service';

import { PropertyMapperService } from './property-mapper.service';

import { LeadMapperService } from './lead-mapper.service';

import { PortalLeadIngestionService } from './portal-lead-ingestion.service';

import { IntegrationsController } from './integrations.controller';
// Portal Adapters
import { RightmoveAdapter } from './portals/rightmove.adapter';

import { ZooplaAdapter } from './portals/zoopla.adapter';

import { OnTheMarketAdapter } from './portals/onthemarket.adapter';

import { PrimeLocationAdapter } from './portals/primelocation.adapter';

import { GumtreeAdapter } from './portals/gumtree.adapter';

import { OpenRentAdapter } from './portals/openrent.adapter';

import { SpareRoomAdapter } from './portals/spareRoom.adapter';

import { OnTheMarketCommercialAdapter } from './portals/onthemarket-commercial.adapter';

import { RightmoveCommercialAdapter } from './portals/rightmove-commercial.adapter';

import { OnTheMarketOverseasAdapter } from './portals/onthemarket-overseas.adapter';
import { GuestyAdapter } from './portals/guesty.adapter';
// Compliance Adapters
import { PropertymarkAdapter } from './compliance/propertymark.adapter';

import { ARLAAdapter } from './compliance/arla.adapter';

import { NALAAdapter } from './compliance/nala.adapter';

import { GasSafeRegisterAdapter } from './compliance/gas-safe-register.adapter';

import { EPCDirectAdapter } from './compliance/epc-direct.adapter';

import { NRLAAdapter } from './compliance/nrla.adapter';

import { HousingOmbudsmanAdapter } from './compliance/housing-ombudsman.adapter';

import { DecentHomesAdapter } from './compliance/decent-homes.adapter';
// Accounting Adapters
import { XeroAdapter } from './accounting/xero.adapter';

import { QuickBooksAdapter } from './accounting/quickbooks.adapter';

import { FreeAgentAdapter } from './accounting/freeagent.adapter';

import { SageAdapter } from './accounting/sage.adapter';

import { ReceiptBankAdapter } from './accounting/receipt-bank.adapter';
// Communications Adapters
import { TwilioAdapter } from './communications/twilio.adapter';

import { MessageBirdAdapter } from './communications/messagebird.adapter';

import { RingCentralAdapter } from './communications/ringcentral.adapter';

import { VoIPAdapter } from './communications/voip.adapter';

import { WhatsAppBusinessAdapter } from './communications/whatsapp-business.adapter';
// CRM & Marketing Adapters
import { HubSpotAdapter } from './crm/hubspot.adapter';

import { MailchimpAdapter } from './crm/mailchimp.adapter';

import { CalendlyAdapter } from './crm/calendly.adapter';

import { TypeformAdapter } from './crm/typeform.adapter';

import { GoogleBusinessAdapter } from './crm/google-business.adapter';

import { TrustpilotAdapter } from './crm/trustpilot.adapter';
// Data & Analytics Adapters
import { ONSHousePricesAdapter } from './data/ons-house-prices.adapter';

import { LandRegistryAdapter } from './data/land-registry.adapter';

import { ZooplaValuationAdapter } from './data/zoopla-valuation.adapter';

import { RightmoveHPIAdapter } from './data/rightmove-house-price-index.adapter';

import { MapabilityAdapter } from './data/mapability.adapter';

import { CrimeDataAdapter } from './data/crime-data.adapter';

import { FloodRiskAdapter } from './data/flood-risk.adapter';

import { BroadbandCheckerAdapter } from './data/broadband-checker.adapter';

import { CouncilTaxAdapter } from './data/council-tax.adapter';

import { EnergyCertificateAdapter } from './data/energy-certificate.adapter';
import { UseLandPropertyDataAdapter } from './data/use-land-property-data.adapter';
import { PlaywrightModule } from './playwright/playwright.module';
import { SegmentsModule } from './segments/segments.module';
const portalAdapters = [  RightmoveAdapter, ZooplaAdapter, OnTheMarketAdapter, PrimeLocationAdapter,  GumtreeAdapter, OpenRentAdapter, SpareRoomAdapter, OnTheMarketCommercialAdapter,  RightmoveCommercialAdapter, OnTheMarketOverseasAdapter, GuestyAdapter,];
const complianceAdapters = [  PropertymarkAdapter, ARLAAdapter, NALAAdapter, GasSafeRegisterAdapter,  EPCDirectAdapter, NRLAAdapter, HousingOmbudsmanAdapter, DecentHomesAdapter,];
const accountingAdapters = [  XeroAdapter, QuickBooksAdapter, FreeAgentAdapter, SageAdapter, ReceiptBankAdapter,];
const communicationsAdapters = [  TwilioAdapter, MessageBirdAdapter, RingCentralAdapter, VoIPAdapter, WhatsAppBusinessAdapter,];
const crmAdapters = [  HubSpotAdapter, MailchimpAdapter, CalendlyAdapter, TypeformAdapter,  GoogleBusinessAdapter, TrustpilotAdapter,];
const dataAdapters = [  ONSHousePricesAdapter, LandRegistryAdapter, ZooplaValuationAdapter,  RightmoveHPIAdapter, MapabilityAdapter, CrimeDataAdapter,  FloodRiskAdapter, BroadbandCheckerAdapter, CouncilTaxAdapter,  EnergyCertificateAdapter, UseLandPropertyDataAdapter,];
const allAdapters = [  ...portalAdapters,  ...complianceAdapters,  ...accountingAdapters,  ...communicationsAdapters,  ...crmAdapters,  ...dataAdapters,];

@Module({
  imports: [
    SegmentsModule,
    PlaywrightModule,
    TypeOrmModule.forFeature([AgencyIntegration, Property, Lead, Client]),
    KafkaModule,
    ScheduleModule,
  ],
  controllers: [IntegrationsController],
  providers: [
    IntegrationRegistryService,
    IntegrationHealthService,
    SyncEngineService,
    PropertyMapperService,
    LeadMapperService,
    PortalLeadIngestionService,
    ...allAdapters,
  ],
  exports: [
    IntegrationRegistryService,
    IntegrationHealthService,
    SyncEngineService,
    PropertyMapperService,
    LeadMapperService,
    PortalLeadIngestionService,
    GasSafeRegisterAdapter,
    ...allAdapters,
  ],
})
export class IntegrationsModule implements OnModuleInit {
  constructor(
    private registry: IntegrationRegistryService,
    private moduleRef: ModuleRef,
  ) {}

  onModuleInit() {
    const adapters: BaseIntegrationAdapter[] = [];
    for (const AdapterClass of allAdapters) {
      try {
        const instance = this.moduleRef.get(AdapterClass, { strict: false });
        if (instance) adapters.push(instance);
      } catch {
        // adapter not available in this context, skip
      }
    }
    this.registry.registerAdapters(adapters);
  }
}