import { Controller, Post, Body, Headers, Ip, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Public } from '../common/decorators/public.decorator';
import { ContactService } from './contact.service';
import { SubmitContactDto } from './dto/contact.dto';

@ApiTags('Contact')
@Controller('contact')
@UseGuards(ThrottlerGuard)
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  @Post('messages')
  @Public()
  submit(
    @Body() dto: SubmitContactDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.contact.submit(dto, ip, userAgent);
  }
}
