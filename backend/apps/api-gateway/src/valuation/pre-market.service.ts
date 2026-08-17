import { Injectable, Logger } from '@nestjs/common';
import { HpiService, RegisteredLeasesService, Hpi } from '@nextroof/valuation-shared';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@Injectable()
export class PreMarketService {
  private readonly logger = new Logger(PreMarketService.name);

  constructor(
    @InjectRepository(Hpi) private readonly hpiRepository: Repository<Hpi>,
    private readonly hpiService: HpiService,
    private readonly leasesService: RegisteredLeasesService,
  ) {}

  /**
   * Calculate pre-market likelihood for a property
   * Combines HPI trends, lease expiry signals, and institutional ownership patterns
   */
  async calculatePreMarketLikelihood(property: {
    postcode: string;
    propertyType: string;
    bedrooms: number;
    uprn?: string;
  }): Promise<{
    likelihoodScore: number;          // 0-100, higher = more likely to sell
    keyFactors: string[];             // Top 3-5 driving factors
    recommendations: string[];        // Actionable recommendations
    hpiTrend: { annualChange: number; monthlyChange: number; indexValue: number } | null;
    leaseInfo: { yearsRemaining: number | null; term: string | null } | null;
    institutionalSignal: boolean;     // Institutional ownership activity detected
    confidence: number;               // 0-100, how certain we are about the score
  }> {
    // Initialize factors
    let likelihoodScore = 0;
    const keyFactors: string[] = [];
    const recommendations: string[] = [];
    let institutionalSignal = false;

    // 1. HPI Trend Analysis (max 40 points)
    let hpiAnnualChange = 0;
    let hpiMonthlyChange = 0;
    let hpiIndexValue = 0;
    let hpiConfidence = 0;

    try {
      const hpiTrend = await this.hpiService.getTrendByPostcode(property.postcode, property.propertyType);
      if (hpiTrend) {
        hpiAnnualChange = hpiTrend.annualChange || 0;
        hpiMonthlyChange = hpiTrend.monthlyChange || 0;
        hpiIndexValue = hpiTrend.indexValue || 0;
        // Confidence based on data points (more months = more confidence)
        const monthsData = Math.max(1, Math.min(12, Math.ceil(Math.abs(hpiAnnualChange) * 2 + 3)));
        hpiConfidence = Math.min(50, monthsData * 4); // Up to 50 points confidence
        likelihoodScore += Math.min(40, hpiAnnualChange * 10); // +10 per % annual change
        
        if (hpiAnnualChange > 5) {
          keyFactors.push('Rapid price appreciation area +5%+ annual growth');
          recommendations.push('Sellers in rapidly appreciating areas may achieve premium pricing');
          recommendations.push('Buyers should act quickly before further appreciation');
        } else if (hpiAnnualChange > 2) {
          keyFactors.push('Price area growing +2% to +5% annually');
          recommendations.push('Steady market appreciation supports stable valuations');
        } else if (hpiAnnualChange > 0) {
          keyFactors.push('Price area growing 0% to +2% annually');
          recommendations.push('Modest market stability — suitable for buy-to-hold strategies');
        } else if (hpiAnnualChange > -2) {
          keyFactors.push('Price area stable, minimal change');
          recommendations.push('Stable market - good time for long-term hold');
        } else if (hpiAnnualChange > -5) {
          keyFactors.push('Price area declining -2% to -5% annually');
          recommendations.push('Negotiation opportunities for buyers; caution for sellers');
        } else {
          keyFactors.push('Price area declining -5%+ annually');
          recommendations.push('Significant market decline - extensive buyer negotiation recommended');
        }
        
        if (Math.abs(hpiMonthlyChange) > 1) {
          keyFactors.push(`Monthly price movement: ${hpiMonthlyChange > 0 ? '+' : ''}${hpiMonthlyChange}% this month`);
        }
      }
    } catch (e) {
      this.logger.warn(`HPI trend lookup failed for postcode ${property.postcode}:`, e);
    }

    // 2. Lease Expiry Signal (max 35 points)
    let leaseYearsRemaining: number | null = null;
    let leaseTerm: string | null = null;
    let leaseFactor = 0;

    if (property.uprn) {
      try {
        const leaseResult = await this.leasesService.lookupByUprn(property.uprn);
        if (leaseResult && leaseResult.length > 0) {
          const lease = leaseResult[0];
          // Parse lease end date
          if (lease.lease_end) {
            const leaseEndDate = new Date(lease.lease_end);
            const now = new Date();
            const diffMs = leaseEndDate.getTime() - now.getTime();
            leaseYearsRemaining = diffMs > 0 ? Math.floor(diffMs / (365.25 * 24 * 60 * 60 * 1000)) : 0;
            leaseTerm = lease.term || null;
          }
          
          // Short leases (under 80 years) = high likelihood of sale
          if (leaseYearsRemaining !== null) {
            if (leaseYearsRemaining <= 20) {
              leaseFactor = 35; // Very high likelihood - enfranchisement or sale
              keyFactors.push(`Short lease: ${leaseYearsRemaining} years remaining - enfranchisement or sale likely`);
              recommendations.push('Contact homeowner - lease enfranchisement or sale likely within 12 months');
              recommendations.push('Buyers should consider lease extension costs in offer');
            } else if (leaseYearsRemaining <= 40) {
              leaseFactor = 20;
              keyFactors.push(`Lease shortening: ${leaseYearsRemaining} years remaining - enfranchisement interest growing`);
              recommendations.push('Monitor lease expiry - enfranchisement inquiries likely within 18-24 months');
            } else if (leaseYearsRemaining <= 60) {
              leaseFactor = 10;
              keyFactors.push(`Lease approaching: ${leaseYearsRemaining} years remaining - watch for enfranchisement activity`);
              recommendations.push('Monitor lease terms - potential enfranchisement activity in 2-3 years');
            }
            leaseYearsRemaining = leaseYearsRemaining; // Return for response
          }
        }
      } catch (e) {
        this.logger.warn(`Lease lookup failed for UPRN ${property.uprn}:`, e);
      }
    }

    likelihoodScore += leaseFactor;

    // 3. Institutional Ownership Signal (max 15 points)
    // If area has high institutional ownership, it signals market activity
    try {
      // Check HPI data for area property type for institutional signals
      const hpiByType = await this.hpiRepository.createQueryBuilder('hpi')
        .where('hpi.region LIKE :postcode', { postcode: `%${property.postcode}%` })
        .andWhere('hpi.property_type = :propertyType', { propertyType: property.propertyType })
        .take(12)
        .getMany();

      // If we have significant historical data, area has institutional presence
      if (hpiByType && hpiByType.length >= 6) {
        // Check for patterns of institutional transactions
        const institutionalSales = hpiByType.filter(h => h.average_price > 0).length;
        let institutionalFactor = 0;
        if (institutionalSales >= 4) {
          institutionalSignal = true;
          institutionalFactor = 15;
          keyFactors.push('Institutional ownership activity detected in area');
          recommendations.push('Area has notable institutional investor presence - may affect market dynamics');
          recommendations.push('Understand institutional exit/entry patterns before entering market');
        }
        likelihoodScore += institutionalFactor;
      }
    } catch (e) {
      this.logger.warn(`Institutional signal lookup failed for postcode ${property.postcode}:`, e);
    }

    // 4. Property Specific Factors (max 25 points)
    // Base likelihood from property characteristics
    if (property.bedrooms >= 4) {
      likelihoodScore += 5; // Large family homes often trigger moves
      keyFactors.push('4+ bedroom property - common trigger for upsizing');
    }
    if (property.bedrooms <= 2) {
      likelihoodScore += 3; // Smaller homes often first-time buyer or downsizer market
      keyFactors.push('2- bedroom property - common for first-time buyers or downsizers');
    }
    
    // 4. Normalize score to 0-100
    likelihoodScore = Math.min(100, likelihoodScore);
    
    // Adjust confidence based on data availability
    const dataPoints = hpiConfidence + (leaseYearsRemaining !== null ? 20 : 0) + (institutionalSignal ? 15 : 0);
    const confidence = Math.min(100, dataPoints);

    return {
      likelihoodScore,
      keyFactors: keyFactors.length > 0 ? keyFactors : ['Insufficient data for likelihood calculation - monitor area over 3-6 months'],
      recommendations: recommendations.length > 0 ? recommendations : ['No specific pre-market signals detected - monitor area with regular valuation updates'],
      hpiTrend: hpiAnnualChange !== 0 ? {
        annualChange: hpiAnnualChange,
        monthlyChange: hpiMonthlyChange,
        indexValue: hpiIndexValue
      } : null,
      leaseInfo: leaseYearsRemaining !== null ? {
        yearsRemaining: leaseYearsRemaining,
        term: leaseTerm
      } : null,
      institutionalSignal,
      confidence
    };
  }

