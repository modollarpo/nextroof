# NextRoof Feature Expansion Plan
## Competing with Industry Giants — Full Feature Roadmap

---

## EXECUTIVE SUMMARY

This plan covers 13 major feature areas to transform NextRoof from a solid property management platform into a market-leading PropTech contender. Total estimated effort: **12-16 weeks** for a team of 3-4 developers.

---

## PHASE 1: CORE INFRASTRUCTURE (Weeks 1-3)

### 1. Multi-Tenant, Multi-Country Architecture

**Status:** Partially implemented (6 regions in billing). Needs expansion.

**Implementation:**

```
src/
  common/
    multi-tenant/
      tenant.context.ts          # AsyncLocalStorage for current tenant
      tenant.guard.ts            # Extracts tenant from JWT/header
      tenant.decorator.ts        # @TenantId() parameter decorator
      tenant.module.ts           # Global module
    multi-country/
      country.config.ts          # Per-country feature flags, regulations, currencies
      country.resolver.ts        # Resolves country from user/property/tenant
      regulations/
        uk.ts                    # UK-specific rules
        nigeria.ts               # Nigeria-specific rules
        ghana.ts                 # Ghana-specific rules
        kenya.ts                 # Kenya-specific rules
        south-africa.ts          # SA-specific rules
        uae.ts                   # UAE-specific rules
```

**Country Config Schema:**
```typescript
interface CountryConfig {
  code: string;                    // GB, NG, GH, KE, ZA, AE
  name: string;
  currency: string;                // GBP, NGN, GHS, KES, ZAR, AED
  currencySymbol: string;
  vatRate: number;
  timezone: string;
  
  // Regulatory
  agentLicensing: {
    required: boolean;
    bodies: string[];              // ['Propertymark', 'ARLA']
    verificationEndpoint?: string;
  };
  
  amlRequired: boolean;
  amlThreshold?: number;           // £0 in UK (all transactions)
  
  // Land ownership
  ownershipTypes: string[];        // ['freehold', 'leasehold', 'commonhold']
  foreignOwnershipAllowed: boolean;
  maxLeaseholdYears?: number;
  
  // Property taxes
  stampDuty?: StampDutyBand[];
  transferDuty?: TransferDutyBand[];
  annualPropertyTax?: number;      // Percentage
  
  // Portal integrations
  portals: PortalConfig[];
  
  // Compliance documents
  complianceDocs: ComplianceDoc[];
  
  // Deposit protection
  depositScheme?: string;
  depositMaxWeeks?: number;
  
  // Rent controls
  rentControlEnabled: boolean;
  rentIncreaseNoticeDays?: number;
}
```

**Per-Country Specific Features:**

| Feature | UK | Nigeria | Ghana | Kenya | South Africa | UAE |
|---------|-----|---------|-------|-------|-------------|-----|
| **Agent License** | Propertymark/ARLA | ESVARBN | Licensed agents | EARB registered | PPRA registered | RERA broker card |
| **AML** | Mandatory all transactions | CBN guidelines | AML Act 2020 | Proceeds of Crime Act | FIC Act | UAE AML law |
| **Deposit** | Protected (TDS/DPS/MyDeposits) | 1-3 months | 6-12 months | 1-3 months | 1-2 months | 5% of annual rent |
| **Stamp Duty** | 0-12% (slab) | 0.75% ( Lagos) | 0.25-1% | 1-4% | 0-11% transfer duty | 4% DLD fee |
| **EPC** | Mandatory (E minimum) | Not required | Not required | Not required | Not required | Not required |
| **Rent Control** | Limited (Renters Reform) | State-specific | None | None | None | RERA caps |
| **Land Registry** | HM Land Registry | State Land Registry | Lands Commission | Ministry of Lands | Deeds Office | DLD |
| **Ownership** | Freehold/Leasehold | Governor's consent | Stool/family lands | Mixed | Freehold/Sectional | Freehold zones |
| **Foreign Ownership** | Allowed | Restricted | Allowed with consent | 99yr leasehold | Allowed (some restrictions) | Freehold zones only |

---

### 2. Agent & Partner Verification System

**Backend Module:** `src/verification/`

**Entities:**
```typescript
@Entity('agent_verifications')
class AgentVerification {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() agentId: string;
  @Column() verificationType: string;  // 'aml', 'professional', 'identity', 'address'
  @Column() status: string;            // 'pending', 'submitted', 'verified', 'rejected', 'expired'
  @Column({ type: 'jsonb' }) documents: VerificationDocument[];
  @Column() verifiedAt?: Date;
  @Column() expiresAt?: Date;
  @Column() verifiedBy?: string;
  @Column({ type: 'jsonb' }) metadata: Record<string, any>;
}

@Entity('partner_verifications')
class PartnerVerification {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() partnerId: string;
  @Column() partnerType: string;       // 'contractor', 'surveyor', 'solicitor', 'accountant'
  @Column() status: string;
  @Column({ type: 'jsonb' }) credentials: PartnerCredential[];
  @Column() insuranceExpiry?: Date;
  @Column() publicLiability?: number;
}
```

**Verification Types:**

| Type | UK | Nigeria | Kenya | UAE |
|------|-----|---------|-------|-----|
| **AML/KYC** | HMRC registration, ID verification | BVN verification, CAC registration | National ID, KRA PIN | Emirates ID, trade license |
| **Professional** | Propertymark/ARLA membership | ESVARBN registration | EARB registration | RERA broker card |
| **Identity** | Passport/Driving licence | National ID/International passport | National ID/Huduma Namba | Emirates ID |
| **Address** | Utility bill (3 months) | Utility bill + reference | Utility bill | DEWA bill |
| **Insurance** | Professional indemnity | Professional indemnity | Professional indemnity | Professional indemnity |
| **Bank** | Sort code + account number | Account number + BVN | Account number + bank code | IBAN |

