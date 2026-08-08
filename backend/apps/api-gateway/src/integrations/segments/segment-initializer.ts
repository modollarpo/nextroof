import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { SegmentRegistry } from './segment-registry.service';
import { TenantReferencingSegment } from './tenant-referencing.segment';
import { MaintenanceSegment } from './maintenance.segment';
import { ComplianceSegment } from './compliance.segment';
import { MarketingSegment } from './marketing.segment';
import { LeadManagementSegment } from './lead-management.segment';
import { SalesProgressionSegment } from './sales-progression.segment';
import { AccountingSegment } from './accounting.segment';
import { SegmentMetadata, SegmentCategory } from './segment.types';

@Injectable()
export class SegmentInitializer implements OnModuleInit {
  private readonly logger = new Logger(SegmentInitializer.name);

  constructor(
    private readonly registry: SegmentRegistry,
    private readonly tenantReferencing: TenantReferencingSegment,
    private readonly maintenance: MaintenanceSegment,
    private readonly compliance: ComplianceSegment,
    private readonly marketing: MarketingSegment,
    private readonly leadManagement: LeadManagementSegment,
    private readonly salesProgression: SalesProgressionSegment,
    private readonly accounting: AccountingSegment,
  ) {}

  onModuleInit() {
    this.registerSegments();
    this.registerAdapters();
    this.logger.log(`Segment registry initialized: ${this.registry.getAllSegments().length} segments, ${this.registry.getAllAdapters().length} adapters`);
  }

