import {
  Injectable, BadRequestException, ForbiddenException,
  NotFoundException, Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, LessThan, MoreThan } from 'typeorm';
import { InjectRedis } from '@nestjs-modules/ioredis';
import Redis from 'ioredis';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import {
  PropertyDocument, ComplianceCheck, TaxCalculation, Property,
} from '../common/entities/entities';

// ── Types ─────────────────────────────────────────────────────

export type RegionCode = 'GB' | 'NG' | 'GH' | 'KE' | 'ZA' | 'US';
export type ListingType = 'sale' | 'rental';
export type DocStatus = 'pending' | 'uploaded' | 'verified' | 'expired' | 'rejected';

export interface RequiredDocument {
  key: string;                    // machine identifier
  label: string;                  // human readable
  description: string;
  mandatory: boolean;
  expiryMonths?: number;          // null = does not expire
  applicableTo: ListingType[];    // sale, rental, or both
  applicableIf?: string;          // condition string (evaluated at runtime)
  authority: string;              // issuing body
  renewalReminderDays?: number;   // days before expiry to alert
}

export interface ComplianceRequirements {
  region: RegionCode;
  listingType: ListingType;
  documents: RequiredDocument[];
  taxRules: TaxRule[];
  listingGates: ListingGate[];    // conditions that BLOCK listing until met
  warnings: string[];             // advisory notices
}

export interface TaxRule {
  name: string;
  code: string;
  type: 'transfer_duty' | 'stamp_duty' | 'cgt' | 'withholding' | 'vat' | 'consent_fee' | 'registration';
  payer: 'buyer' | 'seller' | 'both';
  brackets?: Array<{ upTo: number | null; rate: number; fixed?: number }>;
  flatRate?: number;
  notes?: string;
  authority: string;
  paymentDeadlineDays?: number;
  exemptions?: string[];
}

export interface TaxCalculationResult {
  name: string;
  code: string;
  payer: string;
  amountDue: number;
  currency: string;
  breakdown?: Array<{ band: string; rate: string; amount: number }>;
  notes?: string;
  authority: string;
}

export interface ListingGate {
  code: string;
  description: string;
  penalty?: string;
}

export interface PropertyDocumentRecord {
  id: string;
  propertyId: string;
  documentKey: string;
  status: DocStatus;
  fileUrl?: string;
  issuedDate?: Date;
  expiryDate?: Date;
  verifiedAt?: Date;
  verifiedBy?: string;
  rejectionReason?: string;
  uploadedAt: Date;
}

export interface ComplianceStatus {
  propertyId: string;
  region: RegionCode;
  listingType: ListingType;
  canList: boolean;
  blockers: Array<{ key: string; label: string; reason: string }>;
  warnings: Array<{ key: string; label: string; message: string }>;
  documents: Array<{ key: string; label: string; status: DocStatus; expiryDate?: Date; daysUntilExpiry?: number }>;
  overallScore: number;           // 0-100
  lastChecked: Date;
}

// ── Regional document catalogues ──────────────────────────────