**Verification Service:**
```typescript
@Injectable()
class VerificationService {
  // Automated checks
  async verifyAML(agentId: string, country: string): Promise<VerificationResult> {
    const config = this.countryConfig.get(country);
    if (config.amlRequired) {
      // UK: Check HMRC supervised business register
      // Nigeria: Verify BVN against NIBSS
      // Kenya: Verify against eCitizen
      // UAE: Verify against MoEC
    }
  }

  async verifyProfessionalMembership(agentId: string): Promise<VerificationResult> {
    // UK: Scrape Propertymark member directory
    // Nigeria: Check ESVARBN register
    // Kenya: Verify EARB registration
    // UAE: Check RERA broker card validity
  }

  // Trust score calculation
  async calculateTrustScore(agentId: string): Promise<TrustScore> {
    const verifications = await this.getVerifications(agentId);
    return {
      overall: number,           // 0-100
      aml: boolean,
      professional: boolean,
      identity: boolean,
      insurance: boolean,
      yearsActive: number,
      completionRate: number,
      responseTime: number,
    };
  }
}
```

**Trust Badge System:**
- **Verified Agent** — AML + Identity + Professional membership
- **Premium Agent** — All verifications + 1+ year active + 90%+ completion rate
- **Trusted Partner** — Contractor/surveyor with insurance + public liability

---

### 3. Seamless Homeowner Property Upload

**Flow:**
```
Homeowner → Postcode Lookup → Property Details → AI Description → Photos → Review → Publish
```

**Backend:** `src/property-upload/`

**Postcode Lookup Integration:**
```typescript
@Injectable()
class PostcodeService {
  // UK: Royal Mail / Ideal Postcodes API
  async lookupUK(postcode: string): Promise<AddressResult[]> {
    const r = await fetch(`https://api.ideal-postcodes.co.uk/postcodes/${postcode}`);
    // Returns: line_1, line_2, line_3, town, county, postcode, uprn
  }

  // Nigeria: NIPOST postcode database
  async lookupNG(postcode: string): Promise<AddressResult[]> {
    // Local database of Nigerian postcodes
  }

  // Kenya: County/sub-county/postcode mapping
  async lookupKE(postcode: string): Promise<AddressResult[]> {
    // Kenya postal codes
  }

  // Universal: Google Places Autocomplete
  async lookupUniversal(query: string): Promise<AddressResult[]> {
    const r = await fetch(
      `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${query}&key=${this.apiKey}`
    );
    // Returns formatted address + place_id for details lookup
  }

  // UPRN lookup (UK Unique Property Reference Number)
  async lookupByUPRN(uprn: string): Promise<PropertyDetails> {
    // Returns: property type, bedrooms, bathrooms, square footage, EPC rating
    // Source: Ordnance Survey / VOA data
  }
}
```

**Property Upload DTO:**
```typescript
class PropertyUploadDto {
  // Auto-filled from postcode
  addressLine1: string;
  addressLine2?: string;
  city: string;
  county?: string;
  postcode: string;
  country: string;
  uprn?: string;
  latitude?: number;
  longitude?: number;
  
  // Property details
  propertyType: 'detached' | 'semi-detached' | 'terraced' | 'flat' | 'bungalow' | 'cottage' | 'maisonette' | 'studio';
  bedrooms: number;
  bathrooms: number;
  receptions: number;
  squareFootage?: number;
  yearBuilt?: string;
  
  // Listing details
  listingType: 'rent' | 'sale';
  price: number;
  availableFrom?: string;
  description?: string;  // Auto-generated if empty
  
  // Features
  features: string[];     // ['parking', 'garden', 'ensuite', 'fireplace']
  furnishings?: string;   // 'furnished' | 'unfurnished' | 'part-furnished'
  
  // Compliance
  epcRating?: string;
  epcExpiry?: string;
  gasSafetyExpiry?: string;
  electricalSafetyExpiry?: string;
  
  // Photos
  photos: string[];       // Blob storage URLs
  floorPlan?: string;
  virtualTour?: string;
}
```

**Homeowner Upload Flow:**
```typescript
@Injectable()
class PropertyUploadService {
  // Step 1: Postcode lookup fills address
  async lookupAddress(postcode: string) {
    const addresses = await this.postcode.lookupUK(postcode);
    return addresses;  // User selects from dropdown
  }

  // Step 2: UPRN lookup fills property details
  async prefillFromUPRN(uprn: string) {
    const details = await this.postcode.lookupByUPRN(uprn);
    return {
      propertyType: details.type,
      bedrooms: details.bedrooms,
      bathrooms: details.bathrooms,
      squareFootage: details.floorArea,
      epcRating: details.epcRating,
    };
  }

  // Step 3: AI generates description
  async generateDescription(property: PropertyUploadDto) {
    return this.ai.generatePropertyDescription({
      ...property,
      comparableSales: await this.valuation.getComparables(property),
      localArea: await this.ai.getAreaInfo(property.postcode),
    });
  }

  // Step 4: Compliance check before publish
  async checkCompliance(property: PropertyUploadDto) {
    const config = this.countryConfig.get(property.country);
    return {
      canList: boolean,
      blockers: string[],
      warnings: string[],
      requiredDocuments: string[],
    };
  }
}
```

---

## PHASE 2: AI & INTELLIGENCE (Weeks 3-6)

### 4. AI Property Descriptions & Content Generation

**Backend:** `src/ai-content/`

**Service:**
```typescript
@Injectable()
class AIContentService {
  private readonly azureOpenAI: AzureOpenAIClient;

