import { Injectable, Logger } from '@nestjs/common';
import { PlaywrightPoolService, ScrapedData } from './playwright-pool.service';

export interface ContractorVerifyResult {
  source: string;
  verified: boolean;
  data: Record<string, any>;
  timestamp: Date;
}

@Injectable()
export class ContractorVerificationScraper {
  private readonly logger = new Logger(ContractorVerificationScraper.name);

  constructor(private readonly pool: PlaywrightPoolService) {}

  // ── Gas Safe Register Verification ─────────────────────────
  async verifyGasSafe(registrationNumber: string): Promise<ContractorVerifyResult> {
    const result = await this.pool.scrape(
      'https://www.gassaferegister.co.uk/check-the-register',
      {
        extractors: [
          { name: 'status', selector: '.register-status', type: 'text' },
          { name: 'name', selector: '.engineer-name', type: 'text' },
          { name: 'company', selector: '.company-name', type: 'text' },
          { name: 'registration', selector: '.registration-number', type: 'text' },
          { name: 'expiry', selector: '.expiry-date', type: 'text' },
          { name: 'gasTypes', selector: '.gas-types', type: 'text' },
        ],
        actions: [
          { type: 'fill', selector: '#registration-number', value: registrationNumber },
          { type: 'click', selector: 'button[type="submit"]' },
          { type: 'wait', selector: '.register-status', timeout: 15000 },
        ],
        screenshot: true,
        timeout: 20000,
      },
    );

    return {
      source: 'gas_safe_register',
      verified: result.success && result.data?.status?.includes('Active'),
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── CSCS Card Verification ─────────────────────────────────
  async verifyCSCS(cardNumber: string): Promise<ContractorVerifyResult> {
    const result = await this.pool.scrape(
      'https://www.cscs.co.uk/check-a-card/',
      {
        extractors: [
          { name: 'status', selector: '.card-status', type: 'text' },
          { name: 'cardType', selector: '.card-type', type: 'text' },
          { name: 'name', selector: '.cardholder-name', type: 'text' },
          { name: 'occupation', selector: '.occupation', type: 'text' },
          { name: 'expiry', selector: '.expiry-date', type: 'text' },
        ],
        actions: [
          { type: 'fill', selector: '#card-number', value: cardNumber },
          { type: 'click', selector: 'button[type="submit"]' },
          { type: 'wait', selector: '.card-status', timeout: 15000 },
        ],
        screenshot: true,
        timeout: 20000,
      },
    );

    return {
      source: 'cscs',
      verified: result.success && result.data?.status?.includes('Valid'),
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── NICEIC Register Verification ───────────────────────────
  async verifyNICEIC(certificateNumber: string): Promise<ContractorVerifyResult> {
    const result = await this.pool.scrape(
      'https://www.niceic.com/registered-contractors/find-a-contractor',
      {
        extractors: [
          { name: 'status', selector: '.contractor-status', type: 'text' },
          { name: 'name', selector: '.contractor-name', type: 'text' },
          { name: 'company', selector: '.company-name', type: 'text' },
          { name: 'certifications', selector: '.certifications', type: 'list' },
          { name: 'scheme', selector: '.scheme', type: 'text' },
        ],
        actions: [
          { type: 'fill', selector: '#search-input', value: certificateNumber },
          { type: 'click', selector: '.search-button' },
          { type: 'wait', selector: '.contractor-status', timeout: 15000 },
        ],
        screenshot: true,
        timeout: 20000,
      },
    );

    return {
      source: 'niceic',
      verified: result.success && result.data?.status?.includes('Registered'),
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── Checkatrade Verification ───────────────────────────────
  async verifyCheckatrade(memberId: string): Promise<ContractorVerifyResult> {
    const result = await this.pool.scrape(
      `https://www.checkatrade.com/trades/${memberId}`,
      {
        extractors: [
          { name: 'status', selector: '.member-status', type: 'text' },
          { name: 'name', selector: '.trade-name', type: 'text' },
          { name: 'company', selector: '.company-name', type: 'text' },
          { name: 'rating', selector: '.average-rating', type: 'text' },
          { name: 'reviews', selector: '.total-reviews', type: 'text' },
          { name: 'trades', selector: '.trade-list', type: 'list' },
          { name: 'insurance', selector: '.insurance-status', type: 'text' },
          { name: 'location', selector: '.location', type: 'text' },
        ],
        actions: [
          { type: 'wait', selector: '.trade-name', timeout: 15000 },
        ],
        screenshot: true,
        timeout: 20000,
      },
    );

    return {
      source: 'checkatrade',
      verified: result.success && result.data?.status?.includes('Member'),
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── TrustMark Verification ─────────────────────────────────
  async verifyTrustMark(trustMarkId: string): Promise<ContractorVerifyResult> {
    const result = await this.pool.scrape(
      'https://www.trustmark.org.uk/find-a-trader/',
      {
        extractors: [
          { name: 'status', selector: '.trader-status', type: 'text' },
          { name: 'name', selector: '.trader-name', type: 'text' },
          { name: 'company', selector: '.company-name', type: 'text' },
          { name: 'scheme', selector: '.scheme', type: 'text' },
          { name: 'certifications', selector: '.certifications', type: 'list' },
        ],
        actions: [
          { type: 'fill', selector: '#search-input', value: trustMarkId },
          { type: 'click', selector: '.search-button' },
          { type: 'wait', selector: '.trader-status', timeout: 15000 },
        ],
        screenshot: true,
        timeout: 20000,
      },
    );

    return {
      source: 'trustmark',
      verified: result.success && result.data?.status?.includes('Registered'),
      data: result.data || {},
      timestamp: new Date(),
    };
  }

  // ── Verify All Credentials ─────────────────────────────────
  async verifyAll(contractorId: string, data: {
    trade: string;
    gasSafeRegistrationNumber?: string;
    cscsCardNumber?: string;
    niceicCertificateNumber?: string;
    checkatradeMemberId?: string;
    trustMarkId?: string;
  }): Promise<ContractorVerifyResult[]> {
    const checks: Promise<ContractorVerifyResult>[] = [];

    if (data.gasSafeRegistrationNumber) {
      checks.push(this.verifyGasSafe(data.gasSafeRegistrationNumber));
    }
    if (data.cscsCardNumber) {
      checks.push(this.verifyCSCS(data.cscsCardNumber));
    }
    if (data.niceicCertificateNumber) {
      checks.push(this.verifyNICEIC(data.niceicCertificateNumber));
    }
    if (data.checkatradeMemberId) {
      checks.push(this.verifyCheckatrade(data.checkatradeMemberId));
    }
    if (data.trustMarkId) {
      checks.push(this.verifyTrustMark(data.trustMarkId));
    }

    return Promise.allSettled(checks).then(results =>
      results.map((r, i) =>
        r.status === 'fulfilled' ? r.value : {
          source: checks[i]?.toString() || 'unknown',
          verified: false,
          data: { error: r.reason?.message },
          timestamp: new Date(),
        }
      )
    );
  }
}
