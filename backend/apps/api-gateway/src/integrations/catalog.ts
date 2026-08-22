export interface IntegrationCatalogEntry {
  tagline: string;
  description: string;
  features: string[];
  popular?: boolean;
}

export const INTEGRATION_CATALOG: Record<string, IntegrationCatalogEntry> = {
  // ── Portals ────────────────────────────────────────────────
  rightmove: {
    tagline: "The UK's largest property portal",
    description:
      'Syndicate listings to Rightmove with automatic updates, availability sync and lead capture back into NextRoof.',
    features: [
      'One-click listing upload with automatic updates',
      'Availability and status sync both ways',
      'Portal leads routed straight to your CRM',
    ],
    popular: true,
  },
  zoopla: {
    tagline: 'Portal + rich market data',
    description:
      'List on Zoopla and tap into Zoopla market intelligence, valuations and buyer/tenant leads from one platform.',
    features: [
      'Bi-directional listing and availability sync',
      'Zoopla valuation and market data enrichment',
      'Applicant leads imported and matched instantly',
    ],
    popular: true,
  },
  onthemarket: {
    tagline: 'The UK’s upmarket portal',
    description:
      'Publish to OnTheMarket, the portal that attracts serious buyers and landlords, with full listing sync.',
    features: [
      'Listing syndication with automatic updates',
      'Commercial and overseas editions supported',
      'Lead ingestion into your sales pipeline',
    ],
    popular: true,
  },
  primelocation: {
    tagline: 'Prime & international property',
    description:
      'Reach premium buyers through PrimeLocation with synced prime-market listings and enquiries.',
    features: ['Prime listing syndication', 'Enquiry routing to agent inbox', 'Portfolio-level status sync'],
  },
  gumtree: {
    tagline: 'Classifieds for budget lettings',
    description:
      'Broaden reach for budget rentals and flat-shares by publishing to Gumtree alongside your main portals.',
    features: ['Quick listing export', 'Low-cost audience reach', 'Lead capture back into CRM'],
  },
  openrent: {
    tagline: 'Self-serve landlord lettings',
    description:
      'Publish to OpenRent to attract direct-to-landlord tenants and first-time landlords on a budget.',
    features: ['Listing export to OpenRent', 'Applicant enquiry routing', 'Availability management'],
  },
  spareRoom: {
    tagline: 'Rooms, flat-shares & lodgers',
    description:
      'List rooms and flat-shares on SpareRoom — the UK and Ireland’s leading roommates platform.',
    features: ['Room and HMO listing sync', 'Lodger lead capture', 'Short-let flexibility'],
  },
  'onthemarket-commercial': {
    tagline: 'Commercial listings on OnTheMarket',
    description:
      'Publish offices, retail, industrial and land to OnTheMarket’s commercial search for wider tenant and buyer reach.',
    features: ['Commercial listing syndication', 'Leasehold/freehold classification', 'Portal-led enquiry capture'],
  },
  'rightmove-commercial': {
    tagline: 'Commercial listings on Rightmove',
    description:
      'Extend commercial property listings to Rightmove’s business premises search and manage them in one place.',
    features: ['Commercial listing upload', 'Auto availability updates', 'Enquiry routing to agents'],
  },
  'onthemarket-overseas': {
    tagline: 'Overseas & international listings',
    description:
      'Sell overseas and cross-border property through OnTheMarket’s international channel, including UAE and US.',
    features: ['International listing syndication', 'Multi-market currency handling', 'Global lead routing'],
  },

  // ── Compliance ─────────────────────────────────────────────
  propertymark: {
    tagline: 'UK trade body for property agents',
    description:
      'Stay compliant with Propertymark membership standards and evidence professional practice across your agency.',
    features: ['Membership and accreditation tracking', 'Compliance checklist generation', 'Audit-ready evidence trail'],
    popular: true,
  },
  arla: {
    tagline: 'Association of Residential Letting Agents',
    description:
      'Maintain ARLA-Propertymark accreditation with automated compliance checks for your lettings portfolio.',
    features: ['Accreditation deadline tracking', 'Client money protection evidence', 'Policy requirement checks'],
  },
  nala: {
    tagline: 'National Approved Letting Scheme',
    description:
      'Meet NALS requirements across fees, redress and deposit handling with built-in compliance tracking.',
    features: ['Code of practice checks', 'Complaint procedure templates', 'Renewal reminders'],
  },
  nrla: {
    tagline: 'National Residential Landlords Association',
    description:
      'Keep landlords aligned with NRLA guidance and legislation updates relevant to your portfolio.',
    features: ['Legislation update alerts', 'Landlord guidance library', 'Membership status tracking'],
  },
  'gas-safe-register': {
    tagline: 'Official gas safety register',
    description:
      'Verify Gas Safe Register engineers and track annual gas safety certificate expiry across every property.',
    features: ['Engineer registration verification', 'Certificate expiry tracking', 'Renewal automation'],
    popular: true,
  },
  'epc-direct': {
    tagline: 'Energy Performance Certificate register',
    description:
      'Pull EPC data and ratings directly from the register so listings are always compliant and comparable.',
    features: ['Automatic EPC rating lookup', 'Compliance-ready listing data', 'Min EPC band alerts'],
  },
  'housing-ombudsman': {
    tagline: 'Housing Ombudsman Service',
    description:
      'Manage Housing Ombudsman complaints procedures and responses with documented, timestamped workflows.',
    features: ['Complaint log and tracking', 'Response deadline reminders', 'Audit-ready case history'],
  },
  'decent-homes': {
    tagline: 'Decent Homes Standard',
    description:
      'Assess properties against the Decent Homes Standard and schedule remediation to close compliance gaps.',
    features: ['Standard criteria assessment', 'Remediation task creation', 'Portfolio-level compliance view'],
  },

  // ── Accounting ─────────────────────────────────────────────
  xero: {
    tagline: 'Cloud accounting you already trust',
    description:
      'Push landlord and tenant ledgers into Xero automatically — reconciled rent, fees and client money, no re-keying.',
    features: ['Automatic ledger export', 'Bank reconciliation support', 'HMRC-compatible records'],
    popular: true,
  },
  quickbooks: {
    tagline: 'Intuit QuickBooks accounting',
    description:
      'Sync client account transactions, invoices and expenses to QuickBooks for a single view of your books.',
    features: ['Transaction sync', 'Invoice and expense mapping', 'Multi-currency support'],
  },
  freeagent: {
    tagline: 'Accounting built for small agencies',
    description:
      'Keep self-assessment and agency finances tidy with automatic feeds of rent, fees and supplier payments.',
    features: ['Automatic bank feed sync', 'Self-assessment support', 'Landlord statement export'],
  },
  sage: {
    tagline: 'Sage business accounting',
    description:
      'Export ledgers and invoices to Sage for payroll, VAT and year-end reporting without duplicate data entry.',
    features: ['Ledger export to Sage', 'VAT reporting alignment', 'Supplier payment records'],
  },
  'receipt-bank': {
    tagline: 'Receipt & expense capture',
    description:
      'Send receipts and invoices straight to Receipt Bank to keep every property expense categorised and audit-ready.',
    features: ['Receipt OCR and capture', 'Automatic categorisation', 'Expense report generation'],
  },

  // ── Communications ─────────────────────────────────────────
  twilio: {
    tagline: 'SMS, voice & messaging APIs',
    description:
      'Send rent reminders, viewing confirmations and status updates by SMS with Twilio reliability.',
    features: ['Programmable SMS delivery', 'Two-way messaging', 'Delivery receipts'],
    popular: true,
  },
  'whatsapp-business': {
    tagline: 'WhatsApp Business API',
    description:
      'Talk to tenants and landlords on WhatsApp — rent reminders, maintenance updates and document sharing.',
    features: ['WhatsApp templates & reminders', 'Rich media (docs, images)', 'Read receipts and status'],
    popular: true,
  },
  messagebird: {
    tagline: 'Global messaging platform',
    description:
      'Alternative global SMS and chat messaging for regions where local reach matters most.',
    features: ['International SMS coverage', 'Chat channel support', 'Delivery analytics'],
  },
  ringcentral: {
    tagline: 'Cloud phone system',
    description:
      'Bring agency calls, voicemail and click-to-call into your workflow with RingCentral integration.',
    features: ['Cloud telephony', 'Call log syncing', 'Extension management'],
  },
  voip: {
    tagline: 'VoIP telephony',
    description:
      'Power agency phone numbers and call routing over the internet with flexible VoIP.',
    features: ['Virtual numbers', 'Call recording', 'Low-cost international calling'],
  },

  // ── CRM & Marketing ────────────────────────────────────────
  hubspot: {
    tagline: 'CRM & marketing automation',
    description:
      'Sync contacts, deals and pipelines with HubSpot to run marketing automation on your property data.',
    features: ['Two-way contact sync', 'Deal and pipeline mapping', 'Marketing automation triggers'],
    popular: true,
  },
  mailchimp: {
    tagline: 'Email marketing platform',
    description:
      'Export matched contacts and lists to Mailchimp for newsletters, drip campaigns and property alerts.',
    features: ['Audience list sync', 'Campaign audience building', 'Open/click tracking'],
  },
  calendly: {
    tagline: 'Appointment scheduling',
    description:
      'Let buyers and tenants book viewings directly on your calendar with zero back-and-forth.',
    features: ['Viewing booking links', 'Agent calendar availability', 'Automatic reminders'],
    popular: true,
  },
  typeform: {
    tagline: 'Forms & applicant screening',
    description:
      'Capture applicant requirements and feedback with Typeform forms that feed straight into NextRoof.',
    features: ['Applicant intake forms', 'Viewing feedback capture', 'Lead enrichment'],
  },
  'google-business': {
    tagline: 'Google Business Profile',
    description:
      'Keep your agency’s Google Business Profile in sync so local buyers and sellers can find you.',
    features: ['Profile listing sync', 'Reviews & ratings aggregation', 'Local SEO signals'],
  },
  trustpilot: {
    tagline: 'Reviews that build trust',
    description:
      'Collect and display verified Trustpilot reviews on your agency profile and property pages.',
    features: ['Review request automation', 'Review display on profiles', 'Reputation monitoring'],
    popular: true,
  },

  // ── Data & Insights ────────────────────────────────────────
  'ons-house-prices': {
    tagline: 'ONS house price statistics',
    description:
      'Ground your valuations in official ONS house price indices for credible, defensible pricing.',
    features: ['Official price index data', 'Regional trend comparison', 'Valuation benchmarking'],
    popular: true,
  },
  'land-registry': {
    tagline: 'HM Land Registry data',
    description:
      'Look up ownership, title and sold-price data from the Land Registry to enrich every property record.',
    features: ['Title & ownership lookups', 'Sold price verification', 'Property history enrichment'],
    popular: true,
  },
  'use-land-property-data': {
    tagline: 'Use land and property data API',
    description:
      'Download HM Land Registry datasets — UK and overseas companies that own property, National Polygon, restrictive covenants and registered leases — with secure, time-limited download links.',
    features: [
      'Dataset catalogue & metadata',
      'Company property ownership data (CCOD/OCOD)',
      'National Polygon Service & lease/covenant datasets',
      'Secure 10-second download URLs',
    ],
    popular: true,
  },
  'zoopla-valuation': {
    tagline: 'Zoopla automated valuations',
    description:
      'Cross-check your AVM estimates against Zoopla’s valuation model for stronger pricing confidence.',
    features: ['Valuation cross-check', 'Price trend overlay', 'Report-ready outputs'],
  },
  'rightmove-house-price-index': {
    tagline: 'Rightmove house price index',
    description:
      'Track asking-price trends from Rightmove’s index to time listings and pricing decisions.',
    features: ['Asking price trends', 'Regional market comparison', 'Market timing insights'],
  },
  mapability: {
    tagline: 'Area insight & map data',
    description:
      'Visualise neighbourhoods with map data and amenity insights on every property page.',
    features: ['Neighbourhood mapping', 'Amenity proximity', 'Area heatmaps'],
  },
  'crime-data': {
    tagline: 'UK crime statistics',
    description:
      'Surface verified local crime stats so buyers and tenants can assess neighbourhood safety.',
    features: ['Street-level crime data', 'Annual trend views', 'Listing display widgets'],
  },
  'flood-risk': {
    tagline: 'Flood risk data',
    description:
      'Flag flood risk on listings and checks with official Environment Agency data.',
    features: ['Property flood-risk checks', 'Risk-band classification', 'Compliance documentation'],
  },
  'broadband-checker': {
    tagline: 'Broadband availability checker',
    description:
      'Show real broadband speeds and availability — a must-have for remote-working tenants.',
    features: ['Speed check lookup', 'Provider availability', 'Listing display widgets'],
  },
  'council-tax': {
    tagline: 'Council tax band data',
    description:
      'Attach council tax bands and charges to listings so buyers and tenants know running costs up front.',
    features: ['Council tax band lookup', 'Annual charge estimates', 'Cost transparency on listings'],
  },
  'energy-certificate': {
    tagline: 'EPC energy data',
    description:
      'Enrich every listing with EPC energy efficiency data and estimated running costs.',
    features: ['EPC rating enrichment', 'Estimated energy costs', 'Compliance flagging'],
  },

  // -- Hospitality / Short-Stay --
  guesty: {
    tagline: 'Short-term rental & hospitality infrastructure',
    description:
      'Connect to Guesty to manage short-let listings, availability, rates and reservations across Airbnb, Booking.com and direct channels — all from NextRoof.',
    features: [
      'Sync listings from Guesty into NextRoof',
      'Two-way calendar and availability management',
      'Reservation sync with guest details and payments',
      'Multi-channel distribution (Airbnb, Booking.com, Vrbo, direct)',
      'Rate plan and pricing management',
    ],
    popular: true,
  },
};