const REGION_REQUIREMENTS: Record<RegionCode, {
  rental: RequiredDocument[];
  sale: RequiredDocument[];
  taxes: TaxRule[];
  gates: ListingGate[];
  warnings: string[];
}> = {

  // ═══════════════════════════════════════════════════
  // 🇬🇧 UNITED KINGDOM
  // ═══════════════════════════════════════════════════
  GB: {
    rental: [
      {
        key: 'gb_epc',
        label: 'Energy Performance Certificate (EPC)',
        description: 'Shows energy efficiency rating A–G. Minimum rating E required to let legally. Rating C required from 2030.',
        mandatory: true,
        expiryMonths: 120, // 10 years
        applicableTo: ['rental', 'sale'],
        authority: 'Accredited EPC Assessor',
        renewalReminderDays: 60,
      },
      {
        key: 'gb_gas_safety',
        label: 'Gas Safety Certificate (CP12)',
        description: 'Annual gas appliance check by Gas Safe registered engineer. Must be provided to tenants within 28 days.',
        mandatory: false, // mandatory only if property has gas
        expiryMonths: 12,
        applicableTo: ['rental'],
        applicableIf: 'property.hasGas === true',
        authority: 'Gas Safe Registered Engineer',
        renewalReminderDays: 30,
      },
      {
        key: 'gb_eicr',
        label: 'Electrical Installation Condition Report (EICR)',
        description: 'Electrical safety inspection every 5 years. Remedial work must be completed within 28 days of issue.',
        mandatory: true,
        expiryMonths: 60, // 5 years
        applicableTo: ['rental'],
        authority: 'Qualified Electrician (18th Edition)',
        renewalReminderDays: 60,
      },
      {
        key: 'gb_how_to_rent',
        label: "How to Rent Guide",
        description: "Current version of government's How to Rent: A Checklist for Renting in England. Must be provided at tenancy start.",
        mandatory: true,
        expiryMonths: undefined, // updated by govt periodically - must be current version
        applicableTo: ['rental'],
        authority: 'UK Government (DLUHC)',
        renewalReminderDays: 0,
      },
      {
        key: 'gb_right_to_rent',
        label: 'Right to Rent Check',
        description: 'Identity/immigration status check for all adult occupiers before move-in. Required in England.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental'],
        authority: 'Home Office / Landlord',
        renewalReminderDays: 0,
      },
      {
        key: 'gb_deposit_protection',
        label: 'Tenancy Deposit Protection (TDP)',
        description: 'Deposit must be placed in government-approved scheme (DPS, MyDeposits, TDS) within 30 days. Prescribed information must be served.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental'],
        authority: 'DPS / MyDeposits / TDS',
        renewalReminderDays: 0,
      },
      {
        key: 'gb_legionella',
        label: 'Legionella Risk Assessment',
        description: 'Annual assessment of water systems for Legionella bacteria risk. Written records must be kept.',
        mandatory: true,
        expiryMonths: 24,
        applicableTo: ['rental'],
        authority: 'Competent Person / Landlord',
        renewalReminderDays: 30,
      },
      {
        key: 'gb_smoke_co_alarms',
        label: 'Smoke & Carbon Monoxide Alarm Compliance',
        description: 'Smoke alarm on every floor. CO alarm in rooms with solid fuel appliances. Tested at tenancy start.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental'],
        authority: 'Landlord / Local Authority',
        renewalReminderDays: 0,
      },
      {
        key: 'gb_hmo_licence',
        label: 'HMO Licence',
        description: 'Required for properties occupied by 5+ unrelated persons sharing facilities. Check local selective licensing schemes.',
        mandatory: false,
        expiryMonths: 60, // 5 years typically
        applicableTo: ['rental'],
        applicableIf: 'property.isHmo === true',
        authority: 'Local Authority',
        renewalReminderDays: 90,
      },
    ],
    sale: [
      {
        key: 'gb_epc',
        label: 'Energy Performance Certificate (EPC)',
        description: 'Required before marketing. Valid for 10 years.',
        mandatory: true,
        expiryMonths: 120,
        applicableTo: ['sale'],
        authority: 'Accredited EPC Assessor',
        renewalReminderDays: 60,
      },
      {
        key: 'gb_ta6',
        label: 'Property Information Form (TA6)',
        description: 'Seller\'s disclosure: disputes, alterations, planning, utilities, environmental. Legally required from 2024 (Material Information rules).',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Conveyancer / Solicitor',
        renewalReminderDays: 0,
      },
      {
        key: 'gb_ta10',
        label: 'Fixtures & Fittings Form (TA10)',
        description: 'Details what is included in the sale (fitted items, white goods, etc.).',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Seller / Conveyancer',
        renewalReminderDays: 0,
      },
      {
        key: 'gb_title_deeds',
        label: 'Title Deeds / Land Registry Title',
        description: 'Proof of ownership. HM Land Registry official copy entries (OC1). Must be unencumbered or encumbrances disclosed.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'HM Land Registry',
        renewalReminderDays: 0,
      },
    ],
    taxes: [
      {
        name: 'Stamp Duty Land Tax (SDLT)',
        code: 'GB_SDLT',
        type: 'stamp_duty',
        payer: 'buyer',
        brackets: [
          { upTo: 250_000, rate: 0.00 },
          { upTo: 925_000, rate: 0.05 },
          { upTo: 1_500_000, rate: 0.10 },
          { upTo: null, rate: 0.12 },
        ],
        authority: 'HMRC',
        paymentDeadlineDays: 14, // 14 days from completion
        exemptions: ['First-time buyers relief up to £425,000', 'Transfers between spouses', 'Charity acquisitions'],
        notes: 'Additional 5% surcharge for second homes/buy-to-let from Oct 2024. Different rates for non-UK residents (+2%).',
      },
      {
        name: 'Capital Gains Tax (CGT) on Property',
        code: 'GB_CGT',
        type: 'cgt',
        payer: 'seller',
        flatRate: 0.24, // 24% for residential property (higher rate taxpayers, from April 2024)
        authority: 'HMRC',
        paymentDeadlineDays: 60, // report & pay within 60 days of completion
        exemptions: [
          'Principal Private Residence Relief (main home)',
          'Annual CGT exemption (£3,000 from 2024/25)',
          'Letting relief in certain circumstances',
        ],
        notes: 'Lower rate 18% for basic-rate taxpayers. Report via HMRC online within 60 days of completion.',
      },
      {
        name: 'Income Tax on Rental Income',
        code: 'GB_RENTAL_IT',
        type: 'withholding',
        payer: 'seller', // landlord
        brackets: [
          { upTo: 12_570, rate: 0.00 },  // Personal Allowance
          { upTo: 50_270, rate: 0.20 },
          { upTo: 125_140, rate: 0.40 },
          { upTo: null, rate: 0.45 },
        ],
        authority: 'HMRC',
        notes: 'Mortgage interest relief capped at 20% basic rate. Self-Assessment required if rental income >£2,500.',
      },
    ],
    gates: [
      { code: 'GB_EPC_REQUIRED', description: 'Valid EPC required before listing', penalty: 'Fine up to £5,000' },
      { code: 'GB_EICR_REQUIRED', description: 'Valid EICR required before tenancy starts', penalty: 'Fine up to £30,000' },
      { code: 'GB_R2R_REQUIRED', description: 'Right to Rent checks must be completed', penalty: 'Unlimited fine / imprisonment' },
    ],
    warnings: [
      'EPC minimum rating rises from E to C for new tenancies in 2030 — plan upgrades in advance.',
      'Failure to serve How to Rent guide invalidates Section 21 notices.',
      'Selective licensing may apply in your borough — check with local authority.',
    ],
  },

  // ═══════════════════════════════════════════════════
  // 🇳🇬 NIGERIA
  // ═══════════════════════════════════════════════════
  NG: {
    rental: [
      {
        key: 'ng_coo_or_consent',
        label: 'Certificate of Occupancy (C of O) or Governor\'s Consent',
        description: 'Primary land title document. C of O issued to first owner; Governor\'s Consent required for all subsequent owners under the Land Use Act 1978.',
        mandatory: true,
        expiryMonths: undefined, // valid 99 years
        applicableTo: ['rental', 'sale'],
        authority: 'State Government Land Bureau',
        renewalReminderDays: 0,
      },
      {
        key: 'ng_survey_plan',
        label: 'Survey Plan',
        description: 'Licensed surveyor\'s plan showing land boundaries, size, coordinates. Must be signed by Surveyor-General.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        authority: 'Surveyor-General of the State',
        renewalReminderDays: 0,
      },
      {
        key: 'ng_building_approval',
        label: 'Approved Building Plan',
        description: 'Physical Development Permit from local planning authority confirming approved building design and usage.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        authority: 'State Urban and Regional Planning Authority',
        renewalReminderDays: 0,
      },
      {
        key: 'ng_deed_assignment',
        label: 'Deed of Assignment',
        description: 'Legal instrument transferring interest in property from seller to buyer. Must be registered at Land Registry.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'State Land Registry / Qualified Legal Practitioner',
        renewalReminderDays: 0,
      },
      {
        key: 'ng_land_search_report',
        label: 'Land Search Report',
        description: 'Official search from State Land Registry confirming ownership, encumbrances, and title authenticity. Protects against fraudulent/multiple sales.',
        mandatory: true,
        expiryMonths: 3, // results become stale
        applicableTo: ['rental', 'sale'],
        authority: 'State Land Registry',
        renewalReminderDays: 14,
      },
      {
        key: 'ng_tenancy_agreement',
        label: 'Tenancy Agreement (Registered)',
        description: 'Written tenancy agreement registered with State Tenancy Tribunal or High Court. Maximum rent advance: Lagos = 1 year, FCT = 6 months.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental'],
        authority: 'State Tenancy Tribunal / Legal Practitioner',
        renewalReminderDays: 30,
      },
    ],
    sale: [
      {
        key: 'ng_coo_or_consent',
        label: 'Certificate of Occupancy (C of O) or Governor\'s Consent',
        description: 'C of O for virgin/first-time titled land. Governor\'s Consent mandatory for all resales under Land Use Act 1978, Section 22.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'State Governor / Land Bureau',
        renewalReminderDays: 0,
      },
      {
        key: 'ng_survey_plan',
        label: 'Registered Survey Plan',
        description: 'Must be current and match physical beacons. Signed by licensed surveyor and counter-signed by Surveyor-General.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'State Surveyor-General',
        renewalReminderDays: 0,
      },
      {
        key: 'ng_building_approval',
        label: 'Approved Building Plan',
        description: 'Physical Development Permit. Required to confirm structure is legally approved.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'LASPPPA (Lagos) / FCDA (Abuja) / State URPA',
        renewalReminderDays: 0,
      },
      {
        key: 'ng_land_search_report',
        label: 'Official Land Search Report',
        description: 'Certifies no disputes, encumbrances, or government acquisition. Critical given prevalence of double sales.',
        mandatory: true,
        expiryMonths: 3,
        applicableTo: ['sale'],
        authority: 'State Land Bureau / Lands Registry',
        renewalReminderDays: 14,
      },
      {
        key: 'ng_receipts',
        label: 'Payment Receipts / Purchase History',
        description: 'Chain of receipts proving purchase history and consideration paid.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Previous Owners / Courts',
        renewalReminderDays: 0,
      },
    ],
    taxes: [
      {
        name: 'Stamp Duty',
        code: 'NG_STAMP_DUTY',
        type: 'stamp_duty',
        payer: 'buyer',
        flatRate: 0.015, // 1.5% on value
        authority: 'Federal Inland Revenue Service (FIRS)',
        paymentDeadlineDays: 30,
        notes: 'Payable on execution of Deed of Assignment or Lease Agreement. Additional state charges may apply.',
      },
      {
        name: "Governor's Consent Fee",
        code: 'NG_GOVERNORS_CONSENT',
        type: 'consent_fee',
        payer: 'buyer',
        flatRate: 0.03, // ~3% of Fair Market Value (FMV) — varies by state
        authority: 'State Government / Land Bureau',
        paymentDeadlineDays: 90,
        notes: 'Lagos: calculated on FMV assessed by Lagos State. Includes charting, consent, endorsement fees. Process takes 3-6 months.',
      },
      {
        name: 'Capital Gains Tax',
        code: 'NG_CGT',
        type: 'cgt',
        payer: 'seller',
        flatRate: 0.10, // 10% on gains
        authority: 'FIRS / State IRS',
        paymentDeadlineDays: 30,
        exemptions: ['Principal residence in some states'],
        notes: 'Charged on profit from property disposal. Different from stamp duty.',
      },
      {
        name: 'Withholding Tax on Rent (Corporate Tenants)',
        code: 'NG_WHT_RENT',
        type: 'withholding',
        payer: 'buyer', // tenant is the withholder
        flatRate: 0.10,
        authority: 'FIRS',
        notes: 'Applies when tenant is a company. Individual tenants exempt. Rate is 10% of gross rent.',
      },
      {
        name: 'VAT on Agency Commission',
        code: 'NG_VAT_AGENCY',
        type: 'vat',
        payer: 'both',
        flatRate: 0.075, // 7.5% VAT
        authority: 'FIRS',
        notes: 'VAT applies to estate agency service fees and commissions.',
      },
    ],
    gates: [
      { code: 'NG_TITLE_REQUIRED', description: 'Valid land title (C of O or Governor\'s Consent) must be uploaded before listing', penalty: 'Listing blocked' },
      { code: 'NG_SURVEY_REQUIRED', description: 'Licensed survey plan required', penalty: 'Listing blocked' },
      { code: 'NG_LAND_SEARCH', description: 'Land search report must be within 3 months', penalty: 'Listing flagged as high-risk' },
    ],
    warnings: [
      'Governor\'s Consent processing takes 3-6 months in Lagos — initiate early.',
      'Verify C of O authenticity via Lagos State Electronic C of O portal before listing.',
      'Beware of "family land" (Omo Onile) — requires consent from recognised family head.',
      'Multiple sale fraud is common — always run a current land search before listing.',
    ],
  },

  // ═══════════════════════════════════════════════════
  // 🇬🇭 GHANA
  // ═══════════════════════════════════════════════════
  GH: {
    rental: [
      {
        key: 'gh_title_cert',
        label: 'Land Title Certificate or Registered Indenture',
        description: 'Title Certificate from Lands Commission is preferred. An Indenture (sale agreement registered with Lands Commission) is acceptable but carries higher risk of disputes.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        authority: "Ghana Lands Commission",
        renewalReminderDays: 0,
      },
      {
        key: 'gh_site_plan',
        label: 'Certified Site Plan',
        description: 'Geo-referenced survey plan approved by Lands Commission. Must match physical beacons. Required for all registrations.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        authority: 'Licensed Surveyor / Lands Commission Survey Division',
        renewalReminderDays: 0,
      },
      {
        key: 'gh_tax_clearance',
        label: 'Property Tax Clearance Certificate',
        description: 'GRA confirmation that all property taxes and ground rents are cleared. Required for transfer and rental registration.',
        mandatory: true,
        expiryMonths: 12,
        applicableTo: ['rental', 'sale'],
        authority: 'Ghana Revenue Authority (GRA)',
        renewalReminderDays: 30,
      },
      {
        key: 'gh_rent_control',
        label: 'Rent Control Department Registration',
        description: 'Under Rent Act 1963 (Act 220), landlords must register tenancies. Advance rent is capped: maximum 6 months for Accra/Tema, 3 months elsewhere.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental'],
        authority: 'Department of Urban Roads / Rent Control',
        renewalReminderDays: 0,
      },
      {
        key: 'gh_building_permit',
        label: 'Building Permit / Planning Permission',
        description: 'Issued by District Assembly / Metropolitan Authority. Required for all constructed buildings.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        authority: 'District / Municipal / Metropolitan Assembly',
        renewalReminderDays: 0,
      },
    ],
    sale: [
      {
        key: 'gh_title_cert',
        label: 'Lands Commission Title Certificate',
        description: 'Highest proof of ownership in Ghana. Indenture alone insufficient — must be registered. Banks require this for mortgages.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Ghana Lands Commission',
        renewalReminderDays: 0,
      },
      {
        key: 'gh_indenture',
        label: 'Registered Indenture / Deed of Assignment',
        description: 'Sale agreement registered with Lands Commission. Must include survey plan, commencement date, consideration, and term.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Lands Commission / Licensed Legal Practitioner',
        renewalReminderDays: 0,
      },
      {
        key: 'gh_site_plan',
        label: 'Certified Site Plan',
        description: 'GPS-coordinate certified site plan signed by licensed surveyor and Regional Surveyor.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Licensed Surveyor / Lands Commission',
        renewalReminderDays: 0,
      },
      {
        key: 'gh_lands_commission_search',
        label: 'Lands Commission Search Report',
        description: 'Official search confirming no disputes, pending litigation, or double registrations.',
        mandatory: true,
        expiryMonths: 3,
        applicableTo: ['sale'],
        authority: 'Ghana Lands Commission',
        renewalReminderDays: 14,
      },
      {
        key: 'gh_stamp_duty',
        label: 'Stamp Duty Payment Receipt',
        description: 'Tax stamp from Lands Commission required before registration. Must be paid before deed submission.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Ghana Revenue Authority / Lands Commission',
        renewalReminderDays: 0,
      },
      {
        key: 'gh_allodial_consent',
        label: 'Allodial Owner Consent (Customary Land)',
        description: 'For customary or stool/skin land: written consent from the chief, family head, or allodial owner must be obtained.',
        mandatory: false,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        applicableIf: 'property.landTenure === "customary"',
        authority: 'Traditional/Stool Authority',
        renewalReminderDays: 0,
      },
    ],
    taxes: [
      {
        name: 'Stamp Duty',
        code: 'GH_STAMP_DUTY',
        type: 'stamp_duty',
        payer: 'buyer',
        flatRate: 0.005, // 0.5% on deeds
        authority: 'Ghana Revenue Authority (GRA)',
        paymentDeadlineDays: 30,
        notes: 'Payable on Indenture/Deed of Assignment before Lands Commission registration.',
      },
      {
        name: 'Capital Gains Tax',
        code: 'GH_CGT',
        type: 'cgt',
        payer: 'seller',
        flatRate: 0.15, // 15% on gain (15% CGT rate)
        authority: 'Ghana Revenue Authority (GRA)',
        paymentDeadlineDays: 30,
        notes: 'Effective rate can be lower if using optional 5% on gross proceeds (seller\'s choice under GRA guidance).',
      },
      {
        name: 'Withholding Tax on Rental Income',
        code: 'GH_WHT_RENT',
        type: 'withholding',
        payer: 'buyer', // tenant withholds
        flatRate: 0.08, // 8% WHT
        authority: 'Ghana Revenue Authority (GRA)',
        notes: 'Corporate tenants must withhold 8% of gross rent and remit to GRA.',
      },
      {
        name: 'Lands Commission Registration Fees',
        code: 'GH_LANDS_FEES',
        type: 'registration',
        payer: 'buyer',
        flatRate: 0.005, // approximately 0.5% of property value
        authority: 'Ghana Lands Commission',
        notes: 'Fees vary by property value and type of registration (Title vs. Deed).',
      },
    ],
    gates: [
      { code: 'GH_TITLE_REQUIRED', description: 'Lands Commission Title Certificate or registered Indenture required', penalty: 'Listing blocked' },
      { code: 'GH_SITE_PLAN_REQUIRED', description: 'Certified site plan required', penalty: 'Listing blocked' },
    ],
    warnings: [
      'Rent advance cap: maximum 6 months in Accra/Tema, 3 months in other areas (Rent Act 1963).',
      'Foreigners limited to leasehold (max 50 years) — cannot hold freehold.',
      'Land fraud affects 30-40% of transactions — always use licensed lawyer and surveyor.',
      'Land title registration takes 4-12 months depending on location and staff capacity.',
    ],
  },

  // ═══════════════════════════════════════════════════
  // 🇰🇪 KENYA
  // ═══════════════════════════════════════════════════
  KE: {
    rental: [
      {
        key: 'ke_title_deed',
        label: 'Title Deed (or Sectional Title Certificate)',
        description: 'Proof of ownership. Title Deed for freehold/leasehold land. Sectional Title Certificate under Sectional Properties Act 2020 for apartments.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        authority: 'Ministry of Lands, Public Works, Housing & Urban Development',
        renewalReminderDays: 0,
      },
      {
        key: 'ke_land_rent_clearance',
        label: 'Land Rent Clearance Certificate',
        description: 'Confirms annual land rent paid to National Land Commission. Required for leasehold property.',
        mandatory: false,
        expiryMonths: 12,
        applicableTo: ['rental', 'sale'],
        applicableIf: 'property.tenure === "leasehold"',
        authority: 'National Land Commission (NLC)',
        renewalReminderDays: 30,
      },
      {
        key: 'ke_rates_clearance',
        label: 'Rates Clearance Certificate',
        description: 'County Government confirmation that all land rates (property taxes) are paid.',
        mandatory: true,
        expiryMonths: 12,
        applicableTo: ['rental', 'sale'],
        authority: 'County Government',
        renewalReminderDays: 30,
      },
      {
        key: 'ke_kra_compliance',
        label: 'KRA Tax Compliance Certificate',
        description: 'Kenya Revenue Authority certificate confirming all tax obligations are met. Required for property transactions.',
        mandatory: true,
        expiryMonths: 12,
        applicableTo: ['rental', 'sale'],
        authority: 'Kenya Revenue Authority (KRA)',
        renewalReminderDays: 30,
      },
      {
        key: 'ke_county_permit',
        label: 'County Business/Rental Permit',
        description: 'County council operating permit for rental businesses. Required in most counties.',
        mandatory: false,
        expiryMonths: 12,
        applicableTo: ['rental'],
        authority: 'County Government',
        renewalReminderDays: 30,
      },
    ],
    sale: [
      {
        key: 'ke_title_deed',
        label: 'Title Deed / Sectional Title Certificate',
        description: 'Original title deed. For apartments: Sectional Title Certificate under Sectional Properties Act 2020.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Ministry of Lands',
        renewalReminderDays: 0,
      },
      {
        key: 'ke_land_search',
        label: 'Official Land Search (Ministry of Lands)',
        description: 'Current official search confirming ownership and encumbrances. Done via Ardhisasa platform.',
        mandatory: true,
        expiryMonths: 3,
        applicableTo: ['sale'],
        authority: 'Ministry of Lands (Ardhisasa)',
        renewalReminderDays: 14,
      },
      {
        key: 'ke_land_rent_clearance',
        label: 'Land Rent Clearance Certificate',
        description: 'NLC clearance for leasehold property.',
        mandatory: false,
        expiryMonths: 12,
        applicableTo: ['sale'],
        applicableIf: 'property.tenure === "leasehold"',
        authority: 'National Land Commission',
        renewalReminderDays: 30,
      },
      {
        key: 'ke_rates_clearance',
        label: 'Rates Clearance Certificate',
        description: 'County confirmation all rates are paid. Mandatory for transfer registration.',
        mandatory: true,
        expiryMonths: 12,
        applicableTo: ['sale'],
        authority: 'County Government',
        renewalReminderDays: 30,
      },
      {
        key: 'ke_kra_compliance',
        label: 'KRA Tax Compliance Certificate (Buyer & Seller)',
        description: 'Both buyer and seller must have valid KRA compliance certificates.',
        mandatory: true,
        expiryMonths: 12,
        applicableTo: ['sale'],
        authority: 'Kenya Revenue Authority',
        renewalReminderDays: 30,
      },
      {
        key: 'ke_government_valuation',
        label: 'Government Valuation Report',
        description: 'Stamp duty is assessed on government valuation, not contract price. Valuer visits property. Cannot be bypassed.',
        mandatory: true,
        expiryMonths: 6,
        applicableTo: ['sale'],
        authority: 'Chief Government Valuer / Ministry of Lands',
        renewalReminderDays: 0,
      },
      {
        key: 'ke_transfer_form',
        label: 'Transfer Form (RL1 / RL7)',
        description: 'Standard Ministry of Lands transfer instrument. RL1 for freehold/leasehold land. RL7 for sectional properties.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Ministry of Lands',
        renewalReminderDays: 0,
      },
    ],
    taxes: [
      {
        name: 'Stamp Duty',
        code: 'KE_STAMP_DUTY',
        type: 'stamp_duty',
        payer: 'buyer',
        brackets: [
          { upTo: null, rate: 0.04 }, // 4% urban (municipalities/gazetted towns)
        ],
        authority: 'Kenya Revenue Authority (KRA)',
        paymentDeadlineDays: 30,
        notes: '4% for urban/gazetted land. 2% for agricultural land outside municipalities. Assessed on government valuation, not contract price. Pay via KRA iTax portal.',
        exemptions: ['Transfer to spouse', 'Inheritance/succession transfers', 'Transfer to charitable organisations', 'First-time homebuyers (some counties)'],
      },
      {
        name: 'Capital Gains Tax (CGT)',
        code: 'KE_CGT',
        type: 'cgt',
        payer: 'seller',
        flatRate: 0.15, // 15% on net gain (introduced January 2023)
        authority: 'Kenya Revenue Authority (KRA)',
        paymentDeadlineDays: 30,
        exemptions: ['Inherited property (first sale after inheritance)', 'Principal private residence (limited)'],
        notes: 'CGT rate increased from 5% to 15% in January 2023 (Finance Act 2022). File via iTax.',
      },
      {
        name: 'Withholding Tax on Rental Income',
        code: 'KE_WHT_RENT',
        type: 'withholding',
        payer: 'buyer', // tenant withholds if payer is a company
        flatRate: 0.10, // 10% for residents, 30% for non-residents
        authority: 'Kenya Revenue Authority (KRA)',
        notes: 'Resident landlords: 10% WHT monthly rental income tax. Non-resident landlords: 30% of gross rent. Remit to KRA by 20th of following month.',
      },
    ],
    gates: [
      { code: 'KE_TITLE_REQUIRED', description: 'Valid title deed required before listing', penalty: 'Listing blocked' },
      { code: 'KE_RATES_CLEARANCE', description: 'Rates clearance certificate required', penalty: 'Transfer cannot proceed' },
      { code: 'KE_KRA_COMPLIANCE', description: 'KRA tax compliance certificate required', penalty: 'Transfer cannot proceed' },
    ],
    warnings: [
      'Stamp duty assessed on government valuation, not agreed sale price — budget accordingly.',
      'Use Ardhisasa portal (ardhisasa.go.ke) for all official land searches.',
      'CGT increased from 5% to 15% in January 2023 — update your financial models.',
      'Apartment buyers: ensure Sectional Title Certificate (not long-term lease) under Sectional Properties Act 2020.',
    ],
  },

  // ═══════════════════════════════════════════════════
  // 🇿🇦 SOUTH AFRICA
  // ═══════════════════════════════════════════════════
  ZA: {
    rental: [
      {
        key: 'za_fica_seller',
        label: 'FICA Documents (Landlord)',
        description: 'Financial Intelligence Centre Act compliance: Certified copy of SA ID or passport + proof of address (max 3 months old) + SARS income tax number. MANDATORY before listing.',
        mandatory: true,
        expiryMonths: 3, // proof of address freshness
        applicableTo: ['rental', 'sale'],
        authority: 'Financial Intelligence Centre (FIC)',
        renewalReminderDays: 14,
      },
      {
        key: 'za_ecc',
        label: 'Electrical Compliance Certificate (ECC/CoC)',
        description: 'Mandatory for all property sales. Inspected by registered electrician. Required to confirm electrical installation safety.',
        mandatory: true,
        expiryMonths: undefined, // required at point of sale; no rolling expiry but new one may be needed if work done
        applicableTo: ['rental', 'sale'],
        authority: 'Registered Electrician / DoL',
        renewalReminderDays: 0,
      },
      {
        key: 'za_gas_compliance',
        label: 'Gas Compliance Certificate',
        description: 'Required for all properties with gas installations. Issued by registered gas installer.',
        mandatory: false,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        applicableIf: 'property.hasGas === true',
        authority: 'Liquefied Petroleum Gas Safety Association of SA (LPGSA)',
        renewalReminderDays: 0,
      },
      {
        key: 'za_lease_agreement',
        label: 'Written Lease Agreement (CPA / RHA compliant)',
        description: 'Must comply with Consumer Protection Act 68 of 2008 and Rental Housing Act 50 of 1999. Minimum 20 business days notice for changes.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental'],
        authority: 'Landlord / Attorney',
        renewalReminderDays: 0,
      },
    ],
    sale: [
      {
        key: 'za_fica_seller',
        label: 'FICA Documents (Seller)',
        description: 'Mandatory before listing: Certified SA ID/passport, proof of address (<3 months), SARS income tax number, banking details. If trust/company: additional entity documents required.',
        mandatory: true,
        expiryMonths: 3,
        applicableTo: ['sale'],
        authority: 'Financial Intelligence Centre (FIC) via Estate Agent',
        renewalReminderDays: 14,
      },
      {
        key: 'za_title_deed',
        label: 'Title Deed',
        description: 'Original title deed from Deeds Office. Conveyancer will obtain official copy. If bonded, bank holds original.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Deeds Office',
        renewalReminderDays: 0,
      },
      {
        key: 'za_ecc',
        label: 'Electrical Compliance Certificate (ECC)',
        description: 'Legally required for property sale. Issued by registered electrician. Must be valid at transfer date.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Registered Electrician',
        renewalReminderDays: 0,
      },
      {
        key: 'za_municipal_clearance',
        label: 'Municipal Clearance Certificate',
        description: 'Confirms all rates, taxes, water, electricity accounts paid in full. Required by Deeds Office for transfer.',
        mandatory: true,
        expiryMonths: 2, // valid 2 months from issue
        applicableTo: ['sale'],
        authority: 'Local Municipality',
        renewalReminderDays: 14,
      },
      {
        key: 'za_otp',
        label: 'Offer to Purchase (OTP)',
        description: 'Binding sale agreement signed by buyer and seller. Must include purchase price, conditions (bond, inspection), and occupation date.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Estate Agent / Attorney',
        renewalReminderDays: 0,
      },
      {
        key: 'za_sellers_disclosure',
        label: 'Seller\'s Defect Disclosure',
        description: 'Voetstoots clause now limited under CPA. Seller must disclose known patent and latent defects to avoid liability.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Seller / Attorney',
        renewalReminderDays: 0,
      },
      {
        key: 'za_gas_compliance',
        label: 'Gas Compliance Certificate',
        description: 'Required if property has gas installation.',
        mandatory: false,
        applicableIf: 'property.hasGas === true',
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'LPGSA Registered Installer',
        renewalReminderDays: 0,
      },
      {
        key: 'za_beetle_cert',
        label: 'Entomologist (Beetle/Borer) Certificate',
        description: 'Required for properties in coastal areas and in some Western Cape municipalities. Confirms no wood-destroying insects.',
        mandatory: false,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        applicableIf: 'property.isCoastal === true',
        authority: 'Registered Pest Control Operator',
        renewalReminderDays: 0,
      },
      {
        key: 'za_ffc',
        label: 'Estate Agent Fidelity Fund Certificate (FFC)',
        description: 'The listing agent must hold a valid FFC issued by the Property Practitioners Regulatory Authority (PPRA). Cannot legally list without it.',
        mandatory: true,
        expiryMonths: 12,
        applicableTo: ['rental', 'sale'],
        authority: 'Property Practitioners Regulatory Authority (PPRA)',
        renewalReminderDays: 30,
      },
    ],
    taxes: [
      {
        name: 'Transfer Duty',
        code: 'ZA_TRANSFER_DUTY',
        type: 'transfer_duty',
        payer: 'buyer',
        brackets: [
          { upTo: 1_100_000, rate: 0.00 },
          { upTo: 1_512_500, rate: 0.03, fixed: 0 },
          { upTo: 2_117_500, rate: 0.06, fixed: 12_375 },
          { upTo: 2_822_500, rate: 0.08, fixed: 45_675 },
          { upTo: 11_000_000, rate: 0.11, fixed: 89_625 },
          { upTo: null, rate: 0.13, fixed: 1_026_000 },
        ],
        authority: 'SARS',
        paymentDeadlineDays: 6, // 6 months from date of acquisition (or registration)
        exemptions: ['VAT-registered seller (VAT replaces transfer duty)', 'Transfer between spouses (marriage community of property)'],
        notes: 'Transfer duty does not apply where VAT applies (e.g., new development from VAT-registered developer). Rates as at 2024/25.',
      },
      {
        name: 'Capital Gains Tax (CGT)',
        code: 'ZA_CGT',
        type: 'cgt',
        payer: 'seller',
        flatRate: 0.18, // max effective rate for individuals (40% inclusion × 45% marginal = 18%)
        authority: 'SARS',
        exemptions: [
          'Primary residence exclusion: first R2,000,000 of gain exempt',
          'Annual exclusion: R40,000',
          'If 2026 Budget confirmed: R3,000,000 primary residence exclusion',
        ],
        notes: 'Inclusion rate 40% (individuals), 80% (companies/trusts). Tax at marginal rate. Non-resident sellers: buyer must withhold 5%/7.5%/10% of purchase price as advance CGT.',
      },
      {
        name: 'Non-Resident Seller Withholding Tax',
        code: 'ZA_NR_WHT',
        type: 'withholding',
        payer: 'buyer', // buyer must withhold
        brackets: [
          { upTo: null, rate: 0.05 }, // individual 5%
        ],
        authority: 'SARS',
        paymentDeadlineDays: 14, // 14 days if buyer is SA resident; 28 days if buyer also non-resident
        notes: 'Withheld from purchase price: 5% (individual), 7.5% (company), 10% (trust). Not a final tax — offset against actual CGT liability on annual return. Applies where property value exceeds R2m.',
      },
      {
        name: 'Rental Income Tax',
        code: 'ZA_RENTAL_IT',
        type: 'withholding',
        payer: 'seller',
        brackets: [
          { upTo: 237_100, rate: 0.18 },
          { upTo: 370_500, rate: 0.26 },
          { upTo: 512_800, rate: 0.31 },
          { upTo: 673_000, rate: 0.36 },
          { upTo: 857_900, rate: 0.39 },
          { upTo: 1_817_000, rate: 0.41 },
          { upTo: null, rate: 0.45 },
        ],
        authority: 'SARS',
        notes: 'Rental income added to other income, taxed at marginal rate. Deductions: interest, rates, maintenance, agent fees, insurance, depreciation.',
      },
    ],
    gates: [
      { code: 'ZA_FICA_REQUIRED', description: 'FICA compliance mandatory before listing — cannot proceed without verified identity', penalty: 'Listing blocked; estate agent legally liable' },
      { code: 'ZA_FFC_REQUIRED', description: 'Agent must hold valid Fidelity Fund Certificate (FFC)', penalty: 'Listing illegal; fines + criminal liability' },
      { code: 'ZA_ECC_REQUIRED', description: 'Electrical Compliance Certificate required at point of sale', penalty: 'Transfer cannot proceed; seller liable' },
    ],
    warnings: [
      'FICA must be completed BEFORE listing — not just at sale stage. Non-compliance is a criminal offence.',
      'SA was greylisted by FATF in 2023 — enhanced AML scrutiny applies to all property transactions.',
      'Voetstoots clause (as-is sales) is limited by Consumer Protection Act — always disclose known defects.',
      'Municipal clearance certificate is only valid for 60 days — time carefully with transfer registration.',
    ],
  },

  // ═══════════════════════════════════════════════════
  // 🇺🇸 UNITED STATES
  // ═══════════════════════════════════════════════════
  US: {
    rental: [
      {
        key: 'us_certificate_occupancy',
        label: 'Certificate of Occupancy (CO)',
        description: 'Issued by local building department confirming property meets zoning laws and safety codes for intended use.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        authority: 'Local Building Department',
        renewalReminderDays: 0,
      },
      {
        key: 'us_lead_disclosure',
        label: 'Lead-Based Paint Disclosure',
        description: 'Federal EPA requirement for all properties built before 1978. Must disclose any known lead hazards.',
        mandatory: false,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        applicableIf: 'property.yearBuilt < 1978',
        authority: 'EPA / HUD',
        renewalReminderDays: 0,
      },
      {
        key: 'us_smoke_co_detectors',
        label: 'Smoke & CO Detector Compliance',
        description: 'State and local codes vary. Generally: working smoke detectors on each level + CO detectors near sleeping areas.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental'],
        authority: 'State Fire Marshal / Local Building Code',
        renewalReminderDays: 0,
      },
      {
        key: 'us_rental_license',
        label: 'Rental/Landlord License',
        description: 'Many US cities require landlords to obtain a rental housing license or register. Requirements vary significantly by city/state.',
        mandatory: false,
        expiryMonths: 12,
        applicableTo: ['rental'],
        applicableIf: 'property.requiresRentalLicense === true',
        authority: 'City / County',
        renewalReminderDays: 30,
      },
      {
        key: 'us_fair_housing',
        label: 'Fair Housing Compliance',
        description: 'Federal Fair Housing Act: cannot discriminate based on race, color, national origin, religion, sex, familial status, disability. All listings must comply.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['rental', 'sale'],
        authority: 'HUD / DOJ',
        renewalReminderDays: 0,
      },
    ],
    sale: [
      {
        key: 'us_title_report',
        label: 'Title Report / Abstract of Title',
        description: 'Title insurance company search confirming clear title, no liens, easements, or encumbrances. Buyer typically purchases title insurance.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Licensed Title Company',
        renewalReminderDays: 0,
      },
      {
        key: 'us_sellers_disclosure',
        label: "Seller's Property Disclosure Statement",
        description: 'Required in most states: disclosure of known material defects, HOA status, environmental hazards, repairs history.',
        mandatory: true,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'State Real Estate Commission',
        renewalReminderDays: 0,
      },
      {
        key: 'us_lead_disclosure',
        label: 'Lead-Based Paint Disclosure',
        description: 'Federal requirement for pre-1978 homes: Disclose known lead paint hazards and provide EPA pamphlet.',
        mandatory: false,
        applicableIf: 'property.yearBuilt < 1978',
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'EPA / HUD',
        renewalReminderDays: 0,
      },
      {
        key: 'us_property_survey',
        label: 'Property Survey',
        description: 'Boundary survey confirming property lines. Required by lenders and recommended for all sales.',
        mandatory: false,
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'Licensed Land Surveyor',
        renewalReminderDays: 0,
      },
      {
        key: 'us_hoa_docs',
        label: 'HOA Documents',
        description: 'Rules, regulations, financials, and meeting minutes for HOA properties. Required disclosure.',
        mandatory: false,
        applicableIf: 'property.hasHoa === true',
        expiryMonths: undefined,
        applicableTo: ['sale'],
        authority: 'HOA',
        renewalReminderDays: 0,
      },
    ],
    taxes: [
      {
        name: 'Federal Capital Gains Tax',
        code: 'US_FED_CGT',
        type: 'cgt',
        payer: 'seller',
        brackets: [
          { upTo: 47_025, rate: 0.00 },   // 0% for lower brackets (2024 thresholds, single)
          { upTo: 518_900, rate: 0.15 },  // 15% long-term
          { upTo: null, rate: 0.20 },     // 20% for highest earners
        ],
        authority: 'IRS',
        paymentDeadlineDays: 365, // annual tax return
        exemptions: [
          'Primary residence exclusion: $250,000 (single) / $500,000 (married filing jointly)',
          'Short-term gains (held <1yr) taxed as ordinary income',
        ],
        notes: '3.8% Net Investment Income Tax (NIIT) applies on gains above $200,000 (single) / $250,000 (married).',
      },
      {
        name: 'State Transfer Tax',
        code: 'US_STATE_TRANSFER',
        type: 'transfer_duty',
        payer: 'seller', // usually seller, varies by state
        flatRate: 0.01, // approximate average; varies 0-2.2% by state
        authority: 'State Revenue Department',
        notes: 'Varies significantly by state. No federal transfer tax. Some states charge both state + county/city transfer taxes (e.g., NYC: up to 2.075%).',
      },
      {
        name: 'FIRPTA Withholding (Foreign Sellers)',
        code: 'US_FIRPTA',
        type: 'withholding',
        payer: 'buyer', // buyer must withhold from purchase price
        flatRate: 0.15, // 15% of purchase price
        authority: 'IRS',
        paymentDeadlineDays: 20,
        exemptions: ['Property sold for <$300,000 to buyer who will use as primary residence'],
        notes: 'Foreign Investment in Real Property Tax Act: buyer must withhold 15% of gross purchase price when seller is a foreign person. Remit to IRS within 20 days.',
      },
      {
        name: 'Rental Income Tax (Federal)',
        code: 'US_RENTAL_IT',
        type: 'withholding',
        payer: 'seller',
        brackets: [
          { upTo: 11_600, rate: 0.10 },
          { upTo: 47_150, rate: 0.12 },
          { upTo: 100_525, rate: 0.22 },
          { upTo: 191_950, rate: 0.24 },
          { upTo: 243_725, rate: 0.32 },
          { upTo: 609_350, rate: 0.35 },
          { upTo: null, rate: 0.37 },
        ],
        authority: 'IRS',
        notes: 'Rental income taxed as ordinary income. Deductions: mortgage interest, depreciation (27.5yr schedule), repairs, insurance, management fees, property taxes.',
      },
    ],
    gates: [
      { code: 'US_FAIR_HOUSING', description: 'Listing must not contain discriminatory language or criteria', penalty: 'Federal Fair Housing violation — fines up to $21,410 first offense' },
    ],
    warnings: [
      'Real estate law varies significantly by US state — always verify local requirements.',
      'FIRPTA: If seller is foreign, buyer must withhold 15% of gross price for IRS.',
      'Required disclosures vary by state — consult local real estate attorney.',
    ],
  },
};

