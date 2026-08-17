import { Controller, Post, Req, Headers, HttpCode, BadRequestException } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { RentCollectionService } from './rent-collection.service';

@Controller('rent-collection/webhooks')
export class RentCollectionWebhookController {
  constructor(private readonly svc: RentCollectionService) {}

  @Post('gocardless')
  @Public()
  @HttpCode(200)
  async goCardless(@Req() req: any, @Headers('webhook-signature') signature?: string) {
    const rawBody: Buffer | undefined = req.rawBody;
    if (!rawBody || !rawBody.length) throw new BadRequestException('Empty webhook body');
    return this.svc.handleGoCardlessWebhook(rawBody, signature ?? '');
  }
}
