import { Controller, Post, Body, Headers, Ip, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { NewsletterService } from './newsletter.service';
import { SubscribeNewsletterDto } from './dto/newsletter.dto';

@ApiTags('Newsletter')
@Controller('newsletter')
@UseGuards(ThrottlerGuard)
export class NewsletterController {
  constructor(private readonly newsletter: NewsletterService) {}

  @Post('subscribe')
  @Public()
  subscribe(
    @Body() dto: SubscribeNewsletterDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.newsletter.subscribe(dto, ip, userAgent);
  }
}
