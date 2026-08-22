import { Controller, Post, Body, HttpCode, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { MewsService } from './mews.service';

@ApiTags('Mews Webhooks')
@Controller('webhooks/mews')
@SkipThrottle()
export class MewsWebhookController {
  private readonly logger = new Logger(MewsWebhookController.name);

  constructor(private readonly mews: MewsService) {}

  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Mews webhook receiver (no auth — called by Mews servers)' })
  async handleWebhook(@Body() body: any) {
    this.logger.log(`Mews webhook received: ${body.Events?.length || 0} events`);

    if (!body.EnterpriseId || !body.Events || !Array.isArray(body.Events)) {
      this.logger.warn('Invalid Mews webhook payload');
      return { success: false, error: 'Invalid payload' };
    }

    return this.mews.handleWebhook(body);
  }
}