// ── Service ───────────────────────────────────────────────────

@Injectable()
export class ComplianceService {
  private readonly logger = new Logger(ComplianceService.name);

  constructor(
    @InjectRepository(PropertyDocument) private docRepo: Repository<PropertyDocument>,
    @InjectRepository(Property)         private propertyRepo: Repository<Property>,
    @InjectRepository(ComplianceCheck)  private checkRepo: Repository<ComplianceCheck>,
    @InjectRepository(TaxCalculation)         private taxLogRepo: Repository<TaxCalculation>,
    @InjectRedis() private redis: Redis,
    private kafka: KafkaProducerService,
  ) {}

  // ── Get requirements for a region/listing type ─────────────
  getRequirements(region: RegionCode, listingType: ListingType): ComplianceRequirements {
    const config = REGION_REQUIREMENTS[region];
    if (!config) throw new NotFoundException(`Unsupported region: ${region}`);

    const docs = listingType === 'rental' ? config.rental : config.sale;

    return {
      region,
      listingType,
      documents: docs,
      taxRules: config.taxes,
      listingGates: config.gates,
      warnings: config.warnings,
    };
  }

  getAllRegionSummaries(): Array<{ region: RegionCode; rentalDocCount: number; saleDocCount: number; taxRuleCount: number }> {
    return (Object.keys(REGION_REQUIREMENTS) as RegionCode[]).map(region => ({
      region,
      rentalDocCount: REGION_REQUIREMENTS[region].rental.length,
      saleDocCount: REGION_REQUIREMENTS[region].sale.length,
      taxRuleCount: REGION_REQUIREMENTS[region].taxes.length,
    }));
  }