  private registerSegments() {
    const segments: SegmentMetadata[] = [
      {
        id: 'tenant-referencing',
        name: 'Tenant Referencing & Onboarding',
        description: 'End-to-end tenancy progression, referencing, and onboarding',
        icon: 'Users',
        color: 'blue',
        partners: [
          { id: 'goodlord', name: 'Goodlord', description: 'Tenancy progression & compliance', website: 'https://goodlord.co', regions: ['GB'], authType: 'oauth2', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['referencing', 'contracts', 'compliance'] },
          { id: 'vouch', name: 'Vouch', description: 'Tenant referencing & utilities', website: 'https://vouch.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['referencing', 'utilities'] },
          { id: 'canopy', name: 'Canopy', description: 'Referencing & rent tracking', website: 'https://canopy.co.uk', regions: ['GB'], authType: 'oauth2', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['referencing', 'rent_tracking'] },
          { id: 'homelet', name: 'HomeLet', description: 'Referencing & insurance', website: 'https://homelet.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['referencing', 'insurance'] },
          { id: 'fcc_paragon', name: 'FCC Paragon', description: 'Referencing & rent protection', website: 'https://fccparagon.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['referencing', 'rent_protection'] },
          { id: 'openflo', name: 'Openflo', description: 'Pre-tenancy & compliance', website: 'https://openflo.co.uk', regions: ['GB'], authType: 'oauth2', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['pre_tenancy', 'compliance'] },
          { id: 'lettings_in_a_box', name: 'Lettings in a Box', description: 'Rental onboarding', website: 'https://lettingsinabox.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'inbound', syncFrequency: 'daily', features: ['onboarding'] },
        ],
      },
      {
        id: 'maintenance',
        name: 'Property Management & Maintenance',
        description: 'Repair reporting, inspections, and maintenance tracking',
        icon: 'Wrench',
        color: 'orange',
        partners: [
          { id: 'fixflo', name: 'Fixflo', description: 'Repair reporting & tracking', website: 'https://fixflo.com', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['repair_reporting', 'tracking'] },
          { id: 'inventory_base', name: 'Inventory Base', description: 'Property inspections', website: 'https://inventorybase.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['inventory', 'inspections'] },
          { id: 'brickwise', name: 'Brickwise', description: 'Maintenance automation', website: 'https://brickwise.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'hourly', features: ['automation'] },
          { id: 'touchright', name: 'TouchRight', description: 'Inspection reporting', website: 'https://touchright.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['inspections', 'condition'] },
        ],
      },
      {
        id: 'compliance',
        name: 'Compliance, AML & Onboarding',
        description: 'AML checks, identity verification, safety certificates',
        icon: 'Shield',
        color: 'green',
        partners: [
          { id: 'smartsearch', name: 'SmartSearch', description: 'AML & identity verification', website: 'https://smartsearch.com', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['aml', 'identity'] },
          { id: 'kotini', name: 'Kotini', description: 'Buyer/seller onboarding', website: 'https://kotini.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'inbound', syncFrequency: 'daily', features: ['onboarding'] },
          { id: 'moverly', name: 'Moverly', description: 'Material information', website: 'https://moverly.com', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['material_information'] },
          { id: 'aut_cert', name: 'AutoCert', description: 'Safety certificate automation', website: 'https://autocert.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['gas_cert', 'electric_cert', 'epc'] },
          { id: 'symple', name: 'Symple', description: 'Compliance tracking', website: 'https://symple.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'daily', features: ['compliance_tracking'] },
        ],
      },
      {
        id: 'marketing',
        name: 'Property Marketing & Valuations',
        description: 'AI photography, descriptions, floor plans, valuations',
        icon: 'Camera',
        color: 'purple',
        partners: [
          { id: 'propertybox', name: 'PropertyBox', description: 'AI photography & descriptions', website: 'https://propertybox.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'outbound', syncFrequency: 'manual', features: ['photography', 'descriptions'] },
          { id: 'sprift', name: 'Sprift', description: 'Property reports & prospecting', website: 'https://sprift.com', regions: ['GB'], authType: 'apikey', dataDirection: 'inbound', syncFrequency: 'daily', features: ['reports', 'prospecting'] },
          { id: 'acaboom', name: 'Acaboom', description: 'Market appraisal presentations', website: 'https://acaboom.com', regions: ['GB'], authType: 'apikey', dataDirection: 'outbound', syncFrequency: 'manual', features: ['appraisals', 'proposals'] },
          { id: 'focal_agent', name: 'Focal Agent', description: 'Photography, floor plans, CGI', website: 'https://focalagent.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'outbound', syncFrequency: 'manual', features: ['photography', 'floor_plans', 'cgi'] },
        ],
      },
      {
        id: 'lead-management',
        name: 'Lead Management & Communication',
        description: 'Lead qualification, viewing workflows, messaging, VOIP',
        icon: 'Target',
        color: 'teal',
        partners: [
          { id: 'leadpro', name: 'LeadPro', description: 'Lead tracking & auto-responder', website: 'https://leadpro.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['leads', 'auto_responder'] },
          { id: 'bridge_ai', name: 'Bridge AI', description: 'Lead qualification & viewings', website: 'https://bridgeai.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['qualification', 'viewings'] },
          { id: 'tappter', name: 'Tappter', description: 'WhatsApp/SMS omnichannel', website: 'https://tappter.com', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['whatsapp', 'sms'] },
          { id: 'yo_telecom', name: 'Yo Telecom', description: 'Cloud VOIP & call logging', website: 'https://yotelecom.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['voip', 'calls'] },
          { id: 'hybr', name: 'Hybr', description: 'Student & young pro lettings', website: 'https://hybr.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'inbound', syncFrequency: 'realtime', features: ['student_lettings'] },
        ],
      },
      {
        id: 'sales-progression',
        name: 'Sales Progression & Auctions',
        description: 'Chain tracking, milestones, and online auctions',
        icon: 'TrendingUp',
        color: 'indigo',
        partners: [
          { id: 'viewmychain', name: 'ViewMyChain', description: 'Chain tracking & milestones', website: 'https://viewmychain.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['chain_tracking'] },
          { id: 'bamboo_auctions', name: 'Bamboo Auctions', description: 'Online property auctions', website: 'https://bambooauctions.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['auctions'] },
          { id: 'snappily', name: 'Snappily', description: 'Sales progression acceleration', website: 'https://snappily.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'hourly', features: ['progression'] },
        ],
      },
      {
        id: 'accounting',
        name: 'Accounting, Utilities & Portals',
        description: 'Client accounting, rent collection, utilities, portal feeds',
        icon: 'Receipt',
        color: 'slate',
        partners: [
          { id: 'lettspay', name: 'LettsPay', description: 'Client accounting & rent collection', website: 'https://lettspay.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['accounting', 'rent_collection'] },
          { id: 'just_move_in', name: 'Just Move In', description: 'Utility changeovers', website: 'https://justmovein.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'outbound', syncFrequency: 'daily', features: ['utilities'] },
          { id: 'rightmove', name: 'Rightmove', description: 'Portal data feed', website: 'https://rightmove.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'outbound', syncFrequency: 'hourly', features: ['portal_feed'] },
          { id: 'zoopla', name: 'Zoopla', description: 'Portal data feed', website: 'https://zoopla.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'outbound', syncFrequency: 'hourly', features: ['portal_feed'] },
          { id: 'onthemarket', name: 'OnTheMarket', description: 'Portal data feed', website: 'https://onthemarket.com', regions: ['GB'], authType: 'apikey', dataDirection: 'outbound', syncFrequency: 'hourly', features: ['portal_feed'] },
          { id: 'homeflow', name: 'Homeflow', description: 'Website & lead sync', website: 'https://homeflow.co.uk', regions: ['GB'], authType: 'apikey', dataDirection: 'bidirectional', syncFrequency: 'realtime', features: ['website_sync'] },
        ],
      },
    ];

    segments.forEach(s => this.registry.registerSegment(s));
  }

  private registerAdapters() {
    const adapters = [
      this.tenantReferencing,
      this.maintenance,
      this.compliance,
      this.marketing,
      this.leadManagement,
      this.salesProgression,
      this.accounting,
    ];
    adapters.forEach(a => this.registry.registerAdapter(a));
  }
}
