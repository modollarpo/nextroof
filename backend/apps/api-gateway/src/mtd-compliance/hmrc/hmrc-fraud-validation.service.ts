import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HmrcFraudHeadersService, FraudHeaders } from './hmrc-fraud-headers.service';
import { Request } from 'express';

@Injectable()
export class HmrcFraudValidationService {
  private readonly logger = new Logger(HmrcFraudValidationService.name);
  private readonly validatorUrl: string;

  constructor(
    private config: ConfigService,
    private fraudHeaders: HmrcFraudHeadersService,
  ) {
    const env = this.config.get<string>('HMRC_ENVIRONMENT', 'sandbox');
    this.validatorUrl = env === 'production'
      ? 'https://txm-fph-validator.service.hmrc.gov.uk'
      : 'https://test-txm-fph-validator.service.hmrc.gov.uk';
  }

  async validateHeaders(req: Request, userId: string): Promise<{ valid: boolean; errors: string[]; warnings: string[] }> {
    const headers = this.fraudHeaders.buildHeaders(req, userId);

    try {
      const response = await fetch(`${this.validatorUrl}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headers }),
      });

      if (!response.ok) {
        this.logger.warn(`FPH validator returned ${response.status}`);
        return { valid: false, errors: [`Validator returned ${response.status}`], warnings: [] };
      }

      const result = await response.json() as any;
      return {
        valid: result.valid ?? false,
        errors: result.errors ?? [],
        warnings: result.warnings ?? [],
      };
    } catch (error) {
      this.logger.error(`FPH validation failed: ${error.message}`);
      return { valid: false, errors: [`Validation request failed: ${error.message}`], warnings: [] };
    }
  }

  buildSampleHeaders(req: Request, userId: string): FraudHeaders {
    return this.fraudHeaders.buildHeaders(req, userId);
  }
}