  // ── Document upload / verification ────────────────────────
  async uploadDocument(
    propertyId: string,
    documentKey: string,
    fileUrl: string,
    metadata: { issuedDate?: string; expiryDate?: string },
    uploadedByUserId: string,
  ): Promise<PropertyDocumentRecord> {
    const existing = await this.docRepo.findOne({ where: { propertyId, documentKey } });

    const doc = existing ?? this.docRepo.create({ propertyId, documentKey });
    doc.status = 'uploaded';
    doc.fileUrl = fileUrl;
    doc.uploadedAt = new Date();
    doc.issuedDate = metadata.issuedDate ? new Date(metadata.issuedDate) : undefined;
    doc.expiryDate = metadata.expiryDate ? new Date(metadata.expiryDate) : undefined;

    const saved = await this.docRepo.save(doc);

    await this.kafka.emit('compliance.document.uploaded', {
      propertyId, documentKey, uploadedByUserId, status: 'uploaded',
    });

    // Invalidate compliance cache
    await this.redis.del(`compliance:status:${propertyId}`);

    this.logger.log(`Document uploaded: ${propertyId}/${documentKey}`);
    return saved as any;
  }

  async verifyDocument(documentId: string, verifiedByUserId: string, approved: boolean, rejectionReason?: string): Promise<PropertyDocumentRecord> {
    const doc = await this.docRepo.findOne({ where: { id: documentId } });
    if (!doc) throw new NotFoundException('Document not found');

    doc.status = approved ? 'verified' : 'rejected';
    doc.verifiedAt = new Date();
    doc.verifiedBy = verifiedByUserId;
    if (!approved) doc.rejectionReason = rejectionReason;

    const saved = await this.docRepo.save(doc);
    await this.redis.del(`compliance:status:${doc.propertyId}`);
    await this.kafka.emit('compliance.document.verified', { documentId, approved, propertyId: doc.propertyId });
    return saved as any;
  }

