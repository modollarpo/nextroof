import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HmrcFraudHeadersService, FraudHeaders } from './hmrc-fraud-headers.service';
import { Request } from 'express';

@Injectable()
export class HmrcFraudValidationService {
  private readonly logger = new Logger(HmrcFraudValidationService.name);
  private readonly sandboxApiUrl: string;

  constructor(
    private config: ConfigService,
    private fraudHeaders: HmrcFraudHeadersService,
  ) {
    this.sandboxApiUrl = this.config.get<string>('HMRC_API_URL', 'https://test-api.service.hmrc.gov.uk');
  }

  async validateHeaders(req: Request, userId: string, accessToken?: string): Promise<{ valid: boolean; errors: string[]; warnings: string[]; details?: any }> {
    const fraudHeaders = this.fraudHeaders.buildHeaders(req, userId);

    // If an OAuth access token is provided, test directly against HMRC Test Fraud Prevention Headers API
    if (accessToken) {
      try {
        const response = await fetch(`${this.sandboxApiUrl}/test/fraud-prevention-headers/validate`, {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Accept': 'application/vnd.hmrc.1.0+json',
            ...(fraudHeaders as unknown as Record<string, string>),
          },
        });

        if (response.ok) {
          const data = await response.json().catch(() => ({}));
          return { valid: true, errors: [], warnings: [], details: data };
        }

        const errData = await response.json().catch(() => ({ message: `HTTP ${response.status}` }));
        const errors = Array.isArray(errData?.errors) ? errData.errors : [errData?.message ?? `Validator returned ${response.status}`];
        const warnings = Array.isArray(errData?.warnings) ? errData.warnings : [];
        return { valid: false, errors, warnings, details: errData };
      } catch (error: any) {
        this.logger.error(`Live FPH validation failed: ${error.message}`);
        return { valid: false, errors: [`Validation request failed: ${error.message}`], warnings: [] };
      }
    }

    // Static compliance verification against HMRC specifications
    const errors: string[] = [];
    const warnings: string[] = [];

    const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    if (!fraudHeaders['Gov-Client-Device-ID'] || !uuidRegex.test(fraudHeaders['Gov-Client-Device-ID'])) {
      errors.push('Gov-Client-Device-ID must be a valid UUID');
    }

    if (!fraudHeaders['Gov-Client-Timezone'] || !/^UTC[+-]\d{2}:\d{2}$/.test(fraudHeaders['Gov-Client-Timezone'])) {
      errors.push('Gov-Client-Timezone must strictly follow UTC±HH:MM format');
    }

    if (!fraudHeaders['Gov-Client-User-IDs'] || !fraudHeaders['Gov-Client-User-IDs'].includes('=')) {
      errors.push('Gov-Client-User-IDs must contain key=value mapping');
    }

    if (!fraudHeaders['Gov-Client-Public-IP'] || fraudHeaders['Gov-Client-Public-IP'] === '0.0.0.0') {
      warnings.push('Gov-Client-Public-IP could not be resolved to a public IP address');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      details: fraudHeaders,
    };
  }

  buildSampleHeaders(req: Request, userId: string): FraudHeaders {
    return this.fraudHeaders.buildHeaders(req, userId);
  }
}