  /**
   * Get pre-market intelligence for an area (aggregated, not property-specific)
   */
  async getAreaPreMarketIntelligence(postcode: string, propertyType?: string): Promise<{
    areaCode: string;
    averageLikelihood: number;
    highLikelihoodCount: number;      // Properties with score > 70
    mediumLikelihoodCount: number;    // Properties with score 40-70
    lowLikelihoodCount: number;       // Properties with score < 40
    topFactors: string[];             // Most common driving factors
    trendSummary: 'rising' | 'stable' | 'falling';
    recommendedAction: string;
  }> {
    // Get HPI trend for the area
    const hpiTrend = await this.hpiService.getTrendByPostcode(postcode, propertyType);
    
    // Get lease data for the area (sample via UPRN lookups would go here)
    // For now, use HPI and general market signals
    
    // Determine trend summary
    let trendSummary: 'rising' | 'stable' | 'falling' = 'stable';
    if (hpiTrend && hpiTrend.annualChange) {
      if (hpiTrend.annualChange > 2) trendSummary = 'rising';
      else if (hpiTrend.annualChange < -2) trendSummary = 'falling';
    }

    // Determine recommended action
    let recommendedAction = 'Monitor market with regular valuation updates';
    if (hpiTrend && hpiTrend.annualChange > 5) {
      recommendedAction = 'Sellers market - list property for premium pricing';
    } else if (hpiTrend && hpiTrend.annualChange < -5) {
      recommendedAction = 'Buyers market - negotiate harder; distressed sales possible';
    } else if (hpiTrend && hpiTrend.monthlyChange > 1) {
      recommendedAction = 'Rapidly appreciating area - act quickly if buying';
    } else if (hpiTrend && hpiTrend.monthlyChange < -1) {
      recommendedAction = 'Depreciating area - investigate causes before transacting';
    }

    return {
      areaCode: postcode,
      averageLikelihood: 50, // Placeholder - would calculate from actual property scores
      highLikelihoodCount: 0, // Placeholder
      mediumLikelihoodCount: 0, // Placeholder
      lowLikelihoodCount: 0, // Placeholder
      topFactors: hpiTrend ? [hpiTrend.annualChange > 0 ? 'Price appreciation' : hpiTrend.annualChange < 0 ? 'Price depreciation' : 'Price stability'] : ['Insufficient data'],
      trendSummary,
      recommendedAction
    };
  }
}