  // ── Compliance status check ────────────────────────────────
  async getComplianceStatus(propertyId: string, listingType: ListingType, bypassCache = false): Promise<ComplianceStatus> {
    const cacheKey = `compliance:status:${propertyId}:${listingType}`;
    if (!bypassCache) {
      const cached = await this.redis.get(cacheKey);
      if (cached) return JSON.parse(cached);
    }

    const property = await this.propertyRepo.findOne({ where: { id: propertyId } });
    if (!property) throw new NotFoundException('Property not found');

    const region = property.regionCode as RegionCode;
    const requirements = this.getRequirements(region, listingType);

    // Load all documents for this property
    const uploadedDocs = await this.docRepo.find({ where: { propertyId } });
    const docMap = new Map(uploadedDocs.map(d => [d.documentKey, d]));

    const now = new Date();
    const blockers: ComplianceStatus['blockers'] = [];
    const warnings: ComplianceStatus['warnings'] = [];
    const documentStatuses: ComplianceStatus['documents'] = [];

    for (const req of requirements.documents) {
      // Evaluate applicableIf condition
      if (req.applicableIf) {
        const isApplicable = this.evaluateCondition(req.applicableIf, property);
        if (!isApplicable) continue;
      }

      const doc = docMap.get(req.key);
      let status: DocStatus = 'pending';
      let expiryDate: Date | undefined;
      let daysUntilExpiry: number | undefined;

      if (doc) {
        status = doc.status as any;
        // DATE columns can surface as strings depending on the driver — normalise
        expiryDate = doc.expiryDate ? new Date(doc.expiryDate as any) : undefined;

        if (expiryDate && !isNaN(expiryDate.getTime())) {
          daysUntilExpiry = Math.floor((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

          // Check if expired
          if (daysUntilExpiry < 0) {
            status = 'expired';
          }
          // Warning if expiring soon
          else if (req.renewalReminderDays && daysUntilExpiry <= req.renewalReminderDays) {
            warnings.push({
              key: req.key,
              label: req.label,
              message: `Expires in ${daysUntilExpiry} days — renew before listing or existing tenancy ends`,
            });
          }
        } else {
          expiryDate = undefined;
        }
      }

      documentStatuses.push({ key: req.key, label: req.label, status, expiryDate, daysUntilExpiry });

      // Block listing if mandatory doc is missing/expired/rejected
      if (req.mandatory && ['pending', 'expired', 'rejected'].includes(status)) {
        blockers.push({
          key: req.key,
          label: req.label,
          reason: status === 'expired'
            ? `${req.label} has expired. Renew before listing.`
            : status === 'rejected'
              ? `${req.label} was rejected. Please re-upload.`
              : `${req.label} is required before this property can be listed.`,
        });
      }
    }

    const totalMandatory = requirements.documents.filter(d => d.mandatory).length;
    const metMandatory = documentStatuses.filter(d =>
      requirements.documents.find(r => r.key === d.key)?.mandatory && d.status === 'verified'
    ).length;

    const overallScore = totalMandatory > 0 ? Math.round((metMandatory / totalMandatory) * 100) : 100;

    const result: ComplianceStatus = {
      propertyId,
      region,
      listingType,
      canList: blockers.length === 0,
      blockers,
      warnings: [...warnings, ...requirements.warnings.map(w => ({ key: 'advisory', label: 'Advisory', message: w }))],
      documents: documentStatuses,
      overallScore,
      lastChecked: now,
    };

    // Cache for 10 minutes
    await this.redis.setex(cacheKey, 600, JSON.stringify(result));

    // Persist compliance check audit record (async, non-blocking)
    this.checkRepo.save(
      this.checkRepo.create({
        propertyId,
        regionCode: region,
        listingType,
        canList: result.canList,
        overallScore: result.overallScore,
        blockers: result.blockers,
        warnings: result.warnings,
        documentStates: result.documents,
        triggeredAt: now,
      }),
    ).catch(err => this.logger.error('Failed to persist compliance check', err));

    return result;
  }

  // ── Listing gate enforcement ───────────────────────────────
  async enforceListing(propertyId: string, listingType: ListingType): Promise<void> {
    const status = await this.getComplianceStatus(propertyId, listingType);

    if (!status.canList) {
      const details = status.blockers.map(b => `• ${b.label}: ${b.reason}`).join('\n');
      throw new ForbiddenException(
        `Property cannot be listed: compliance requirements not met.\n\n${details}`
      );
    }
  }

  // ── Tax calculations ───────────────────────────────────────
  calculateAllTaxes(region: RegionCode, propertyValue: number, currency: string, isNonResident = false, propertyId?: string, calculatedBy?: string): TaxCalculationResult[] {
    const config = REGION_REQUIREMENTS[region];
    if (!config) throw new NotFoundException(`Unsupported region: ${region}`);

    const results = config.taxes.map(rule =>
      this.calculateSingleTax(rule, propertyValue, currency, isNonResident),
    ).filter(Boolean) as TaxCalculationResult[];

    // Persist calculation for audit (async, non-blocking)
    this.taxLogRepo.save(
      this.taxLogRepo.create({
        propertyId,
        regionCode: region,
        propertyValue,
        currency,
        isNonResident,
        calculations: results as any,
        calculatedBy,
      }),
    ).catch(err => this.logger.error('Failed to persist tax calculation', err));

    return results;
  }

  private calculateSingleTax(rule: TaxRule, propertyValue: number, currency: string, isNonResident: boolean): TaxCalculationResult | null {
    let amountDue = 0;
    const breakdown: TaxCalculationResult['breakdown'] = [];

    if (rule.brackets) {
      let prev = 0;
      for (const b of rule.brackets) {
        if (propertyValue <= prev) break;
        const upper = b.upTo ?? Infinity;
        const taxable = Math.min(propertyValue, upper) - prev;
        if (taxable <= 0) { prev = upper; continue; }

        const tax = b.fixed !== undefined
          ? b.fixed + (propertyValue - (rule.brackets[rule.brackets.indexOf(b) > 0 ? rule.brackets.indexOf(b) - 1 : 0]?.upTo ?? 0)) * b.rate
          : taxable * b.rate;

        // Simplified bracket calc
        const bracketTax = taxable * b.rate;
        amountDue += bracketTax;
        breakdown.push({
          band: b.upTo ? `${currency}0 – ${b.upTo.toLocaleString()}` : `Above ${currency}${prev.toLocaleString()}`,
          rate: `${(b.rate * 100).toFixed(1)}%`,
          amount: Math.round(bracketTax * 100) / 100,
        });
        prev = upper;
      }
    } else if (rule.flatRate) {
      amountDue = propertyValue * rule.flatRate;
    }

    return {
      name: rule.name,
      code: rule.code,
      payer: rule.payer,
      amountDue: Math.round(amountDue * 100) / 100,
      currency,
      breakdown: breakdown.length > 0 ? breakdown : undefined,
      notes: rule.notes,
      authority: rule.authority,
    };
  }

  // ── Expiry alerting (called by scheduler) ─────────────────
  async processExpiryAlerts(): Promise<void> {
    const soon = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000); // 60 days from now
    const expiringSoon = await this.docRepo.find({
      where: {
        expiryDate: LessThan(soon),
        status: 'verified',
      },
    });
    const now = new Date();
    const actual = expiringSoon.filter(d => d.expiryDate && d.expiryDate > now);

    for (const doc of actual) {
      const daysLeft = Math.floor((doc.expiryDate!.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      await this.kafka.emit('notifications.send', {
        type: 'document_expiry_warning',
        propertyId: doc.propertyId,
        documentKey: doc.documentKey,
        daysUntilExpiry: daysLeft,
      });
    }
    this.logger.log(`Processed expiry alerts for ${actual.length} documents`);
  }

  // ── Agency-wide compliance summary ─────────────────────────
  async getAgencySummary(agencyId: string, listingType: ListingType): Promise<{
    overdue: any[]; expiring_soon: any[]; compliant: any[];
  }> {
    const properties = await this.propertyRepo.find({
      where: { agencyId } as any,
      select: ['id', 'addressLine1', 'city'],
    });
    const now = new Date();
    const overdue: any[] = [];
    const expiring_soon: any[] = [];
    const compliant: any[] = [];

    for (const p of properties) {
      const docs = await this.docRepo.find({ where: { propertyId: p.id } });
      for (const doc of docs) {
        const item = {
          id: doc.id,
          propertyAddress: (p as any).addressLine1 ?? 'Unknown',
          type: doc.documentKey,
          expiryDate: doc.expiryDate,
          daysUntilExpiry: doc.expiryDate
            ? Math.floor((doc.expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
            : undefined,
          documentUrl: doc.fileUrl,
          status: doc.status,
        };
        if (doc.status === 'expired' || (doc.expiryDate && doc.expiryDate < now)) {
          overdue.push(item);
        } else if (doc.expiryDate && doc.expiryDate > now && doc.expiryDate < new Date(now.getTime() + 90 * 86400000)) {
          expiring_soon.push(item);
        } else if (doc.status === 'verified') {
          compliant.push(item);
        }
      }
    }

    return { overdue, expiring_soon, compliant };
  }

  // ── Private helpers ────────────────────────────────────────
  private evaluateCondition(condition: string, property: any): boolean {
    try {
      // Safe property-based condition evaluation
      if (condition.includes('property.hasGas'))      return property.features?.includes('gas') ?? false;
      if (condition.includes('property.isHmo'))       return property.isHmo ?? false;
      if (condition.includes('property.yearBuilt'))   return (property.yearBuilt ?? 2000) < 1978;
      if (condition.includes('property.hasHoa'))      return property.hasHoa ?? false;
      if (condition.includes('property.isCoastal'))   return property.isCoastal ?? false;
      if (condition.includes('property.tenure'))      return property.tenureType === condition.split("'")[1];
      if (condition.includes('property.landTenure'))  return property.landTenure === condition.split("'")[1];
      if (condition.includes('property.requiresRentalLicense')) return property.requiresRentalLicense ?? false;
      return true;
    } catch {
      return true; // default to requiring the document if condition fails
    }
  }
}