  async generatePropertyDescription(data: {
    property: PropertyUploadDto;
    comparables?: ComparableSale[];
    areaInfo?: AreaInfo;
    style?: 'professional' | 'casual' | 'luxury' | 'family' | 'investor';
    maxLength?: number;
  }): Promise<PropertyDescription> {
    
    const prompt = `
      Generate a ${data.style || 'professional'} property listing description for:
      
      Property Details:
      - Type: ${data.property.propertyType}
      - Bedrooms: ${data.property.bedrooms}
      - Bathrooms: ${data.property.bathrooms}
      - Square footage: ${data.property.squareFootage || 'Not specified'}
      - Features: ${data.property.features.join(', ')}
      - Price: ${data.property.price} ${data.property.country === 'GB' ? 'GBP' : data.property.country}
      - Available: ${data.property.availableFrom || 'Now'}
      
      ${data.areaInfo ? `
      Local Area:
      - Neighbourhood: ${data.areaInfo.name}
      - Transport: ${data.areaInfo.transport.join(', ')}
      - Schools: ${data.areaInfo.schools.map(s => `${s.name} (${s.rating})`).join(', ')}
      - Amenities: ${data.areaInfo.amenities.join(', ')}
      ` : ''}
      
      ${data.comparables?.length ? `
      Recent sales in area:
      ${data.comparables.map(c => `- ${c.address}: £${c.price} (${c.bedrooms} bed, ${c.propertyType})`).join('\n')}
      ` : ''}
      
      Requirements:
      - Generate a compelling, accurate description
      - Include key features naturally
      - Mention transport links and local amenities
      - Include EPC rating and tenure
      - ${data.property.country === 'GB' ? 'Include council tax band if known' : ''}
      - ${data.property.country === 'NG' ? 'Include service charge and land use type' : ''}
      - End with a call to action
      - Maximum ${data.maxLength || 300} words
      - Do NOT make up information not provided
      - Comply with UK Consumer Protection from Unfair Trading Regulations 2008
    `;

    const result = await this.azureOpenAI.chat({
      model: 'gpt-4o',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.7,
      maxTokens: 500,
    });

    return {
      description: result.content,
      style: data.style,
      wordCount: result.content.split(' ').length,
      complianceFlags: await this.checkComplianceFlags(result.content),
    };
  }

  // Generate multiple styles simultaneously
  async generateMultipleStyles(property: PropertyUploadDto) {
    const styles: DescriptionStyle[] = ['professional', 'luxury', 'family', 'investor'];
    return Promise.all(
      styles.map(style => this.generatePropertyDescription({ property, style }))
    );
  }

  // Generate social media posts
  async generateSocialPosts(property: PropertyUploadDto) {
    const desc = await this.generatePropertyDescription({ property, maxLength: 150 });
    return {
      twitter: this.truncateToTwitter(desc.description),
      instagram: this.generateInstagramCaption(property),
      facebook: this.generateFacebookPost(property),
      linkedin: this.generateLinkedInPost(property),
    };
  }

  // Generate email campaign
  async generateEmailCampaign(property: PropertyUploadDto, recipients: string[]) {
    return {
      subject: await this.generateEmailSubject(property),
      body: await this.generateEmailBody(property),
      recipients,
    };
  }

  // Compliance check on generated content
  private async checkComplianceFlags(content: string): Promise<ComplianceFlag[]> {
    const flags: ComplianceFlag[] = [];
    
    // Check for banned phrases
    const bannedPhrases = ['investment opportunity', 'guaranteed returns', 'no risk'];
    for (const phrase of bannedPhrases) {
      if (content.toLowerCase().includes(phrase)) {
        flags.push({ type: 'warning', message: `Potentially misleading: "${phrase}"` });
      }
    }

    // Check for required disclosures
    if (!content.includes('EPC')) {
      flags.push({ type: 'info', message: 'Consider including EPC rating' });
    }

    return flags;
  }
}
```

**Frontend Component:**
```typescript
// Property description generator with real-time preview
export function PropertyDescriptionGenerator({ property }) {
  const [style, setStyle] = useState('professional');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const generate = async () => {
    setLoading(true);
    const result = await api.post('/ai-content/description', { property, style });
    setDescription(result.data.description);
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        {['professional', 'luxury', 'family', 'investor', 'casual'].map(s => (
          <button key={s} onClick={() => setStyle(s)}
            className={`px-3 py-1.5 rounded-lg text-sm capitalize ${style === s ? 'bg-teal-50 text-teal-700 border border-teal-200' : 'bg-slate-100 text-slate-600'}`}>
            {s}
          </button>
        ))}
      </div>
      <Button onClick={generate} loading={loading}>Generate Description</Button>
      {description && (
        <div className="card p-4">
          <p className="text-sm text-slate-700 whitespace-pre-wrap">{description}</p>
          <div className="flex items-center gap-4 mt-3 text-xs text-slate-400">
            <span>{description.split(' ').length} words</span>
            <CopyButton text={description} label="Copy" />
          </div>
        </div>
      )}
    </div>
  );
}
```

---

### 5. AI Image Generation & Enhancement

**Backend:** `src/ai-images/`

```typescript
@Injectable()
class AIImageService {
  // Generate property listing images from floor plans
  async generateListingImages(data: {
    floorPlan?: string;
    photos: string[];
    style?: 'modern' | 'traditional' | 'luxury';
  }): Promise<GeneratedImages> {
    
    // 1. Enhance existing photos
    const enhanced = await Promise.all(
      data.photos.map(photo => this.enhancePhoto(photo))
    );

    // 2. Generate hero image if floor plan provided
    let heroImage = null;
    if (data.floorPlan) {
      heroImage = await this.generateHeroImage(data.floorPlan, data.style);
    }

    // 3. Generate virtual staging for empty rooms
    const staged = await this.virtualStaging(data.photos);

    return { enhanced, heroImage, staged };
  }

  // Photo enhancement using Azure OpenAI Vision
  private async enhancePhoto(photoUrl: string): Promise<EnhancedPhoto> {
    // Analyze photo for issues
    const analysis = await this.azureOpenAI.vision({
      imageUrl: photoUrl,
      prompt: 'Analyze this property photo. Identify: room type, lighting quality, any issues (clutter, damage), suggested improvements.',
    });

    return {
      original: photoUrl,
      analysis: analysis.content,
      suggestions: this.extractSuggestions(analysis.content),
    };
  }

  // Virtual staging for empty rooms
  private async virtualStaging(photos: string[]): Promise<VirtualStaging[]> {
    // Use Azure OpenAI DALL-E to generate staged versions
    const results = [];
    for (const photo of photos) {
      const roomType = await this.detectRoomType(photo);
      if (roomType.is_empty) {
        const staged = await this.azureOpenAI.generateImage({
          prompt: `Professionally staged ${roomType.type} with modern furniture, neutral colours, natural lighting`,
          image: photo,
          size: '1024x1024',
        });
        results.push({ original: photo, staged: staged.url, roomType: roomType.type });
      }
    }
    return results;
  }

  // Generate virtual tour from photos
  async generateVirtualTour(photos: string[]): Promise<VirtualTour> {
    // Stitch photos into 360° panorama
    // Generate transition effects
    // Add interactive hotspots
    return { tourUrl: string, duration: number };
  }
}
```

---

### 6. Property Valuation with Comparable Sales

**Backend:** `src/valuation/`

**Data Sources:**
```typescript
@Injectable()
class ValuationService {
  // HM Land Registry Price Paid Data (UK)
  async getUKComparables(params: {
    postcode: string;
    propertyType: string;
    bedrooms: number;
    radius?: number;  // miles
    months?: number;  // lookback
  }): Promise<ComparableSale[]> {
    
    // 1. Check cache first
    const cached = await this.redis.get(`comparables:${params.postcode}`);
    if (cached) return JSON.parse(cached);

    // 2. Query Land Registry API
    const r = await fetch(
      `https://landregistry.data.gov.uk/app/ppd?limit=100&propertyType=${params.propertyType}` +
      `&min_date=${this.getDateMonthsAgo(params.months || 12)}` +
      `&postcode=${params.postcode}`
    );

    const sales = await this.parseLandRegistryResponse(r);

    // 3. Filter by similarity
    const comparables = sales
      .filter(s => s.propertyType === params.propertyType)
      .filter(s => Math.abs(s.bedrooms - params.bedrooms) <= 1)
      .filter(s => this.isWithinRadius(s.coordinates, params.coordinates, params.radius || 1))
      .map(s => ({
        address: s.address,
        price: s.price,
        date: s.date,
        propertyType: s.propertyType,
        bedrooms: s.bedrooms,
        sqft: s.squareFootage,
        pricePerSqft: s.price / s.squareFootage,
        distance: this.calculateDistance(params.coordinates, s.coordinates),
      }))
      .sort((a, b) => a.date > b.date ? -1 : 1);  // Most recent first

    // 4. Cache for 24 hours
    await this.redis.set(`comparables:${params.postcode}`, JSON.stringify(comparables), 'EX', 86400);

    return comparables;
  }

  // Automated Valuation Model (AVM)
  async calculateAVM(property: PropertyUploadDto): Promise<ValuationResult> {
    const comparables = await this.getUKComparables({
      postcode: property.postcode,
      propertyType: property.propertyType,
      bedrooms: property.bedrooms,
    });

    // Hedonic regression model
    const baseValue = this.hedonicRegression(property, comparables);

    // Adjustments
    const adjustments = {
      location: this.locationAdjustment(property.postcode),
      condition: this.conditionAdjustment(property),
      features: this.featureAdjustment(property.features),
      market: this.marketTrendAdjustment(property.postcode),
    };

    const adjustedValue = baseValue * 
      (1 + adjustments.location) *
      (1 + adjustments.condition) *
      (1 + adjustments.features) *
      (1 + adjustments.market);

    // Confidence score based on comparables quality
    const confidence = this.calculateConfidence(comparables, property);

    return {
      estimatedValue: Math.round(adjustedValue),
      confidence,
      lowEstimate: Math.round(adjustedValue * 0.9),
      highEstimate: Math.round(adjustedValue * 1.1),
      comparables: comparables.slice(0, 5),
      methodology: 'hedonic_regression',
      dataPoints: comparables.length,
      lastUpdated: new Date(),
    };
  }

  // Multi-country valuation
  async getComparables(property: PropertyUploadDto): Promise<ComparableSale[]> {
    const config = this.countryConfig.get(property.country);
    
    switch (property.country) {
      case 'GB':
        return this.getUKComparables(property);
      case 'NG':
        return this.getNigeriaComparables(property);  // Private data sources
      case 'ZA':
        return this.getSAComparables(property);  // Lightstone / TPN data
      case 'AE':
        return this.getUAEComparables(property);  // DLD data
      default:
        return this.getGlobalComparables(property);  // Google Places + listings
    }
  }
}
```

**Frontend Valuation Component:**
```typescript
export function PropertyValuation({ property }) {
  const { data: valuation, isLoading } = useQuery({
    queryKey: ['valuation', property.id],
    queryFn: () => api.get(`/valuation/${property.id}`),
  });

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="font-bold text-slate-900">Property Valuation</h3>
        <Badge color={valuation?.confidence >= 80 ? 'green' : valuation?.confidence >= 50 ? 'amber' : 'red'}>
          {valuation?.confidence}% confidence
        </Badge>
      </div>

      {/* Valuation range */}
      <div className="text-center mb-6">
        <p className="text-sm text-slate-500">Estimated Value</p>
        <p className="text-3xl font-bold text-slate-900">
          £{valuation?.estimatedValue?.toLocaleString()}
        </p>
        <p className="text-sm text-slate-500 mt-1">
          Range: £{valuation?.lowEstimate?.toLocaleString()} – £{valuation?.highEstimate?.toLocaleString()}
        </p>
      </div>

      {/* Comparable sales */}
      <div className="space-y-3">
        <p className="text-sm font-semibold text-slate-700">Recent Sales Nearby</p>
        {valuation?.comparables?.map((comp, i) => (
          <div key={i} className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
            <div>
              <p className="text-sm font-medium text-slate-900">{comp.address}</p>
              <p className="text-xs text-slate-500">{comp.bedrooms} bed · {comp.propertyType} · {comp.date}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-bold text-slate-900">£{comp.price.toLocaleString()}</p>
              <p className="text-xs text-slate-400">£{comp.pricePerSqft}/sqft</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

---

## PHASE 3: CONTRACTOR MARKETPLACE (Weeks 6-8)

### 7. Blue-Collar Contractor Marketplace

**Backend:** `src/contractor-marketplace/`

**Entities:**
```typescript
@Entity('contractor_profiles')
class ContractorProfile {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column() trade: string;           // 'electrician', 'plumber', 'carpenter', 'painter', 'mover', 'cleaner', 'roofer', 'gardener'
  @Column({ type: 'jsonb' }) qualifications: Qualification[];
  @Column({ type: 'jsonb' }) insurance: InsuranceDetails;
  @Column({ type: 'jsonb' }) serviceAreas: ServiceArea[];
  @Column({ type: 'decimal', precision: 3, scale: 1 }) rating: number;
  @Column() totalJobs: number;
  @Column() responseTime: string;    // '< 1 hour', '< 24 hours'
  @Column({ type: 'decimal', precision: 10, scale: 2 }) hourlyRate?: number;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) fixedRates?: Record<string, number>;
  @Column({ type: 'simple-array' }) photos: string[];
  @Column({ type: 'jsonb' }) availability: Availability;
  @Column() verified: boolean;
  @Column() featured: boolean;
}

@Entity('contractor_jobs')
class ContractorJob {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() propertyId: string;
  @Column() contractorId: string;
  @Column() trade: string;
  @Column() description: string;
  @Column() priority: string;        // 'emergency', 'urgent', 'scheduled'
  @Column() status: string;          // 'quoted', 'accepted', 'in_progress', 'completed', 'invoiced'
  @Column({ type: 'decimal', precision: 10, scale: 2 }) quotedAmount?: number;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) finalAmount?: number;
  @Column() scheduledDate?: Date;
  @Column() completedDate?: Date;
  @Column({ type: 'jsonb' }) photos: JobPhoto[];
  @Column() rating?: number;
  @Column() review?: string;
}

@Entity('contractor_quotes')
class ContractorQuote {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() jobId: string;
  @Column() contractorId: string;
  @Column({ type: 'decimal', precision: 10, scale: 2 }) amount: number;
  @Column() breakdown: string;       // Itemised quote
  @Column() validUntil: Date;
  @Column() status: string;          // 'pending', 'accepted', 'rejected', 'expired'
  @Column({ type: 'jsonb' }) attachments: string[];
}
```

**UK-Specific Trades & Integration:**

| Trade | UK Market Size | Key Platforms | Integration Approach |
|-------|---------------|---------------|---------------------|
| **Electricians** | £2.1B | NAPIT, ELECSA, Part P | Verify Part P registration |
| **Plumbers** | £1.8B | Gas Safe Register, CIPHE | Verify Gas Safe registration |
| **Carpenters** | £1.2B | Checkatrade, MyBuilder | Booking integration |
| **Painters** | £900M | Checkatrade, Rated People | Quote comparison |
| **Movers** | £1.4B | AnyVan, Really Moving | Direct API integration |
| **Cleaners** | £1.1B | Handy, Housekeep | Booking integration |
| **Roofers** | £800M | Checkatrade, TrustATrader | Verification |
| **Gardeners** | £600M | Bark, Checkatrade | Quote comparison |

**Contractor Discovery:**
```typescript
@Injectable()
class ContractorMarketplaceService {
  // Find contractors by trade and location
  async findContractors(params: {
    trade: string;
    postcode: string;
    radius?: number;
    availability?: string;
    maxRate?: number;
    rating?: number;
    verified?: boolean;
  }): Promise<ContractorMatch[]> {
    
    // 1. Search internal database
    const internal = await this.contractorRepo
      .createQueryBuilder('c')
      .where('c.trade = :trade', { trade: params.trade })
      .andWhere('ST_DWithin(c.location, ST_MakePoint(:lng, :lat), :radius)', {
        lng: params.coordinates.lng,
        lat: params.coordinates.lat,
        radius: params.radius || 10000,  // metres
      })
      .andWhere('c.verified = :verified', { verified: params.verified ?? true })
      .getMany();

    // 2. Search external platforms (Checkatrade, Rated People, etc.)
    const external = await this.searchExternalPlatforms(params);

    // 3. Combine and rank
    return [...internal, ...external]
      .sort((a, b) => b.rating - a.rating)
      .sort((a, b) => a.distance - b.distance);
  }

  // Auto-dispatch for maintenance requests
  async autoDispatch(maintenance: MaintenanceRequest): Promise<ContractorMatch[]> {
    const trade = this.categoriseMaintenance(maintenance.category);
    const contractors = await this.findContractors({
      trade,
      postcode: maintenance.propertyPostcode,
      availability: 'today',
      verified: true,
    });

    // Notify top 3 contractors
    const top3 = contractors.slice(0, 3);
    await Promise.all(
      top3.map(c => this.notifyContractor(c, maintenance))
    );

    return top3;
  }

  // UK-specific verification
  async verifyUKContractor(contractorId: string): Promise<VerificationResult> {
    const contractor = await this.contractorRepo.findOne(contractorId);
    
    const checks = {
      gasSafe: contractor.trade === 'plumber' ? await this.checkGasSafeRegister(contractor.registrationNumber) : null,
      partP: contractor.trade === 'electrician' ? await this.checkNAPIT(contractor.registrationNumber) : null,
      insurance: await this.checkPublicLiability(contractor.insurance),
      cscs: await this.checkCSCSCard(contractor.cscsNumber),  // Construction Skills
    };

    return {
      verified: Object.values(checks).every(c => c?.valid),
      checks,
    };
  }
}
```

---

## PHASE 4: CSV UPLOAD & WEBSITE INTEGRATION (Weeks 8-10)

### 8. CSV/Excel Bulk Property Upload

**Backend:** `src/bulk-upload/`

```typescript
@Injectable()
class BulkUploadService {
  // Parse CSV/Excel file
  async parseFile(file: Express.Multer.File): Promise<ParsedProperties> {
    if (file.mimetype === 'text/csv') {
      return this.parseCSV(file.buffer);
    } else if (file.mimetype.includes('spreadsheet') || file.originalname.endsWith('.xlsx')) {
      return this.parseExcel(file.buffer);
    }
    throw new BadRequestException('Unsupported file format');
  }

  private async parseCSV(buffer: Buffer): Promise<ParsedProperties> {
    const results = [];
    const stream = Readable.from(buffer.toString());
    
    return new Promise((resolve, reject) => {
      stream
        .pipe(csv({
          mapHeaders: ({ header }) => this.normaliseHeader(header),
        }))
        .on('data', (row) => results.push(this.mapRowToProperty(row)))
        .on('end', () => resolve({ properties: results, errors: [] }))
        .on('error', reject);
    });
  }

  // Normalise various column name formats
  private normaliseHeader(header: string): string {
    const mappings: Record<string, string> = {
      'bedrooms': 'bedrooms', 'beds': 'bedrooms', 'bed': 'bedrooms', 'number_of_bedrooms': 'bedrooms',
      'bathrooms': 'bathrooms', 'baths': 'bathrooms', 'bath': 'bathrooms',
      'property_type': 'propertyType', 'type': 'propertyType', 'prop_type': 'propertyType',
      'address_line_1': 'addressLine1', 'address1': 'addressLine1', 'address_line1': 'addressLine1',
      'city': 'city', 'town': 'city', 'locality': 'city',
      'postcode': 'postcode', 'post_code': 'postcode', 'postal_code': 'postcode',
      'price': 'price', 'rent': 'price', 'asking_price': 'price', 'monthly_rent': 'price',
      'listing_type': 'listingType', 'type_of_listing': 'listingType',
      'description': 'description', 'desc': 'description',
      'features': 'features', 'amenities': 'features',
      'photos': 'photos', 'images': 'photos', 'photo_urls': 'photos',
    };
    return mappings[header.toLowerCase().trim()] || header;
  }

  // Validate and map row to property
  private mapRowToProperty(row: Record<string, string>): ParsedProperty {
    const errors: string[] = [];
    
    // Validate required fields
    if (!row.addressLine1) errors.push('Address is required');
    if (!row.postcode) errors.push('Postcode is required');
    if (!row.price || isNaN(parseFloat(row.price))) errors.push('Valid price is required');
    if (!row.bedrooms || isNaN(parseInt(row.bedrooms))) errors.push('Valid bedroom count is required');
    
    // Validate property type
    const validTypes = ['detached', 'semi-detached', 'terraced', 'flat', 'bungalow', 'cottage', 'maisonette', 'studio'];
    if (row.propertyType && !validTypes.includes(row.propertyType.toLowerCase())) {
      errors.push(`Invalid property type: ${row.propertyType}`);
    }

    return {
      addressLine1: row.addressLine1,
      city: row.city,
      postcode: row.postcode,
      propertyType: row.propertyType?.toLowerCase() || 'flat',
      bedrooms: parseInt(row.bedrooms) || 1,
      bathrooms: parseInt(row.bathrooms) || 1,
      price: parseFloat(row.price) || 0,
      listingType: row.listingType?.toLowerCase() || 'rent',
      description: row.description,
      features: row.features?.split(',').map(f => f.trim()) || [],
      photos: row.photos?.split(',').map(p => p.trim()) || [],
      errors,
      valid: errors.length === 0,
    };
  }

  // Bulk import with validation
  async bulkImport(file: Express.Multer.File, userId: string): Promise<ImportResult> {
    const parsed = await this.parseFile(file);
    const valid = parsed.properties.filter(p => p.valid);
    const invalid = parsed.properties.filter(p => !p.valid);

    // Import valid properties
    const imported = [];
    for (const property of valid) {
      try {
        const created = await this.propertyService.create({
          ...property,
          uploadedBy: userId,
          source: 'csv_import',
        });
        imported.push(created);
      } catch (e) {
        invalid.push({ ...property, errors: [...property.errors, e.message] });
      }
    }

    return {
      total: parsed.properties.length,
      imported: imported.length,
      failed: invalid.length,
      errors: invalid,
    };
  }
}

// CSV template download
@Controller('bulk-upload')
class BulkUploadController {
  @Get('template')
  @Header('Content-Type', 'text/csv')
  downloadTemplate(): StreamableFile {
    const template = [
      'address_line_1,address_line_2,city,county,postcode,property_type,bedrooms,bathrooms,receptions,price,listing_type,description,features,photos',
      '123 Example Street,Apt 4,London,Greater London,SW1A 1AA,flat,2,1,1,1500,rent,"Spacious 2 bed flat","parking,garden,ensuite","https://example.com/photo1.jpg,https://example.com/photo2.jpg"',
    ].join('\n');
    
    return new StreamableFile(Buffer.from(template), {
      type: 'text/csv',
      disposition: 'attachment; filename="nextroof_property_template.csv"',
    });
  }
}
```

---

### 9. Agency Website Integration (Embed Widget)

**Backend:** `src/widget/`

```typescript
@Injectable()
class WidgetService {
  // Generate embeddable widget for agency websites
  async generateWidget(agencyId: string, config: WidgetConfig): Promise<WidgetCode> {
    const token = this.generateWidgetToken(agencyId);
    
    const widgetConfig = {
      agencyId,
      theme: config.theme || 'light',
      primaryColor: config.primaryColor || '#0f2942',
      fontFamily: config.fontFamily || 'DM Sans',
      display: config.display || 'grid',  // 'grid' | 'list' | 'map'
      limit: config.limit || 12,
      showSearch: config.showSearch ?? true,
      showFilters: config.showFilters ?? true,
      sortBy: config.sortBy || 'newest',
    };

    return {
      // Option 1: Iframe embed
      iframe: `<iframe src="https://widget.nextroof.co.uk/embed/${agencyId}?config=${encodeURIComponent(JSON.stringify(widgetConfig))}" width="100%" height="600" frameborder="0" style="border:none;border-radius:12px;"></iframe>`,
      
      // Option 2: JavaScript widget (SEO-friendly)
      script: `<script src="https://widget.nextroof.co.uk/widget.js" data-agency="${agencyId}" data-config='${JSON.stringify(widgetConfig)}'></script>`,
      
      // Option 3: React component
      react: `<NextRoofWidget agencyId="${agencyId}" config={${JSON.stringify(widgetConfig)}} />`,
      
      // Option 4: API endpoint for custom integrations
      api: `https://api.nextroof.co.uk/v1/widget/${agencyId}/listings`,
      
      token,
    };
  }

  // Widget API endpoint
  async getWidgetListings(agencyId: string, params: any) {
    return this.propertyService.find({
      where: { agencyId, status: 'published' },
      take: params.limit || 12,
      order: { createdAt: 'DESC' },
    });
  }

  // Track widget interactions
  async trackWidgetEvent(event: WidgetEvent) {
    await this.analytics.track({
      type: event.type,  // 'view', 'click', 'inquiry', 'share'
      propertyId: event.propertyId,
      agencyId: event.agencyId,
      source: 'widget',
      metadata: {
        referrer: event.referrer,
        userAgent: event.userAgent,
      },
    });
  }
}
```

**Widget Frontend (React Component):**
```typescript
// Embeddable React component for agency websites
export function NextRoofWidget({ agencyId, config }) {
  const { data: listings } = useQuery({
    queryKey: ['widget-listings', agencyId],
    queryFn: () => fetch(`https://api.nextroof.co.uk/v1/widget/${agencyId}/listings`).then(r => r.json()),
  });

  return (
    <div className="nextroof-widget" style={{ fontFamily: config.fontFamily }}>
      {config.showSearch && <WidgetSearch />}
      {config.showFilters && <WidgetFilters />}
      
      <div className={`widget-grid grid-cols-${config.display === 'grid' ? 3 : 1}`}>
        {listings?.slice(0, config.limit).map(listing => (
          <WidgetCard key={listing.id} listing={listing} theme={config.theme} />
        ))}
      </div>
    </div>
  );
}
```

---

## PHASE 5: CONTRACTS & COMPLIANCE (Weeks 10-12)

### 10. AI Contract Generation

**Backend:** `src/contracts/`

```typescript
@Injectable()
class ContractService {
  // Generate AST (Assured Shorthold Tenancy)
  async generateAST(data: ASTInput): Promise<Contract> {
    const config = this.countryConfig.get(data.country);
    
    const template = await this.getTemplate('ast', data.country);
    
    // Fill template with AI
    const filled = await this.azureOpenAI.chat({
      model: 'gpt-4o',
      messages: [{
        role: 'user',
        content: `Generate a complete AST tenancy agreement for ${data.country} with:
          Landlord: ${data.landlordName}
          Tenant: ${data.tenantName}
          Property: ${data.propertyAddress}
          Rent: ${data.rent} ${config.currency} per ${data.rentPeriod}
          Term: ${data.startDate} to ${data.endDate}
          Deposit: ${data.deposit} (${config.depositMaxWeeks} weeks max)
          
          Include all mandatory clauses for ${config.name}:
          ${config.mandatoryClauses?.join('\n')}
          
          Generate as professional legal document.`
      }],
      temperature: 0.3,
    });

    return {
      content: filled.content,
      type: 'ast',
      country: data.country,
      version: this.getVersion(data.country),
      lastUpdated: this.getTemplateVersion(data.country),
    };
  }

  // Generate other contract types
  async generateContract(type: string, data: any): Promise<Contract> {
    const generators: Record<string, Function> = {
      'ast': this.generateAST,
      'periodic': this.generatePeriodicTenancy,
      'licence': this.generateLicenceToOccupy,
      'guarantor': this.generateGuarantorAgreement,
      'notice_section21': this.generateSection21Notice,
      'notice_section8': this.generateSection8Notice,
      'inventory': this.generateInventorySchedule,
      'check_in': this.generateCheckInReport,
      'check_out': this.generateCheckOutReport,
    };

    return generators[type].call(this, data);
  }

  // Country-specific contract clauses
  private getMandatoryClauses(country: string): string[] {
    const clauses: Record<string, string[]> = {
      'GB': [
        'Prescribed information about deposit protection',
        'How to Rent guide reference',
        'Energy Performance Certificate reference',
        'Gas Safety Certificate reference',
        'Right to Rent check confirmation',
        'Renters Rights Act 2024 compliant clauses',
      ],
      'NG': [
        'Tenancy agreement under Land Use Act',
        'Service charge breakdown',
        'Agency fee disclosure',
        'Governor consent reference (if applicable)',
      ],
      'ZA': [
        'Rental Housing Act compliance',
        'Prescribed lease agreement clauses',
        'Deposit limit (1-2 months rent)',
        'Property Practitioners Act disclosure',
      ],
      'AE': [
        'RERA compliant tenancy contract',
        'DEWA account transfer',
        'Ejari registration requirement',
        'Security deposit (5% of annual rent)',
      ],
    };
    return clauses[country] || [];
  }
}
```

---

## PHASE 6: PRICING MODEL (Weeks 12-14)

### 11. Competitive Multi-Continent Pricing

**Pricing Strategy:**

| Tier | UK (£) | Nigeria (₦) | Ghana (GH₵) | Kenya (KES) | South Africa (R) | UAE (AED) |
|------|--------|-------------|-------------|-------------|-------------------|-----------|
| **Free** | £0/mo | ₦0/mo | GH₵0/mo | KES 0/mo | R0/mo | AED 0/mo |
| Properties | 1 | 1 | 1 | 1 | 1 | 1 |
| **Starter** | £29/mo | ₦25,000/mo | GH₵180/mo | KES 3,500/mo | R550/mo | AED 150/mo |
| Properties | 10 | 10 | 10 | 10 | 10 | 10 |
| Users | 2 | 2 | 2 | 2 | 2 | 2 |
| **Growth** | £79/mo | ₦65,000/mo | GH₵480/mo | KES 9,500/mo | R1,500/mo | AED 400/mo |
| Properties | 50 | 50 | 50 | 50 | 50 | 50 |
| Users | 5 | 5 | 5 | 5 | 5 | 5 |
| **Professional** | £149/mo | ₦120,000/mo | GH₵880/mo | KES 17,500/mo | R2,800/mo | AED 750/mo |
| Properties | 200 | 200 | 200 | 200 | 200 | 200 |
| Users | 15 | 15 | 15 | 15 | 15 | 15 |
| **Enterprise** | £299/mo | ₦250,000/mo | GH₵1,800/mo | KES 35,000/mo | R5,500/mo | AED 1,500/mo |
| Properties | Unlimited | Unlimited | Unlimited | Unlimited | Unlimited | Unlimited |
| Users | Unlimited | Unlimited | Unlimited | Unlimited | Unlimited | Unlimited |

**Per-Unit Overage Pricing:**

| Tier | UK | Nigeria | Ghana | Kenya | SA | UAE |
|------|-----|---------|-------|-------|----|-----|
| Starter | £3/unit | ₦2,500/unit | GH₵18/unit | KES 350/unit | R55/unit | AED 15/unit |
| Growth | £2/unit | ₦2,000/unit | GH₵15/unit | KES 300/unit | R50/unit | AED 12/unit |
| Professional | £1.50/unit | ₦1,500/unit | GH₵12/unit | KES 250/unit | R40/unit | AED 10/unit |

**Add-Ons (Global):**

| Add-On | Price | Description |
|--------|-------|-------------|
| **AI Descriptions** | £0.50/listing | Unlimited AI-generated descriptions |
| **Tenant Screening** | £10/check | Credit, employment, reference checks |
| **Contractor Marketplace** | Free | No additional cost |
| **Portal Syndication** | £5/listing/mo | Rightmove, Zoopla, OTM |
| **MTD Compliance** | £20/mo | Quarterly VAT/income tax submissions |
| **AI Compliance** | £30/mo | AutoCert checks + certificates |
| **Website Widget** | £15/mo | Embed listings on your website |
| **Priority Support** | £25/mo | Dedicated account manager |
| **White Label** | £100/mo | Custom branding + domain |

**Competitive Analysis:**

| Platform | UK Price | Features | Our Advantage |
|----------|----------|----------|---------------|
| **Arthur Online** | £50-150/mo | Basic PM | We include AI + marketplace |
| **Landlord Vision** | £10-30/mo | Accounting only | We include full PM + CRM |
| **Buildium** | $58-183/mo | US-focused | We support 6 countries |
| **AppFolio** | $1.40/unit | US-focused | We support global markets |
| **DoorLoop** | $12-25/mo | US only | We support UK + Africa + UAE |

---

## IMPLEMENTATION PRIORITIES

### Critical (Compete with Giants)
1. **Postcode Lookup** — Essential for UK. Users expect it.
2. **AI Property Descriptions** — Saves 20-45 mins per listing. Major differentiator.
3. **CSV Bulk Upload** — Agents won't manually enter 100 properties.
4. **Property Valuation with Comparables** — Core value proposition.
5. **Contractor Marketplace** — Unique selling point vs Arthur/Buildium.
6. **Website Widget** — Agency websites listing on NextRoof.

### High Priority
7. **Agent Verification** — Trust is critical in property.
8. **Country-Specific Regulations** — Legal compliance per market.
9. **Contract Generation** — Saves agents time, ensures compliance.
10. **Multi-Currency Pricing** — Essential for global expansion.

### Medium Priority
11. **AI Image Enhancement** — Nice to have, not critical.
12. **Virtual Staging** — Differentiator but not essential.
13. **Social Media Content** — Marketing helper.

---

## TECHNICAL REQUIREMENTS

### New Backend Modules
```
src/
  postcode/              # Address lookup, UPRN, geocoding
  ai-content/            # Descriptions, social posts, emails
  ai-images/             # Photo enhancement, virtual staging
  valuation/             # AVM, comparables, market data
  contractor-marketplace/ # Trades, quotes, dispatch
  bulk-upload/           # CSV/Excel parsing, validation
  widget/                # Agency website embedding
  contracts/             # AST, notices, inventory
  verification/          # Agent/partner verification
```

### New Frontend Pages
```
app/dashboard/
  /valuation             # Property valuation tool
  /contractors/marketplace # Contractor discovery
  /bulk-upload           # CSV import interface
  /widget                # Widget configuration
  /contracts/generate    # AI contract generator
```

### External APIs Needed
| API | Purpose | Cost | UK Coverage |
|-----|---------|------|-------------|
| **Ideal Postcodes** | Address lookup | £29/mo (10K lookups) | Full UK |
| **HM Land Registry** | Sale prices | Free (HPI data) | Full UK |
| **Ordnance Survey** | Property data | £500/yr | Full UK |
| **EPC Register** | Energy ratings | £2/lookup | Full UK |
| **Gas Safe Register** | Contractor verification | Partnership | Full UK |
| **Checkatrade** | Contractor search | Scraping | Full UK |

---

## COMPETITIVE DIFFERENTIATORS

### vs Arthur Online
- ✅ AI property descriptions
- ✅ Contractor marketplace
- ✅ Multi-country support
- ✅ Property valuation with comparables
- ✅ Website embedding widget

### vs Buildium/AppFolio
- ✅ UK-specific compliance (MTD, RRA, EPC)
- ✅ African market support
- ✅ AI-powered features
- ✅ Contractor marketplace
- ✅ Lower pricing

### vs Rightmove/Zoopla
- ✅ Full management platform (not just listing)
- ✅ AI tools for agents
- ✅ Contractor marketplace
- ✅ Multi-country support
- ✅ Free tier available

### vs DoorLoop/TenantCloud
- ✅ Multi-country from day one
- ✅ AI features included
- ✅ Contractor marketplace
- ✅ Website widget
- ✅ Competitive pricing

---

## ESTIMATED TIMELINE

| Phase | Duration | Features |
|-------|----------|----------|
| Phase 1: Infrastructure | Weeks 1-3 | Multi-tenant, verification, homeowner upload |
| Phase 2: AI & Intelligence | Weeks 3-6 | AI descriptions, images, valuation |
| Phase 3: Contractor Marketplace | Weeks 6-8 | Trades, quotes, dispatch |
| Phase 4: Upload & Integration | Weeks 8-10 | CSV upload, website widget |
| Phase 5: Contracts & Compliance | Weeks 10-12 | AI contracts, country compliance |
| Phase 6: Pricing | Weeks 12-14 | Multi-currency, competitive pricing |

**Total: 14 weeks (3.5 months) for a team of 3-4 developers**

---

## NEXT STEPS

1. **Week 1:** Implement postcode lookup (UK first, then expand)
2. **Week 2:** Build CSV upload parser and validation
3. **Week 3:** Create AI description generator
4. **Week 4:** Build property valuation with Land Registry data
5. **Week 5:** Create contractor marketplace module
6. **Week 6:** Build website widget embed system
7. **Week 7-8:** Implement contract generation
8. **Week 9-10:** Add country-specific compliance
9. **Week 11-12:** Pricing model implementation
10. **Week 13-14:** Testing, polish, deployment
